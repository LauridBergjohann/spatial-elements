// node tooling/asset-pipeline/convert-workstation.mjs <unpacked glTF dir> <C0101 PDF>
// The source node map is intentionally bound to this export.
import { readFile, readdir, writeFile, mkdir, copyFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { Document } from '@gltf-transform/core';
import { weld, dedup, draco } from '@gltf-transform/functions';
import { Color, Box3, Vector3 } from 'three';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { createIO, hash, costs } from './showcase-io.mjs';
import { writeSurfaces } from './inspection/write-surfaces.mjs';
import { render, size } from './inspection/rasterize.mjs';
import { parts } from './workstation-parts.mjs';
import { bakeOcclusion } from './workstation-occlusion.mjs';
import { aluminium, channelOcclusion } from './industrial-finishes.mjs';
import {
	finishPanel,
	previewPanel,
	block,
	beech,
	screen,
	worktop,
	monitor
} from './workstation-finishes.mjs';

const [folder, pdf] = process.argv.slice(2);
const id = 'item-workstation',
	root = 'apps/website/static',
	catalog = 'apps/website/src/lib/showcase/';
const base = '/assets/showcase/' + id + '/' + id,
	insp = '/assets/inspection/',
	icons = root + insp + 'thumbnails/' + id + '/';
const source = await readFile(
	path.join(
		folder,
		(await readdir(folder)).find((f) => f.endsWith('.gltf'))
	)
);
assert.equal(hash(source), '79d692831ff3cdb61f2722412e1be9f99f53fe53061ae1c10ecc20783ba4af51');
const cad = JSON.parse(source);
const bin = await readFile(path.join(folder, cad.buffers[0].uri));
assert.equal(hash(bin), '5f65b2cd236193f3c436db2733a962a6d592d8b211424e56090beb7ef2c369c9');
const io = await createIO();
await mkdir(path.dirname(root + base), { recursive: true });
await mkdir(icons, { recursive: true });
await MeshoptSimplifier.ready;
function array(i) {
	const a = cad.accessors[i],
		v = cad.bufferViews[a.bufferView];
	return new (a.componentType === 5125 ? Uint32Array : Float32Array)(
		bin.buffer,
		bin.byteOffset + v.byteOffset + a.byteOffset,
		v.byteLength / 4
	);
}
function meshes(i) {
	if (i === 'monitor') return monitor();
	if (i === 240) return [worktop()];
	const node = cad.nodes[i];
	if (node.children) return node.children.flatMap(meshes);
	return cad.meshes[node.mesh].primitives.map(({ material, indices, attributes }) => ({
		// The swing arm contains a third extrusion alongside the hinge hardware.
		...([130, 135, 208].includes(i) ? { material: 19, panelId: i } : { material }),
		indices: array(indices),
		p: array(attributes.POSITION),
		n: array(attributes.NORMAL)
	}));
}

const colors = [
	'888c94',
	aluminium.hex,
	'575b61',
	'22282e',
	'34383e',
	'a8adb3',
	aluminium.hex,
	'646b71',
	'cf9b66',
	aluminium.hex,
	'93979a',
	'bc2721',
	'cad0d1',
	'edf0ec',
	'186fb0',
	'2a8656',
	'edb020',
	'b0b8bf',
	'245575',
	aluminium.hex
];
const finish = (i) =>
	i === 19
		? 'Grooves'
		: i === 8
			? 'Beech'
			: i === 18
				? 'Display'
				: [1, 6, 9].includes(i)
					? 'Anodised aluminium'
					: [5, 17].includes(i)
						? 'Steel'
						: 'Polymer';
const rows = new Map(),
	steps = Array.from({ length: 35 }, () => []),
	instances = [];
const bounds = new Box3(),
	used = [];
for (const [step, key, label, detail, ...nodes] of parts) {
	if (label) rows.set(key, { id: key, label, detail, quantity: 0, targetIds: [] });
	const row = rows.get(key);
	for (const node of nodes) {
		const target = key + '-' + ++row.quantity;
		row.targetIds.push(target);
		if (step) steps[step - 1].push(target);
		const ids = [node].flat();
		used.push(...ids);
		const groups = ids.flatMap((i) => meshes(i).map((group) => ({ ...group, node: i })));
		for (const g of groups) bounds.union(new Box3().setFromArray(g.p));
		instances.push({ step: step || 1, key, target, groups });
	}
}
assert.deepEqual(used.filter(Number.isInteger).sort(), [...cad.nodes[277].children].sort());
assert.ok(steps.every((s) => s.length));
const panels = instances.flatMap(({ groups }) => groups).filter((g) => g.panelId);
assert.deepEqual(panels.map((g) => g.panelId).sort(), [130, 135, 208]);
bakeOcclusion(instances);
for (const g of panels) {
	g.preview = previewPanel(g.panelId);
	// CAD accessors are views into the original, hashed binary.
	g.n = g.n.slice();
	finishPanel(g, g.panelId);
	finishPanel(g.preview, g.panelId);
}
const origin = bounds.getCenter(new Vector3()).toArray(),
	span = bounds.getSize(new Vector3()).toArray();
const scale = Math.max(...span);
const extent = span.map((x) => x / (2 * scale));
console.log('Frame (mm)', origin, span);
const canonical = (values) => Float32Array.from(values, (v, i) => (v - origin[i % 3]) / scale);
const expanded = (p, indices) =>
	Float32Array.from(
		{ length: indices.length * 3 },
		(_, i) => p[indices[Math.floor(i / 3)] * 3 + (i % 3)]
	);
function reduce(g, low) {
	if (g.material === 19 || g.uv || g.indices.length <= 180) return g.indices;
	// Millimetre error bounds keep rails straight and sharp folds intact.
	const [indices] = MeshoptSimplifier.simplifyWithAttributes(
		g.indices,
		g.p,
		3,
		g.n,
		3,
		low ? [0.48, 0.48, 0.48] : [1, 1, 1],
		null,
		3 * Math.max(24, Math.round((g.indices.length / 3) * (low ? 0.095 : 0.45))),
		low ? 1.8 : 0.24,
		['ErrorAbsolute', 'Permissive', 'PreserveFolds']
	);
	return indices.length ? indices : g.indices;
}
const surfaces = new Map();
const representations = {};
async function exportModel(lod) {
	const card = lod === 'low',
		low = lod !== 'high';
	const doc = new Document(),
		scene = doc.createScene(),
		buffer = doc.createBuffer();
	const materials = new Map();
	for (const [name, metal, rough] of [
		['Anodised aluminium', aluminium.metalness, aluminium.roughness],
		['Grooves', aluminium.metalness, 0.39],
		['Steel', 0.82, 0.29],
		['Polymer', 0.02, 0.52],
		['Beech', 0, 0.43],
		['Display', 0.04, 0.26]
	]) {
		const mat = doc.createMaterial(name).setMetallicFactor(metal).setRoughnessFactor(rough);
		if (name === 'Beech' || name === 'Display') {
			const image =
				name === 'Beech' ? await beech(low ? 512 : 2048) : await screen(low ? 320 : 960);
			const tex = doc.createTexture(name).setMimeType('image/jpeg').setImage(image);
			mat.setBaseColorTexture(tex);
			if (name === 'Display') mat.setEmissiveTexture(tex).setEmissiveFactor([0.46, 0.46, 0.46]);
		}
		materials.set(name, mat);
	}
	const batches = (card ? [1] : steps).map(() => new Map());
	for (const { step, key, target, groups } of instances) {
		const thumbnail = [],
			surface = [];
		for (const group of groups) {
			// At card scale the internal profile cavities and captive fasteners are subpixel.
			if (card && ['connectors', 'fixing'].includes(key)) continue;
			const g =
				low && group.preview
					? group.preview
					: card &&
						  [
								244, 245, 246, 247, 241, 249, 250, 251, 252, 160, 166, 255, 256, 257, 43, 271, 52,
								61, 157, 159, 273, 274, 275, 276
						  ].includes(group.node)
						? block(group.material, new Box3().setFromArray(group.p))
						: group;
			let indices = reduce(g, low);
			if (card && g.material !== 19 && !g.uv && indices.length > 105) {
				const [reduced] = MeshoptSimplifier.simplifyWithAttributes(
					indices,
					g.p,
					3,
					g.n,
					3,
					[0.15, 0.15, 0.15],
					null,
					3 * Math.max(10, Math.floor(g.indices.length * 0.012)),
					5,
					['Permissive', 'ErrorAbsolute', 'Prune']
				);
				if (reduced.length) indices = reduced;
			}
			const coords = canonical(g.p),
				name = card && finish(g.material) === 'Steel' ? 'Anodised aluminium' : finish(g.material);
			// The CAD reuses the grey plastic swatch for the powder-coated cabinet.
			const cabinet = key === 'drawer' && g.material === 7;
			const colorspace = new Color(cabinet ? '#b5b6b5' : '#' + colors[g.material]);
			const rgb = colorspace.toArray().map((c) => Math.round(c * 255));
			// Limit baked cavity shading on reflective extrusions. The surrounding
			// panels would otherwise absorb even the reflected studio light.
			const occlusionStrength =
				name === 'Grooves'
					? channelOcclusion
					: finish(g.material) === 'Anodised aluminium' || cabinet
						? 0.5
						: 1;
			const batch = batches[card ? 0 : step - 1];
			if (!batch.has(name)) batch.set(name, { pos: [], norm: [], color: [], tex: [] });
			const { pos, norm, color, tex } = batch.get(name);
			for (const i of indices) {
				const j = 3 * i;
				pos.push(coords[j], coords[j + 1], coords[j + 2]);
				norm.push(g.n[j], g.n[j + 1], g.n[j + 2]);
				if (name === 'Display' || name === 'Beech') tex.push(g.uv[i * 2], g.uv[i * 2 + 1]);
				else {
					const shade = 1 - (1 - (g.shade?.[i] ?? 1)) * occlusionStrength;
					color.push(
						Math.round(rgb[0] * shade),
						Math.round(rgb[1] * shade),
						Math.round(rgb[2] * shade)
					);
				}
			}
			if (!low) {
				const positions = expanded(coords, indices);
				for (const v of positions) surface.push(v);
				thumbnail.push({
					positions,
					color: colorspace
						.convertLinearToSRGB()
						.toArray()
						.map((c) => c * 255)
				});
			}
		}
		if (!low) {
			surfaces.set(target, surface);
			if (target === rows.get(key).targetIds[0]) {
				await sharp(render(thumbnail, false).buffer, {
					raw: { width: size, height: size, channels: 4 }
				})
					.resize(112)
					.webp({ quality: 92 })
					.toFile(icons + key + '.webp');
			}
		}
	}
	const attr = (data, type = 'VEC3') =>
		doc.createAccessor().setBuffer(buffer).setType(type).setArray(data);
	for (const [index, batch] of batches.entries()) {
		const mesh = doc.createMesh('Step ' + (index + 1));
		for (const [name, { pos, norm, color, tex }] of batch) {
			assert.equal(tex.length ? tex.length / 2 : color.length / 3, pos.length / 3, name);
			const p = doc
				.createPrimitive()
				.setMaterial(materials.get(name))
				.setAttribute('POSITION', attr(new Float32Array(pos)))
				.setAttribute('NORMAL', attr(new Float32Array(norm)));
			if (tex.length) p.setAttribute('TEXCOORD_0', attr(new Float32Array(tex), 'VEC2'));
			else p.setAttribute('COLOR_0', attr(new Uint8Array(color)).setNormalized(true));
			mesh.addPrimitive(p);
		}
		scene.addChild(
			doc
				.createNode('Step ' + (index + 1))
				.setExtras(card ? {} : { spatialSequenceStep: index + 1 })
				.setMesh(mesh)
		);
	}
	await doc.transform(
		dedup(),
		weld(),
		draco({ quantizePosition: 18, quantizeNormal: 12, quantizationVolume: 'scene' })
	);
	const bytes = await io.writeBinary(doc);
	const decoded = await io.readBinary(bytes);
	if (!card)
		assert.deepEqual(
			decoded
				.getRoot()
				.listNodes()
				.map((n) => n.getExtras().spatialSequenceStep),
			steps.map((_, i) => i + 1)
		);
	const stats = await costs(decoded, bytes);
	console.log(lod, stats.transferBytes, stats.triangleCount, stats.drawCalls, stats.bounds);
	const url = base + '-' + lod + '.glb';
	await writeFile(root + url, bytes);
	const resource = {
		url,
		format: 'glb',
		revision: hash(bytes),
		requirements: { decoders: ['draco'], extensions: ['KHR_draco_mesh_compression'] }
	};
	representations[lod] = { resource, costs: stats };
	return resource;
}
const low = await exportModel('low'),
	sequenceLow = await exportModel('sequenceLow'),
	high = await exportModel('high');
const revision = hash(low.revision + sequenceLow.revision + high.revision);
const pair = {
	status: 'provisional-shared-frame',
	revision,
	sourceUrl: high.url,
	low,
	high,
	sequenceLow,
	assetToFrame: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
	bounds: { min: extent.map((v) => -v), max: extent }
};
const exported = await writeSurfaces(
	root + insp + id + '.bin',
	insp + id + '.bin',
	revision,
	surfaces
);
console.log('Inspection', rows.size, surfaces.size, exported.costs);
const inventory = {
	id,
	title: 'Components',
	anchor: 'components',
	view: { azimuth: 23, elevation: 13, zoom: 1.04 },
	rows: [...rows.values()],
	definition: {
		frameRevision: revision,
		geometry: exported.resource,
		targets: exported.targets,
		items: [...rows.values()].map(({ id, targetIds }) => ({ id, targetIds })),
		assemblySteps: steps
	}
};
await writeFile(root + insp + id + '.json', JSON.stringify(inventory, null, 2) + '\n');

async function register(file, field, entry) {
	const target = (file.includes('/') ? file : catalog + file) + '.json';
	const data = JSON.parse(await readFile(target));
	const i = data.findIndex((a) => a[field] === id);
	data[i < 0 ? data.length : i] = entry;
	await writeFile(target, JSON.stringify(data, null, 2) + '\n');
}
const runtime = {
	brandId: 'item',
	spatialElementId: id,
	pair,
	poster: {
		src: base + '-poster.webp',
		alt: 'Height-adjustable workstation with a tool panel and monitor',
		width: 1024,
		height: 1024
	}
};
await register('geometry-assets', 'spatialElementId', runtime);
const sourceCosts = await costs(
	await io.read(
		path.join(
			folder,
			(await readdir(folder)).find((f) => f.endsWith('.gltf'))
		)
	),
	Buffer.concat([source, bin])
);
await register('tooling/asset-pipeline/showcase-geometry-report', 'spatialElementId', {
	schemaVersion: 1,
	...runtime,
	source: {
		origin: 'item',
		file: cad.scenes[0].name + '.gltf',
		sha256: hash(source),
		costs: sourceCosts,
		excludedNodes: []
	},
	tools: { recipe: 'convert-workstation.mjs' },
	representations,
	decisions: [
		'Batch the card by finish. Keep 35 independently visible steps in both detail representations.',
		'Keep CAD slots at full resolution and extrude open T channels for both smaller variants.',
		'Added a display at the VESA plate and a radiused beech top.'
	]
});
await copyFile(pdf, root + '/assets/assembly/' + id + '.pdf');
