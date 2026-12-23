import { expect, test } from 'vitest';
import { inspectionIds } from '../../apps/website/src/lib/showcase/inspectionData';
import { inspectionThumbnail } from '../../apps/website/src/lib/showcase/inspectionThumbnail';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { Document } from '@gltf-transform/core';
import { brickInventory, bindBrickInstances } from './inspection/brick-inventory.mjs';
import { sourceSurfaces } from './inspection/source-surfaces.mjs';
import { writeSurfaces } from './inspection/write-surfaces.mjs';
import {
	Group,
	Mesh,
	BufferGeometry,
	BufferAttribute,
	MeshBasicMaterial,
	Matrix4,
	Vector3,
	Raycaster
} from 'three';
import { createIO } from './showcase-io.mjs';
import { InspectionRaycast } from '../../packages/core/src/stage/InspectionRaycast.js';
import { indexInspection } from '../../packages/core/src/spatial-element/spatialInspection.js';
import {
	unpackInspectionSurfaces,
	decodeInspectionSurfaces
} from '../../packages/core/src/stage/inspectionGeometry.js';
import os from 'node:os';
import path from 'node:path';

const root = new URL('../../', import.meta.url);
const read = async (file: string) => JSON.parse(await fs.readFile(new URL(file, root), 'utf8'));
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

test('assembly guides cover every physical brick exactly once and match the PDF parts trays', async () => {
	const models = await read('apps/website/src/lib/showcase/brick-assets.json');
	const fourth: Record<string, number[]> = {
		micro: [1, 1, 2, 2],
		medi: [1, 2, 2],
		maxi: [2, 4, 4]
	};
	for (const { id, steps, bricks } of models) {
		const size = id.slice('brick-police-'.length);
		const base = 'apps/website/static/assets/';
		const { definition, rows } = await read(base + 'inspection/' + id + '.json');
		const additions: string[][] = definition.assemblySteps;
		expect(additions).toHaveLength(steps);
		expect(additions.every((group) => group.length > 0)).toBe(true);
		expect(additions.flat()).toHaveLength(bricks);
		expect(additions.flat().sort()).toEqual(
			definition.targets.map((t: { id: string }) => t.id).sort()
		);
		if (fourth[size])
			expect(
				rows
					.map(
						(row: { targetIds: string[] }) =>
							row.targetIds.filter((target) => additions[3].includes(target)).length
					)
					.filter(Boolean)
					.sort()
			).toEqual(fourth[size]);
		const pdf = await fs.readFile(
			new URL(base + 'assembly/' + id.replace('brick-police-', 'police-car-') + '.pdf', root)
		);
		expect(pdf.toString('ascii', 0, 5)).toBe('%PDF-');
		const xml = (
			await fs.readFile(new URL(base + 'assembly/' + id + '.xml', root), 'utf8')
		).replace(/\s+/g, '');
		for (const { brickLink, quantity } of rows) {
			expect(xml).toContain(
				`<ITEMID>${brickLink.number}</ITEMID><COLOR>${brickLink.color}</COLOR><MINQTY>${quantity}</MINQTY>`
			);
		}
	}
});

test('workstation frame, both assembly models and all inspection instances agree', async () => {
	const catalog = await read('apps/website/src/lib/showcase/geometry-assets.json');
	const { pair } = catalog.find((a: any) => a.spatialElementId === 'item-workstation');
	const base = 'apps/website/static';
	const { definition, rows } = await read(base + '/assets/inspection/item-workstation.json');
	const index = indexInspection(definition);
	expect(definition.frameRevision).toBe(pair.revision);
	expect(index.targets.size).toBe(72);
	expect(rows).toHaveLength(44);
	expect(rows.flatMap((row: any) => row.targetIds).sort()).toEqual(
		[...index.targets.keys()].sort()
	);
	expect(definition.assemblySteps).toHaveLength(35);
	expect(definition.assemblySteps.every((s: string[]) => s.length)).toBe(true);
	expect(definition.assemblySteps[26]).toEqual(['vesa-1', 'monitor-1']);
	const bytes = await fs.readFile(new URL(base + definition.geometry.url, root));
	expect(sha(bytes)).toBe(definition.geometry.sha256);
	const surfaces = decodeInspectionSurfaces(
		await unpackInspectionSurfaces(gunzipSync(bytes)),
		pair.revision
	);
	expect([...surfaces.keys()].sort()).toEqual([...index.targets.keys()].sort());
	for (const surface of surfaces.values()) surface.dispose();
	for (const model of [pair.sequenceLow, pair.high]) {
		const glb = await fs.readFile(new URL(base + model.url, root));
		expect(sha(glb)).toBe(model.revision);
		const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString());
		expect(json.nodes.map((node: any) => node.extras.spatialSequenceStep)).toEqual(
			Array.from({ length: 35 }, (_, i) => i + 1)
		);
	}
});

test('photo-based inspection entries have thumbnails and matching brick colours share one file', async () => {
	const paths = new Set<string>();
	const bricks = new Map<string, string>();
	for (const product of inspectionIds) {
		// Wurm terminal rows use connection icons rather than part photographs.
		if (product.startsWith('wurm-')) continue;
		const { rows } = await read(`apps/website/static/assets/inspection/${product}.json`);
		for (const row of rows) {
			const src = inspectionThumbnail(product, row.id);
			paths.add(src);
			if (product.startsWith('brick-')) {
				expect(bricks.get(row.id) ?? src).toBe(src);
				bricks.set(row.id, src);
			}
		}
	}
	const files = [...paths];
	for (let i = 0; i < files.length; i += 8) {
		await Promise.all(
			files.slice(i, i + 8).map(async (src) => {
				const bytes = await fs.readFile(new URL('apps/website/static' + src, root));
				expect(bytes.toString('ascii', 8, 12), src).toBe('WEBP');
			})
		);
	}
});

test('every Wurm region clears its actual connector housing in both canonical LODs', async () => {
	const assets = await read('apps/website/src/lib/showcase/geometry-assets.json'),
		io = await createIO();
	for (const id of [
		'wurm-asv101',
		'wurm-atv230',
		'wurm-fkl003',
		'wurm-fkp003',
		'wurm-multigate3'
	]) {
		const config = await read(`apps/website/static/assets/inspection/${id}.json`),
			pair = assets.find((a: any) => a.spatialElementId === id).pair;
		for (const lod of ['low', 'high']) {
			const bytes = await fs.readFile(new URL('apps/website/static' + pair[lod].url, root));
			expect(sha(bytes)).toBe(pair[lod].revision);
			const doc = await io.readBinary(bytes),
				meshes: Mesh[] = [],
				acceleration = new InspectionRaycast();
			for (const node of doc.getRoot().listNodes())
				for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
					const geometry = new BufferGeometry();
					geometry.setAttribute(
						'position',
						new BufferAttribute(
							new Float32Array(primitive.getAttribute('POSITION')!.getArray()!),
							3
						)
					);
					if (primitive.getIndices())
						geometry.setIndex(
							new BufferAttribute(new Uint32Array(primitive.getIndices()!.getArray()!), 1)
						);
					const mesh = new Mesh(geometry, new MeshBasicMaterial());
					mesh.applyMatrix4(
						new Matrix4()
							.fromArray(pair.assetToFrame)
							.multiply(new Matrix4().fromArray(node.getWorldMatrix()))
					);
					mesh.updateMatrixWorld();
					meshes.push(mesh);
				}
			for (const target of config.definition.targets) {
				const axis = target.region.size[1] < 0.001 ? 1 : 2,
					origin = new Vector3(...target.region.center);
				origin.setComponent(axis, origin.getComponent(axis) + 1);
				const direction = new Vector3();
				direction.setComponent(axis, -1);
				const ray = new Raycaster(origin, direction);
				const nearest = Math.min(
					...meshes.map((mesh) => acceleration.distance(mesh, ray) ?? Infinity)
				);
				expect(nearest, `${id} ${lod} ${target.id}`).toBeGreaterThan(
					1 - target.region.size[axis] / 2
				);
				expect(nearest, `${id} ${lod} ${target.id} has no connector behind it`).toBeLessThan(1.02);
			}
			acceleration.clear();
			for (const mesh of meshes) {
				mesh.geometry.dispose();
				(mesh.material as MeshBasicMaterial).dispose();
			}
		}
	}
}, 60_000);
test('MPD counts instantiated references, inherits colour and preserves original identities', () => {
	const ref = (color: number, name: string) => `1 ${color} 0 0 0 1 0 0 0 1 0 0 0 1 ${name}`;
	const mpd = [
		'0 FILE main.ldr',
		ref(4, 'sub.ldr'),
		ref(1, 'sub.ldr'),
		'0 FILE sub.ldr',
		ref(16, 'printed.dat'),
		ref(14, 'composite.dat'),
		'0 FILE unused.ldr',
		ref(2, 'unused.dat')
	].join('\n');
	const inventory = brickInventory(mpd, 'test', { 'printed.dat': 'plain.dat' });
	expect(inventory.instances.map((i: any) => [i.id, i.original, i.rendered, i.color])).toEqual([
		['test:0.0', 'printed.dat', 'plain.dat', 4],
		['test:0.1', 'composite.dat', 'composite.dat', 14],
		['test:1.0', 'printed.dat', 'plain.dat', 1],
		['test:1.1', 'composite.dat', 'composite.dat', 14]
	]);
	const model = new Group();
	for (let i = 0; i < 2; i++) {
		const sub = new Group();
		sub.userData.fileName = 'sub.ldr';
		model.add(sub);
		for (const file of ['plain.dat', 'composite.dat']) {
			const part = new Group();
			part.userData.fileName = file;
			part.add(new Mesh(), new Mesh());
			sub.add(part);
		}
	}
	bindBrickInstances(model, inventory.tree);
	expect(
		model.children.flatMap((s) => s.children.map((p) => p.userData.inspectionInstance))
	).toEqual(inventory.instances.map((i: any) => i.id));
	expect(() => brickInventory('0 FILE main.ldr\n' + ref(16, 'main.ldr'), 'cyclic')).toThrow(
		'Cyclic'
	);
});

test('source topology separates disconnected tools, keeps materials and rejects changed selectors', () => {
	const doc = new Document(),
		buffer = doc.createBuffer(),
		scene = doc.createScene();
	const mesh = doc.createMesh();
	for (const offset of [0, 1])
		mesh.addPrimitive(
			doc.createPrimitive().setAttribute(
				'POSITION',
				doc
					.createAccessor()
					.setBuffer(buffer)
					.setType('VEC3')
					.setArray(new Float32Array([offset, 0, 0, offset + 0.1, 0, 0, offset, 0.1, 0]))
			)
		);
	scene.addChild(doc.createNode('tool').setMesh(mesh));
	const surfaces = sourceSurfaces(doc, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
	expect(surfaces).toHaveLength(2);
	expect(surfaces[0].fingerprint).not.toBe(surfaces[1].fingerprint);
	expect(surfaces.map((s: any) => s.node)).toEqual(['tool', 'tool']);
});

test('export, Draco decode and packed runtime decode preserve exact instance ownership', async () => {
	const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'inspection-'));
	try {
		const surfaces = new Map([
			['multi', [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, 0, 1, 1]],
			['neighbour', [2, 0, 0, 3, 0, 0, 2, 1, 0]]
		]);
		const file = path.join(folder, 'surface.bin');
		const output = await writeSurfaces(file, '/surface.bin', 'frame-1', surfaces);
		const bytes = await fs.readFile(file);
		expect(sha(bytes)).toBe(output.resource.sha256);
		const data = await unpackInspectionSurfaces(gunzipSync(bytes));
		const decoded = decodeInspectionSurfaces(data, 'frame-1');
		expect([...decoded.keys()].sort()).toEqual(['multi', 'neighbour']);
		expect(decoded.get('multi')!.index!.count).toBe(6);
		expect(decoded.get('neighbour')!.boundingBox!.min.x).toBeCloseTo(2, 4);
		expect(() => decodeInspectionSurfaces(data, 'wrong')).toThrow();
		for (const g of decoded.values()) g.dispose();
	} finally {
		await fs.rm(folder, { recursive: true, force: true });
	}
});

const ids = [
	'wurm-asv101',
	'wurm-atv230',
	'wurm-fkl003',
	'wurm-fkp003',
	'wurm-multigate3',
	'brick-police-micro',
	'brick-police-medi',
	'brick-police-maxi',
	'brick-volcano-atv',
	'brick-firestation',
	'brick-volcano-truck',
	'tool-check-plus',
	'kraftform-xxl',
	'kraftform-kompakt',
	'winkelschluessel',
	'kraftform-kompakt-20'
];
for (const id of ids)
	test(`checked artifact: ${id}`, async () => {
		const config = await read(`apps/website/static/assets/inspection/${id}.json`);
		const index = indexInspection(config.definition);
		expect(index.targets.size).toBeGreaterThan(0);
		expect(new Set(config.rows.map((r: any) => r.id)).size).toBe(config.rows.length);
		expect(config.rows.flatMap((r: any) => r.targetIds).sort()).toEqual(
			[...index.targets.keys()].sort()
		);
		if (config.definition.geometry) {
			const bytes = await fs.readFile(
				new URL('apps/website/static' + config.definition.geometry.url, root)
			);
			expect(sha(bytes)).toBe(config.definition.geometry.sha256);
			const decoded = decodeInspectionSurfaces(
				await unpackInspectionSurfaces(gunzipSync(bytes)),
				config.definition.frameRevision
			);
			expect([...decoded.keys()].sort()).toEqual([...index.targets.keys()].sort());
			expect(bytes.length).toBe(config.provenance.costs.transferBytes);
			expect(config.provenance.costs.idleDrawCalls).toBe(0);
			// Bound the selection data separately from the visible geometry.
			const budget =
				id === 'brick-firestation'
					? { transfer: 10_000_000, decoded: 62_000_000 }
					: id === 'brick-volcano-truck'
						? { transfer: 9_600_000, decoded: 58_000_000 }
						: { transfer: 2_100_000, decoded: 9_000_000 };
			expect(bytes.length).toBeLessThan(budget.transfer);
			expect(config.provenance.costs.decodedBytes).toBeLessThan(budget.decoded);
			for (const [targetId, geometry] of decoded) {
				// A collapsed source fragment is not a separate physical tool/part.
				expect(geometry.boundingBox!.getSize(new Vector3()).length(), targetId).toBeGreaterThan(
					1e-6
				);
				geometry.dispose();
			}
		}
		if (id.startsWith('brick-')) {
			const expected = {
				'brick-police-micro': 114,
				'brick-police-medi': 164,
				'brick-police-maxi': 254,
				'brick-volcano-atv': 74,
				'brick-firestation': 1087,
				'brick-volcano-truck': 1493
			}[id];
			expect(config.rows.reduce((n: number, r: any) => n + r.quantity, 0)).toBe(expected);
			expect(config.provenance.instances).toHaveLength(expected!);
			expect(index.targets.size).toBe(expected);
			for (const row of config.rows) {
				expect(row.quantity).toBe(row.targetIds.length);
				expect(row.id).toBe(row.detail + ':' + row.colorCode);
			}
			const inv = (await read('tooling/asset-pipeline/inspection/inventory.json')).find(
				(x: any) => x.id === id
			);
			expect(config.definition.frameRevision).toBe(inv.frame.revision);
			for (const lod of ['low', 'high']) {
				const bytes = await fs.readFile(new URL('apps/website/static' + inv.frame[lod].url, root));
				expect(sha(bytes)).toBe(config.provenance[lod + 'Sha256']);
			}
			const original = brickInventory(
				await fs.readFile(new URL(inv.source, root), 'utf8'),
				id,
				(await read('tooling/asset-pipeline/bricks/provenance.json')).replacements
			);
			expect(original.instances).toEqual(config.provenance.instances);
		}
		if (!id.startsWith('wurm-') && !id.startsWith('brick-')) {
			const recipe = await read(`tooling/asset-pipeline/inspection/${id}.json`);
			const selectors = recipe.targets.flatMap((t: any) =>
				t.components.map((c: any) => [c.node, c.primitive, c.fingerprint].join('/'))
			);
			expect(new Set(selectors).size).toBe(selectors.length);
			expect(selectors.length).toBe(config.provenance.coverage.sourceComponents);
			expect(recipe.targets.map((t: any) => t.id).sort()).toEqual([...index.targets.keys()].sort());
		}
	}, 30_000);

test('Household Set 1 covers the 43 documented tools, with storage and earlier VDE blades kept separate', async () => {
	const recipe = await read('tooling/asset-pipeline/inspection/tool-check-plus.json');
	const config = await read('apps/website/static/assets/inspection/tool-check-plus.json');
	const product = (await read('apps/website/src/lib/showcase/products.json')).find(
		(p: any) => p.id === 'tool-check-plus'
	);
	expect(product.title).toBe('Tool Rebel Household Set 1');
	expect(product.sourceUrl).toBe(recipe.sourceUrl);
	expect(config.rows).toEqual(recipe.rows);
	expect(config.provenance.verification).toEqual(recipe.verification);
	const tools = recipe.rows.filter((r: any) => r.id !== 'case');
	const reference = recipe.verification.currentShopContents;
	expect(tools).toHaveLength(43);
	expect(reference).toHaveLength(43);
	expect(new Set(reference.map((r: any) => r.articleNumber)).size).toBe(43);
	expect(reference.map((r: any) => r.rowId).sort()).toEqual(tools.map((r: any) => r.id).sort());
	expect(tools.reduce((n: number, r: any) => n + r.quantity, 0)).toBe(43);
	expect(recipe.targets).toHaveLength(44);
	expect(tools.filter((r: any) => r.id.startsWith('key-'))).toHaveLength(8);
	expect(recipe.targets.some((t: any) => t.id === 'tool-check-plus:key-1')).toBe(false);
	expect(
		recipe.targets.find((t: any) => t.id === 'tool-check-plus:key-2').components
	).toContainEqual({ node: 'Cube.004', primitive: 0, fingerprint: 'ad880be2bf1b5e992b13' });
	for (const id of recipe.verification.currentReplacementRows) {
		expect(tools.find((r: any) => r.id === id).detail).toContain('154 mm');
		expect(reference.find((r: any) => r.rowId === id).dimension).toContain('157 mm');
	}
	expect(
		['long-bit-3', 'long-bit-4', 'long-bit-5'].map(
			(id) => tools.find((r: any) => r.id === id).detail
		)
	).toEqual(['867/4 Z · TX 25 × 89 mm', '867/4 Z · TX 15 × 89 mm', '867/4 Z · TX 20 × 89 mm']);
});
