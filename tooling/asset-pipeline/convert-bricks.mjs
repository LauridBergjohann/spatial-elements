import fs from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { Document } from '@gltf-transform/core';
import {
	KHRMaterialsTransmission,
	KHRMaterialsIOR,
	KHRMaterialsVolume
} from '@gltf-transform/extensions';
import { dedup, weld, compactPrimitive, draco } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { FileLoader, Box3, Vector3, Matrix4, BufferGeometry, BufferAttribute } from 'three';
import { LDrawLoader } from 'three/addons/loaders/LDrawLoader.js';
import { LDrawConditionalLineMaterial } from 'three/addons/materials/LDrawConditionalLineMaterial.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createIO, costs, hash } from './showcase-io.mjs';
import { brickInventory, bindBrickInstances, ldrawColors } from './inspection/brick-inventory.mjs';
import { writeSurfaces } from './inspection/write-surfaces.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const sources = fileURLToPath(new URL('./bricks/', import.meta.url));
const library = path.join(sources, 'library');
const provenance = JSON.parse(await fs.readFile(path.join(sources, 'provenance.json'), 'utf8'));
const output = path.join(root, 'apps/website/static/assets/playground');
await fs.mkdir(output, { recursive: true });
for (const name of ['CAreadme.txt', 'CAlicense.txt', 'CAlicense4.txt']) {
	await fs.copyFile(path.join(library, name), path.join(output, name));
}
const io = await createIO();
// Linear red-channel AO lookup; per-vertex UVs carry the contact bake.
const occlusionImage = await sharp(Buffer.from(Array.from({ length: 256 }, (_, i) => i)), {
	raw: { width: 256, height: 1, channels: 1 }
})
	.png()
	.toBuffer();
const blender =
	process.env.BLENDER_BIN ??
	path.join(root, '.artifacts/blender-tool/blender-4.5.3-windows-x64/blender.exe');
assert.ok(
	existsSync(blender),
	'Blender 4.5 LTS is required for offline part bevels. Set BLENDER_BIN (see docs/development.md).'
);
assert.match(
	execFileSync(blender, ['--version'], { encoding: 'utf8' }),
	/^Blender 4\.5\.3 LTS/m,
	'Use the pinned Blender 4.5.3 LTS for reproducible bevel geometry.'
);
const scratch = path.join(root, '.artifacts/brick-surfaces');
await fs.mkdir(scratch, { recursive: true });
await MeshoptSimplifier.ready;
// Node-only local loader: conversion cannot silently fall back to external resources.
FileLoader.prototype.load = function (url, onLoad, _progress, onError) {
	const file = path.resolve(this.path || '', url);
	queueMicrotask(() => {
		if (!file.startsWith(library + path.sep))
			return onError?.(new Error('Outside the pinned library: ' + file));
		if (!existsSync(file)) return onError?.(new Error('Missing local dependency: ' + file));
		onLoad(readFileSync(file, 'utf8'));
	});
};
const results = [];
async function partName(file, seen = new Set()) {
	assert.ok(!seen.has(file), 'Cyclic LDraw title redirect: ' + file);
	seen.add(file);
	const text = await fs.readFile(path.join(library, 'parts', file), 'utf8');
	const title = text.split(/\r?\n/, 1)[0].replace(/^0\s+/, '');
	const destination = /^~Moved to ([\w-]+)$/i.exec(title);
	if (destination) return partName(destination[1] + '.dat', seen);
	return title.replace(/^~/, '').replace(/ \(Obsolete\)$/i, '');
}

const colors = ldrawColors(await fs.readFile(path.join(library, 'LDConfig.ldr'), 'utf8'));
for (const size of ['Micro', 'Medi', 'Maxi']) {
	const id = 'brick-police-' + size.toLowerCase();
	const source = await fs.readFile(path.join(sources, 'models', `Police Car ${size}.ldr`), 'utf8');
	const inventory = brickInventory(source, id, provenance.replacements);
	const text = source
		.split(/\r?\n/)
		.map((line) => {
			if (!/^1\s/.test(line)) return line;
			const fields = line.trim().split(/\s+/),
				name = fields.slice(14).join(' ').toLowerCase();
			return [
				...fields.slice(0, 14),
				provenance.replacements[name] ?? fields.slice(14).join(' ')
			].join(' ');
		})
		.join('\n');
	const loader = new LDrawLoader();
	loader.setConditionalLineMaterial(LDrawConditionalLineMaterial);
	loader.setPartsLibraryPath(library.replaceAll('\\', '/') + '/');
	await loader.preloadMaterials(path.join(library, 'LDConfig.ldr'));
	const model = await new Promise((resolve, reject) => loader.parse(text, resolve, reject));
	bindBrickInstances(model, inventory.tree);
	// LDraw units are 0.4 mm, with Y pointing down. Orient the cars along Z.
	model.rotation.set(Math.PI, 0, 0);
	model.rotateY(-Math.PI / 2);
	model.scale.setScalar(0.0004);
	model.updateMatrixWorld(true);
	const box = new Box3().setFromObject(model),
		center = box.getCenter(new Vector3());
	const translation = new Matrix4().makeTranslation(-center.x, -box.min.y, -center.z);
	const instanceSteps = new Map();
	const buckets = new Map(),
		materials = new Map();
	const surfaceInputs = [],
		surfaceSlices = [];
	model.traverse((object) => {
		if (!object.isMesh) return; // Conditional edges are not glTF PBR geometry.
		let node = object,
			step = 0,
			instanceId,
			rubber = false;
		while (node) {
			instanceId = node.userData.inspectionInstance ?? instanceId;
			step = Math.max(step, node.userData.buildingStep ?? 0);
			// These two pinned tyre parts also occur in the same colour as ABS.
			rubber ||= /(?:^|\/)(56890|92402)\.dat$/i.test(node.userData.fileName ?? '');
			node = node.parent;
		}
		let geometry = object.geometry
			.clone()
			.applyMatrix4(new Matrix4().multiplyMatrices(translation, object.matrixWorld));
		if (geometry.index) geometry = geometry.toNonIndexed();
		geometry.computeBoundingBox();
		const partCenter = geometry.boundingBox.getCenter(new Vector3()).multiplyScalar(1000).toArray();
		const partSize = geometry.boundingBox.getSize(new Vector3()).multiplyScalar(1000).toArray();
		const groups = Array.isArray(object.material)
			? geometry.groups
			: [{ start: 0, count: geometry.attributes.position.count, materialIndex: 0 }];
		for (const group of groups) {
			const material = Array.isArray(object.material)
				? object.material[group.materialIndex]
				: object.material;
			const materialKey = `${material.uuid}:${rubber ? 'rubber' : 'plastic'}`;
			materials.set(materialKey, { source: material, rubber });
			const key = `${step}:${materialKey}`;
			if (!buckets.has(key)) buckets.set(key, { step, materialKey, geometries: [] });
			const slice = new BufferGeometry();
			for (const name of ['position', 'normal']) {
				const attribute = geometry.getAttribute(name);
				slice.setAttribute(
					name,
					new BufferAttribute(
						attribute.array.slice(group.start * 3, (group.start + group.count) * 3),
						3
					)
				);
			}
			buckets.get(key).geometries.push(slice);
			assert.ok(instanceId, 'Surface without an original part instance');
			assert.equal(instanceSteps.get(instanceId) ?? step, step, 'Part spans multiple build steps');
			instanceSteps.set(instanceId, step);
			slice.userData.inspectionInstance = instanceId;
			surfaceSlices.push(slice);
			surfaceInputs.push({
				positions: Array.from(slice.attributes.position.array, (value) => value * 1000),
				normals: Array.from(slice.attributes.normal.array),
				center: partCenter,
				scale: partSize.map((size) => (size > 0.1 ? (size - 0.04) / size : 1)),
				bevel: rubber ? 0.025 : 0.08,
				transparent: material.opacity < 1
			});
		}
	});
	const inputFile = path.join(scratch, `${id}-input.json`);
	const outputFile = path.join(scratch, `${id}-output.json`);
	const stampFile = path.join(scratch, `${id}-sha256.txt`);
	const inputJSON = JSON.stringify(surfaceInputs);
	const script = path.join(root, 'tooling/asset-pipeline/bevel-bricks.py');
	const surfaceKey = hash(inputJSON + (await fs.readFile(script, 'utf8')) + 'Blender-4.5.3');
	if (
		!existsSync(outputFile) ||
		!existsSync(stampFile) ||
		(await fs.readFile(stampFile, 'utf8')) !== surfaceKey
	) {
		await fs.writeFile(inputFile, inputJSON);
		execFileSync(
			blender,
			[
				'--background',
				'--factory-startup',
				'--python-exit-code',
				'1',
				'--python',
				script,
				'--',
				inputFile,
				outputFile
			],
			{ stdio: 'inherit' }
		);
		await fs.writeFile(stampFile, surfaceKey);
	}
	const surfaces = JSON.parse(await fs.readFile(outputFile, 'utf8'));
	assert.equal(surfaces.length, surfaceSlices.length);
	for (const [index, surface] of surfaces.entries()) {
		for (const lod of ['low', 'high']) {
			const geometry = new BufferGeometry();
			geometry.setAttribute(
				'position',
				new BufferAttribute(
					new Float32Array(surface[lod].positions.map((value) => value / 1000)),
					3
				)
			);
			geometry.setAttribute(
				'normal',
				new BufferAttribute(new Float32Array(surface[lod].normals), 3)
			);
			geometry.setAttribute(
				'uv',
				new BufferAttribute(
					new Float32Array(
						surface[lod].occlusion.flatMap((visibility) => [(visibility * 255 + 0.5) / 256, 0.5])
					),
					2
				)
			);
			surfaceSlices[index].userData[lod] = geometry;
		}
	}
	const steps = [...new Set([...buckets.values()].map((b) => b.step))].sort((a, b) => a - b);
	const assemblySteps = steps.map((step) =>
		inventory.instances.filter(({ id }) => instanceSteps.get(id) === step).map(({ id }) => id)
	);
	assert.equal(assemblySteps.flat().length, inventory.instances.length);
	const representations = {};
	for (const lod of ['low', 'high']) {
		const document = new Document(),
			buffer = document.createBuffer(),
			scene = document.createScene(id);
		const materialMap = new Map();
		const occlusion = document
			.createTexture('Local brick contact occlusion')
			.setImage(occlusionImage)
			.setMimeType('image/png');
		const transmission = document.createExtension(KHRMaterialsTransmission);
		const ior = document.createExtension(KHRMaterialsIOR);
		const volume = document.createExtension(KHRMaterialsVolume);
		for (const [key, { source, rubber }] of materials) {
			const transparent = source.opacity < 1;
			const colour = source.color.toArray();
			const material = document
				.createMaterial(`${source.name}-${rubber ? 'rubber' : 'plastic'}`)
				.setBaseColorFactor([...colour, 1])
				.setRoughnessFactor(rubber ? 0.78 : transparent ? 0 : 0.3)
				.setMetallicFactor(0)
				// Transparent shells retain their internal walls. Part clearance and
				// geometric bevels keep them separated from neighbouring studs.
				// Closed shells already contain the moulded wall geometry. A second
				// back-face transmission pass filters the same image again, turning
				// clear lamps/windows milky. Use one pass in both representations.
				.setDoubleSided(false);
			if (transparent) {
				const window = /Trans_(Light_Blue|Clear)/.test(source.name);
				// Lightly tinted moulded transparent plastic. Keep opacity at one so
				// reflection remains visible; transmission owns the transparent portion.
				material.setBaseColorFactor([
					...colour.map((c) =>
						/Trans_Light_Blue/.test(source.name) ? c : window ? 0.6 + 0.4 * c : 0.18 + 0.82 * c
					),
					1
				]);
				material.setExtension(
					'KHR_materials_transmission',
					// The tint controls colour; do not mix an opaque diffuse layer into
					// clear plastic. Fresnel reflections still come from the physical IOR.
					transmission.createTransmission().setTransmissionFactor(1)
				);
				material.setExtension('KHR_materials_ior', ior.createIOR().setIOR(1.49));
				material.setExtension(
					'KHR_materials_volume',
					// Catalog placement scales models into CSS-pixel world units. Three's
					// volume absorption measures world distance, so a millimetre extinction
					// length would black out those previews. Use a scale-independent base
					// tint while retaining physical thickness for refraction in every view.
					volume.createVolume().setThicknessFactor(0.0008)
				);
			} else {
				material.setOcclusionTexture(occlusion);
				material.getOcclusionTextureInfo().setTexCoord(0);
			}
			materialMap.set(key, material);
		}
		for (const [index, step] of steps.entries()) {
			const mesh = document.createMesh(`step-${index + 1}`);
			for (const bucket of buckets.values())
				if (bucket.step === step) {
					// Bevel each physical part before merging; never bevel assembly seams
					// or the internal diagonals of coplanar faces.
					const merged = mergeGeometries(bucket.geometries.map((slice) => slice.userData[lod]));
					assert.ok(merged);
					const primitive = document
						.createPrimitive()
						.setMaterial(materialMap.get(bucket.materialKey));
					for (const [name, semantic] of [
						['position', 'POSITION'],
						['normal', 'NORMAL'],
						['uv', 'TEXCOORD_0']
					]) {
						const attribute = merged.getAttribute(name);
						if (!attribute) continue;
						primitive.setAttribute(
							semantic,
							document
								.createAccessor()
								.setType(attribute.itemSize === 2 ? 'VEC2' : 'VEC3')
								.setArray(new Float32Array(attribute.array))
								.setBuffer(buffer)
						);
					}
					mesh.addPrimitive(primitive);
				}
			scene.addChild(
				document
					.createNode(`step-${index + 1}`)
					.setMesh(mesh)
					.setExtras({ spatialSequenceStep: index + 1 })
			);
		}
		const doc = document;
		await doc.transform(dedup(), weld());
		if (lod === 'low') {
			// Include normal error: position-only simplification can smear tiny
			// rounded edge normals across a whole planar brick side.
			for (const mesh of doc.getRoot().listMeshes())
				for (const primitive of mesh.listPrimitives()) {
					// dedup may share index buffers between otherwise different parts.
					// Detach them before a reduction so another step cannot lose faces.
					compactPrimitive(primitive);
					const indices = primitive.getIndices();
					const [reduced] = MeshoptSimplifier.simplifyWithAttributes(
						new Uint32Array(indices.getArray()),
						primitive.getAttribute('POSITION').getArray(),
						3,
						new Float32Array(
							Array.from({ length: primitive.getAttribute('POSITION').getCount() }, (_, i) => [
								...primitive
									.getAttribute('NORMAL')
									.getArray()
									.slice(i * 3, i * 3 + 3),
								primitive.getAttribute('TEXCOORD_0').getArray()[i * 2]
							]).flat()
						),
						4,
						[0.5, 0.5, 0.5, 1],
						null,
						Math.floor((indices.getCount() * 0.4) / 3) * 3,
						0.0005
					);
					indices.setArray(reduced);
					compactPrimitive(primitive);
				}
		}
		await doc.transform(
			draco({
				method: 'edgebreaker',
				quantizePosition: 18,
				quantizeNormal: 12,
				quantizationVolume: 'scene'
			})
		);
		const bytes = await io.writeBinary(doc);
		const filename = `${id}-${lod}.glb`;
		await fs.writeFile(path.join(output, filename), bytes);
		const verified = await io.readBinary(bytes);
		assert.equal(
			verified
				.getRoot()
				.listNodes()
				.filter((n) => n.getExtras().spatialSequenceStep).length,
			steps.length
		);
		representations[lod] = {
			url: '/assets/playground/' + filename,
			format: 'glb',
			revision: hash(bytes),
			requirements: { decoders: ['draco'], extensions: ['KHR_draco_mesh_compression'] },
			costs: await costs(verified, bytes)
		};
	}
	const dimensions = box.getSize(new Vector3()).toArray();
	const entry = {
		id,
		title: `Police Car ${size}`,
		bricks: Number(source.match(/^0 NumOfBricks (\d+)/m)[1]),
		steps: steps.length,
		dimensions,
		sourceSha256: hash(source),
		geometry: {
			low: representations.low,
			high: representations.high,
			bounds: {
				min: [-dimensions[0] / 2, 0, -dimensions[2] / 2],
				max: [dimensions[0] / 2, dimensions[1], dimensions[2] / 2]
			},
			revision: hash(representations.low.revision + representations.high.revision),
			status: 'provisional-shared-frame'
		}
	};
	results.push(entry);
	const instanceSurfaces = new Map(inventory.instances.map((instance) => [instance.id, []]));
	for (const slice of surfaceSlices) {
		const positions = slice.userData.high.attributes.position.array;
		const destination = instanceSurfaces.get(slice.userData.inspectionInstance);
		for (const value of positions) destination.push(value);
	}
	const inspectionDirectory = path.join(root, 'apps/website/static/assets/inspection');
	await fs.mkdir(inspectionDirectory, { recursive: true });
	const exported = await writeSurfaces(
		path.join(inspectionDirectory, id + '.bin'),
		'/assets/inspection/' + id + '.bin',
		entry.geometry.revision,
		instanceSurfaces
	);
	const rows = new Map();
	for (const instance of inventory.instances) {
		if (!rows.has(instance.itemId)) {
			// Old LDraw references can contain a relocation notice as their title.
			// Resolve the display name only. The inventory retains the original ID.
			const header = await partName(instance.rendered);
			const special = {
				'bl_98138pb182.dat': 'Tile round 1 x 1 with original print',
				'3068bptd.dat': 'Tile 2 x 2 with original print',
				'20398c01.dat': 'Cup with dome lid'
			};
			rows.set(instance.itemId, {
				id: instance.itemId,
				label: special[instance.original] ?? header,
				detail: instance.original,
				rendered: instance.rendered,
				color: colors.get(instance.color),
				colorCode: instance.color,
				quantity: 0,
				targetIds: []
			});
		}
		const row = rows.get(instance.itemId);
		row.quantity++;
		row.targetIds.push(instance.id);
	}
	assert.equal(
		inventory.instances.length,
		entry.bricks,
		'Original model quantity differs from recursively instantiated BOM'
	);
	await fs.writeFile(
		path.join(inspectionDirectory, id + '.json'),
		JSON.stringify(
			{
				id,
				title: 'Parts list',
				anchor: 'parts-list',
				view: { azimuth: 25, elevation: 32 },
				introduction:
					'Every part in the complete build, grouped by original LDraw part and colour.',
				rows: [...rows.values()],
				definition: {
					frameRevision: entry.geometry.revision,
					geometry: exported.resource,
					items: [...rows.values()].map(({ id, targetIds }) => ({ id, targetIds })),
					assemblySteps,
					targets: exported.targets
				},
				provenance: {
					source: `tooling/asset-pipeline/bricks/models/Police Car ${size}.ldr`,
					sourceSha256: entry.sourceSha256,
					lowSha256: entry.geometry.low.revision,
					highSha256: entry.geometry.high.revision,
					specification: 'https://www.ldraw.org/article/218.html',
					instances: inventory.instances,
					costs: exported.costs,
					note: 'Library composite parts count once at the original model reference boundary. Existing replacement geometry does not change original part identity. Shared canonical surfaces serve Low and High; visible assembly GLBs retain their existing step/material batching.'
				}
			},
			null,
			2
		) + '\n'
	);
	console.log(
		`${id}: ${entry.bricks} bricks, ${entry.steps} steps; low ${representations.low.costs.triangleCount} triangles / ${representations.low.costs.transferBytes} bytes, high ${representations.high.costs.triangleCount} triangles / ${representations.high.costs.transferBytes} bytes`
	);
}
await fs.writeFile(
	path.join(root, 'apps/website/src/lib/showcase/brick-assets.json'),
	JSON.stringify(results, null, 2) + '\n'
);
const authors = [...new Set(provenance.files.map((f) => f.author).filter(Boolean))].sort();
await fs.writeFile(
	path.join(output, 'credits.txt'),
	`Brick models designed by Laurid Bergjohann.\nPlayground hero environment credits: hero/credits.txt\n\nGeometry derived from the LDraw.org Parts Library: https://ldraw.org/\nConverted to GLB, materials adapted, meshes merged within building steps; Low geometry simplified.\nParts receive small geometric bevels and clearances in Blender 4.5.3 LTS; broad-face normals remain planar. Local contact occlusion is baked into bevels between opaque neighbours. Transparent shells use volume transmission and scale-independent colour tint.\nStudio-specific prints replaced with plain tiles; dome-lid cup replaced with standard cup.\nThe local brick-studio.hdr is procedurally authored by this project's asset pipeline; it contains no third-party imagery.\n\nIndividual sources, authors, licenses and SHA-256 hashes:\n${JSON.stringify(provenance, null, 2)}\n\nAuthors:\n${authors.join('\n')}\n\nLicense texts: https://creativecommons.org/licenses/by/2.0/ and https://creativecommons.org/licenses/by/4.0/\n`
);
