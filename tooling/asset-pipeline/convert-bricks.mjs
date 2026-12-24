import { brickView } from '../../apps/website/src/lib/showcase/brickView.ts';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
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
import { Box3, Vector3, Matrix4, BufferGeometry, BufferAttribute } from 'three';
import { readModel } from './brick-loader.mjs';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createIO, costs, hash } from './showcase-io.mjs';
import { brickInventory, bindBrickInstances, ldrawColors } from './inspection/brick-inventory.mjs';
import { writeSurfaces } from './inspection/write-surfaces.mjs';

import { builds, readParts } from './brick-sources.mjs';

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
const inspectionDirectory = path.join(root, 'apps/website/static/assets/inspection');
await fs.mkdir(inspectionDirectory, { recursive: true });
const scratch = path.join(root, '.artifacts/brick-surfaces');
await fs.mkdir(scratch, { recursive: true });
await MeshoptSimplifier.ready;
const results = [];
const colors = ldrawColors(await fs.readFile(path.join(library, 'LDConfig.ldr'), 'utf8'));
colors.set(100040, colors.get(10375));
for (const { id, slug, title, yaw } of builds) {
	console.log('Converting', id);
	const parts = new Map(readParts(id).map((row) => [row.id, row]));
	const source = await fs.readFile(path.join(sources, 'models', title + '.ldr'), 'utf8');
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
	const model = await readModel(text);
	bindBrickInstances(model, inventory.tree);
	// LDraw units are 0.4 mm, with Y pointing down. Orient the cars along Z.
	model.rotation.set(Math.PI, 0, 0);
	model.rotateY(yaw);
	model.scale.setScalar(0.0004);
	model.updateMatrixWorld(true);
	const box = new Box3().setFromObject(model),
		center = box.getCenter(new Vector3());
	const translation = new Matrix4().makeTranslation(-center.x, -box.min.y, -center.z);
	const instanceSteps = new Map(
		inventory.steps.flatMap((ids, step) => ids.map((id) => [id, step]))
	);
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
			// Distinguish tyre rubber from plastic of the same colour.
			rubber ||= /(?:^|\/)(56890|92402|56891|30648|87697)\.dat$/i.test(
				node.userData.fileName ?? ''
			);
			node = node.parent;
		}
		step = instanceSteps.get(instanceId);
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
	const outputFile = path.join(scratch, `${id}-output.bin`);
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
	const bytes = await fs.readFile(outputFile);
	let cursor = 0;
	function floats(count) {
		const values = new Float32Array(bytes.buffer, bytes.byteOffset + cursor, count);
		cursor += 4 * count;
		return values;
	}
	for (const slice of surfaceSlices) {
		for (const lod of ['low', 'high']) {
			const count = bytes.readUInt32LE(cursor);
			cursor += 4;
			const geometry = new BufferGeometry();
			geometry.setAttribute(
				'position',
				new BufferAttribute(
					floats(count * 3).map((v) => v / 1000),
					3
				)
			);
			geometry.setAttribute('normal', new BufferAttribute(floats(count * 3), 3));
			const uv = new Float32Array(count * 2);
			floats(count).forEach((v, i) => {
				uv[2 * i] = (v * 255 + 0.5) / 256;
				uv[2 * i + 1] = 0.5;
			});
			geometry.setAttribute('uv', new BufferAttribute(uv, 2));
			slice.userData[lod] = geometry;
		}
	}
	assert.equal(cursor, bytes.length);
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
				const window = /Trans_(Light_Blue|Clear|Black)/.test(source.name);
				// Lightly tinted moulded transparent plastic. Keep opacity at one so
				// reflection remains visible; transmission owns the transparent portion.
				material.setBaseColorFactor([
					...colour.map((c) =>
						/Trans_Light_Blue/.test(source.name) ? c : window && !/Trans_Black/.test(source.name) ? 0.6 + 0.4 * c : 0.18 + 0.82 * c
					),
					1
				]);
				material.setExtension(
					'KHR_materials_transmission',
					// The tint controls colour; do not mix an opaque diffuse layer into
					// clear plastic. Fresnel reflections still come from the physical IOR.
					transmission.createTransmission().setTransmissionFactor(1)
				);
				// Three applies a minimum roughness even to polished surfaces. Its
				// transmission mip level also depends on IOR. Use a smaller effective
				// index for thin panes to keep the interior legible through two walls.
				material.setExtension('KHR_materials_ior', ior.createIOR().setIOR(window ? 1.16 : 1.49));
				material.setExtension(
					'KHR_materials_volume',
					// Catalog placement scales models into CSS-pixel world units. Three's
					// volume absorption measures world distance, so a millimetre extinction
					// length would black out those previews. Use a scale-independent base
					// tint while retaining physical thickness for refraction in every view.
					volume.createVolume().setThicknessFactor(window ? 0.00055 : 0.0008)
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
		title,
		slug,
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
	const exported = await writeSurfaces(
		path.join(inspectionDirectory, id + '.bin'),
		'/assets/inspection/' + id + '.bin',
		entry.geometry.revision,
		instanceSurfaces
	);
	const rows = new Map();
	for (const instance of inventory.instances) {
		if (!rows.has(instance.itemId)) {
			const part = parts.get(instance.itemId);
			assert.ok(part, 'Missing Studio row ' + instance.itemId);
			rows.set(instance.itemId, {
				id: instance.itemId,
				label: part.label,
				brickLink: { number: part.number, color: part.color },
				detail: instance.original,
				rendered: instance.rendered,
				color: { ...colors.get(instance.color), name: part.colorName },
				colorCode: instance.color,
				quantity: 0,
				targetIds: []
			});
		}
		const row = rows.get(instance.itemId);
		row.quantity++;
		row.targetIds.push(instance.id);
	}
	for (const part of parts.values()) assert.equal(rows.get(part.id)?.quantity, part.count, part.id);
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
				view: brickView(id, 25, 32),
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
					source: `tooling/asset-pipeline/bricks/models/${title}.ldr`,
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
const pathToFrames = path.join(sources, '../inspection/inventory.json');
const frames = JSON.parse(await fs.readFile(pathToFrames, 'utf8'));
const brickFrames = results.map(({ id, title, geometry }) => ({
	id,
	section: 'Parts list',
	source: 'tooling/asset-pipeline/bricks/models/' + title + '.ldr',
	frame: geometry,
	review: 'Checked against the Studio CSV at the original part boundary before bevel and batching.',
	status: 'prepared'
}));
const firstBrick = frames.findIndex((entry) => entry.id.startsWith('brick-'));
const inventory = frames.filter((entry) => !entry.id.startsWith('brick-'));
inventory.splice(firstBrick < 0 ? inventory.length : firstBrick, 0, ...brickFrames);
await fs.writeFile(pathToFrames, JSON.stringify(inventory, null, 2) + '\n');
const authors = [...new Set(provenance.files.map((f) => f.author).filter(Boolean))].sort();
await fs.writeFile(
	path.join(root, 'apps/website/src/lib/showcase/brick-authors.json'),
	JSON.stringify(authors, null, '\t') + '\n'
);
await fs.writeFile(
	path.join(output, 'credits.txt'),
	`Brick models designed by Louis and Laurid Bergjohann.\nPlayground hero environment credits: hero/credits.txt\n\nGeometry derived from the LDraw.org Parts Library: https://ldraw.org/\nConverted to GLB, materials adapted, meshes merged within building steps; Low geometry simplified.\nParts receive small geometric bevels and clearances in Blender 4.5.3 LTS; broad-face normals remain planar. Local contact occlusion is baked into bevels between opaque neighbours. Transparent shells use volume transmission and scale-independent colour tint.\nStudio decorations mapped to available LDraw prints or plain tiles; dome-lid cup replaced with standard cup.\nThe local brick-studio.hdr is procedurally authored by this project's asset pipeline; it contains no third-party imagery.\n\nIndividual sources, authors, licenses and SHA-256 hashes:\n${JSON.stringify(provenance, null, 2)}\n\nAuthors:\n${authors.join('\n')}\n\nLicense texts: https://creativecommons.org/licenses/by/2.0/ and https://creativecommons.org/licenses/by/4.0/\n`
);
