import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import report from './showcase-geometry-report.json';
import products from './showcase-products.json';
import runtime from '../../apps/website/src/lib/showcase/geometry-assets.json';
import catalog from '../../apps/website/src/lib/showcase/products.json';
import { productSegment } from '../../apps/website/src/lib/showcase/segments';
import { createIO } from './showcase-io.mjs';
import { Ray, Vector3 } from 'three';
import presentations from '../../apps/website/src/lib/showcase/presentation.json';

it('ships one reviewed LOD pair for every showcase product without the offline audit in the client bundle', () => {
	const ids = catalog.map(product => product.id).sort();
	expect(report.map((entry) => entry.spatialElementId).sort()).toEqual(ids);
	expect(runtime.map((entry) => entry.spatialElementId).sort()).toEqual(ids);
	for (const entry of runtime) {
		expect(Object.keys(entry).sort()).toEqual(['brandId', 'pair', 'poster', 'spatialElementId']);
		const audit = report.find((item) => item.spatialElementId === entry.spatialElementId)!;
		expect(entry.pair).toEqual(audit.pair);
		expect(entry.poster).toEqual(audit.poster);
	}
});

for (const entry of report) {
	it(`keeps the ${entry.spatialElementId} model files, performance audit and shared frame synchronized`, () => {
		expect(entry.pair.assetToFrame).toHaveLength(16);
		expect(entry.pair.assetToFrame.every(Number.isFinite)).toBe(true);
		const product = products.products.find((product) => product.id === entry.spatialElementId);
		if (product?.normalizeFrame) {
			expect(
				Math.max(...entry.pair.bounds.max.map((value, axis) => value - entry.pair.bounds.min[axis]))
			).toBeCloseTo(1, 10);
		}
		expect(entry.representations.low.costs.triangleCount).toBeLessThanOrEqual(
			entry.representations.high.costs.triangleCount
		);
		expect(entry.representations.high.costs.triangleCount).toBeLessThanOrEqual(
			entry.source.costs.triangleCount
		);
		// The watch retains its original geometry. Product category models have a
		// tighter budget so a grid does not accidentally receive detailed sources.
		expect(entry.representations.low.costs.triangleCount).toBeLessThanOrEqual(
			entry.spatialElementId === 'chronograph'
				? 54000
				: (product?.reviewedLowTriangleLimit ?? 30000)
		);
		expect(entry.representations.low.costs.drawCalls).toBeLessThanOrEqual(9);
		expect(entry.representations.low.costs.estimatedTextureBytes).toBeLessThanOrEqual(
			13 * 1024 * 1024
		);
		for (const lod of ['low', 'high'] as const) {
			const resource = entry.pair[lod];
			const costs = entry.representations[lod].costs;
			expect(resource.url).toBe(
				`/assets/showcase/${entry.spatialElementId}/${entry.spatialElementId}-${lod}.glb`
			);
			const bytes = readFileSync(
				new URL(`../../apps/website/static${resource.url}`, import.meta.url)
			);
			expect(bytes.readUInt32LE(0)).toBe(0x46546c67);
			expect(bytes.readUInt32LE(4)).toBe(2);
			expect(bytes.readUInt32LE(8)).toBe(bytes.length);
			expect(bytes.length).toBe(costs.transferBytes);
			const revision = createHash('sha256').update(bytes).digest('hex');
			expect(revision).toBe(resource.revision);
			expect(revision).toBe(costs.sha256);
			const gltf = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
			// An imported light changes the shared catalog lighting when its card
			// enters the viewport, recompiling every visible product's shader.
			expect(gltf.extensionsUsed ?? []).not.toContain('KHR_lights_punctual');
			expect(gltf.cameras ?? []).toHaveLength(0);
			for (const node of gltf.nodes) {
				expect(node.camera).toBeUndefined();
				expect(node.extensions?.KHR_lights_punctual).toBeUndefined();
			}
			let triangles = 0;
			let draws = 0;
			for (const node of gltf.nodes) {
				for (const primitive of gltf.meshes?.[node.mesh]?.primitives ?? []) {
					triangles += gltf.accessors[primitive.indices ?? primitive.attributes.POSITION].count / 3;
					draws++;
				}
			}
			expect(triangles).toBe(costs.triangleCount);
			expect(draws).toBe(costs.drawCalls);
			expect(gltf.materials.length).toBe(costs.materialCount);
			expect(gltf.extensionsUsed.sort()).toEqual([...resource.requirements.extensions].sort());
		}
	});
}

const generated = new Set(products.products.filter(product => product.generated).map(product => product.id));

it('keeps industrial finishes and the single display and badge faces across LODs', () => {
	function model(id: string, lod: string) {
		const bytes = readFileSync(new URL(
			`../../apps/website/static/assets/showcase/item-${id}/item-${id}-${lod}.glb`, import.meta.url
		));
		const gltf = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
		return (name: string) => {
			const index = gltf.materials.findIndex((material: { name: string }) => material.name === name);
			expect(index, `${id}/${lod}/${name}`).toBeGreaterThanOrEqual(0);
			let triangles = 0;
			for (const mesh of gltf.meshes) for (const primitive of mesh.primitives) {
				if (primitive.material === index) triangles += gltf.accessors[primitive.indices].count / 3;
			}
			expect(triangles).toBeGreaterThan(0);
			return { ...gltf.materials[index], triangles };
		};
	}
	const { metallicFactor, roughnessFactor } = model('workstation', 'high')('Anodised aluminium').pbrMetallicRoughness;
	for (const lod of ['low', 'high', 'sequenceLow']) {
		const station = model('workstation', lod);
		expect(station('Display').triangles).toBe(2);
		expect(station('Grooves').pbrMetallicRoughness.baseColorTexture).toBeUndefined();
		expect(station('Anodised aluminium').pbrMetallicRoughness).toMatchObject({ metallicFactor, roughnessFactor });
		if (lod === 'sequenceLow') continue;
		const robot = model('robot', lod), profile = model('profile', lod), table = model('assembly-table', lod);
		for (const finish of [robot('Aluminium'), profile('Profil.002'), table('Anodised aluminium'),
			model('shelving', lod)('Anodised aluminium')]) {
			expect(finish.pbrMetallicRoughness).toMatchObject({ metallicFactor, roughnessFactor });
		}
		expect(robot('Aufkleber').triangles).toBe(2);
		expect(profile('Profil_Kante.002').normalTexture).toBeDefined();
		expect(profile('Profil_Kante.002').pbrMetallicRoughness.baseColorTexture).toBeUndefined();
		expect(profile('Profil.002').normalTexture).toBeDefined();
		expect(table('Beech').pbrMetallicRoughness.baseColorTexture).toBeDefined();
		expect(model('connector', lod)('Gewinde').triangles).toBeGreaterThan(3000);
	}
});

it('keeps reflected light in the recesses of the profile and tool panels at every resolution', async () => {
	const io = await createIO();
	for (const [id, material] of [['item-profile', 'Profil.002'], ['item-workstation', 'Grooves']]) {
		const { pair } = runtime.find(entry => entry.spatialElementId === id)!;
		for (const model of [pair.low, pair.sequenceLow, pair.high]) {
			if (!model) continue;
			const doc: import('@gltf-transform/core').Document = await io.readBinary(
				readFileSync(new URL('../../apps/website/static' + model.url, import.meta.url))
			);
			// Compare linear reflectance within one finish. The profile stores a
			// multiplier, while the tool panels include the silver base colour.
			let darkest = Infinity, brightest = 0;
			for (const mesh of doc.getRoot().listMeshes()) for (const primitive of mesh.listPrimitives()) {
				if (primitive.getMaterial()?.getName() !== material) continue;
				const colors = primitive.getAttribute('COLOR_0')!;
				for (let i = 0; i < colors.getCount(); i++) {
					const red = colors.getElement(i, [])[0];
					darkest = Math.min(darkest, red);
					brightest = Math.max(brightest, red);
				}
			}
			expect(darkest / brightest, model.url).toBeGreaterThan(0.5);
			expect(darkest / brightest, model.url).toBeLessThan(0.75);
		}
	}
});

it('retains the open 40 mm tool channels in all three workstation models', async () => {
	const io = await createIO();
	const station = runtime.find((entry) => entry.spatialElementId === 'item-workstation')!;
	const { pair } = station;
	const v = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3();
	for (const resource of [pair.low, pair.sequenceLow!, pair.high]) {
		const doc: import('@gltf-transform/core').Document = await io.readBinary(
			readFileSync(new URL('../../apps/website/static' + resource.url, import.meta.url))
		);
		const panels = doc.getRoot().listMeshes().flatMap(mesh => mesh.listPrimitives())
			.filter(p => p.getMaterial()?.getName() === 'Grooves');
		// Probe a section through the front face of the lower 854 mm panel.
		// Model space is centred and normalised by the longest CAD extent.
		const width = 2262.23;
		function depth(y: number) {
			const ray = new Ray(new Vector3(0, pair.bounds.min[1] + (1189.5 - 29.5 + y) / width, 1),
				new Vector3(0, 0, -1));
			let front = -Infinity;
			for (const panel of panels) {
				const pos = panel.getAttribute('POSITION')!;
				const ix = panel.getIndices()!.getArray()!;
				const coords = pos.getArray()!;
				for (let i = 0; i < ix.length; i += 3) {
					a.fromArray(coords, ix[i] * 3);
					b.fromArray(coords, ix[i + 1] * 3);
					c.fromArray(coords, ix[i + 2] * 3);
					if (ray.intersectTriangle(a, b, c, true, v)) front = Math.max(front, v.z);
				}
			}
			expect(Number.isFinite(front)).toBe(true);
			return front * width;
		}
		const face = depth(10);
		for (const y of [20, 60, 100]) expect(face - depth(y)).toBeCloseTo(12.55, 1);
	}
});

it('lets the carousel floor supply the only pitch for freestanding furniture', () => {
	for (const id of ['item-assembly-table', 'item-shelving', 'item-workstation'] as const)
		expect(presentations[id].carouselView.elevation).toBe(0);
});

it('keeps the existing catalog within its reviewed geometry and draw-call budgets', () => {
	const original = report.filter(entry => entry.brandId !== 'wurm' && !generated.has(entry.spatialElementId) && !entry.pair.sequenceLow);
	expect(
		original.reduce((sum, entry) => sum + entry.representations.low.costs.triangleCount, 0)
	).toBeLessThan(500000);
	expect(
		original.reduce((sum, entry) => sum + entry.representations.low.costs.drawCalls, 0)
	).toBeLessThanOrEqual(45);
});

it('keeps the complete item and Wurm collection within the industrial category budget', () => {
	const industrial = report.filter(entry => productSegment(entry.brandId).id === 'industrial');
	expect(industrial).toHaveLength(16);
	const examples = industrial.filter(entry => generated.has(entry.spatialElementId));
	expect(examples).toHaveLength(2);
	for (const example of examples) expect(example.representations.low.costs.drawCalls).toBe(2);
	// Retain the previous budget and account separately for the new CAD scene.
	const original = industrial.filter(entry => !entry.pair.sequenceLow);
	expect(original).toHaveLength(15);
	expect(original.reduce((sum, entry) => sum + entry.representations.low.costs.triangleCount, 0)).toBeLessThan(150000);
	expect(original.reduce((sum, entry) => sum + entry.representations.low.costs.drawCalls, 0)).toBeLessThanOrEqual(24);
	const card = industrial.find(entry => entry.spatialElementId === 'item-workstation')!.representations.low.costs;
	expect(card.triangleCount).toBeLessThanOrEqual(30000);
	expect(card.drawCalls).toBeLessThanOrEqual(5);
	expect(card.transferBytes).toBeLessThan(240000);
});
