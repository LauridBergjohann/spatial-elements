import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import assets from '../../apps/website/src/lib/showcase/brick-assets.json';
import provenance from './bricks/provenance.json';
import previews from '../../apps/website/src/lib/showcase/brick-previews.json';
import posters from './bricks/poster-report.json';
import studio from './bricks/studio-report.json';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { FloatType } from 'three';

const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
const read = (file: string) => readFileSync(new URL(file, import.meta.url));

it('ships the reproducible local studio as finite, high-dynamic-range radiance', () => {
	const bytes = read('../../apps/website/static/assets/playground/brick-studio.hdr');
	expect(hash(bytes)).toBe(studio.sha256);
	const parsed = new HDRLoader()
		.setDataType(FloatType)
		.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
	expect([parsed.width, parsed.height]).toEqual([studio.width, studio.height]);
	const data = Array.from(parsed.data!);
	expect(data.every((value) => Number.isFinite(value) && value >= 0)).toBe(true);
	// Retain HDR highlights without the previous 12–16x radiance softboxes,
	// which dominated the small card/minimap surfaces.
	expect(
		data.reduce((max, value, index) => (index % 4 === 3 ? max : Math.max(max, value)), 0)
	).toBeLessThan(5);
	expect(data.some((value) => value > 3)).toBe(true);
});

it('uses the matching black hazard stripes on both crane tiles', () => {
	const file = provenance.replacements['3069bpb436.dat'];
	const tile = read('./bricks/library/parts/' + file).toString();
	expect(tile).toContain('BrickLink 3069pb0436');
	expect(tile.match(/^4 0 /gm)).toHaveLength(3);
});

it('provides a batched scene preview for every playground build', () => {
	expect(Object.keys(previews).sort()).toEqual(assets.map((model) => model.id).sort());
	for (const { url, revision } of Object.values(previews)) {
		expect(hash(read('../../apps/website/static' + url))).toBe(revision);
	}
});

it('pins attributable official part sources and ships their license texts', () => {
	expect(hash(read('./bricks/library/' + provenance.configuration.file))).toBe(
		provenance.configuration.sha256
	);
	const invalid = provenance.files
		.filter(
			(part) =>
				!part.source.startsWith('https://library.ldraw.org/library/official/') ||
				!/CC BY|CCAL|CC0/.test(part.license) ||
				hash(read('./bricks/library/' + part.file)) !== part.sha256
		)
		.map((part) => part.file);
	expect(invalid).toEqual([]);
	for (const name of ['CAreadme.txt', 'CAlicense.txt', 'CAlicense4.txt']) {
		expect(
			read('../../apps/website/static/assets/playground/' + name).equals(
				read('./bricks/library/' + name)
			)
		).toBe(true);
	}
	// The generator embeds the entire manifest. Check authors and licences as
	// well as URLs, scanning the large credits file just once.
	const credits = read('../../apps/website/static/assets/playground/credits.txt').toString().replaceAll('\r\n', '\n');
	expect(credits.includes(JSON.stringify(provenance, null, 2))).toBe(true);
});

for (const model of assets)
	it(`ships complete, local building sequences and a matching poster for ${model.id}`, () => {
		const source = read('./bricks/models/' + model.title + '.ldr');
		expect(hash(source)).toBe(model.sourceSha256);
		expect(source.toString()).toContain(`0 NumOfBricks ${model.bricks}`);
		for (const lod of ['low', 'high'] as const) {
			const resource = model.geometry[lod];
			const bytes = read('../../apps/website/static' + resource.url);
			expect(bytes.readUInt32LE(0)).toBe(0x46546c67);
			expect(bytes.readUInt32LE(8)).toBe(bytes.length);
			expect(hash(bytes)).toBe(resource.revision);
			expect(bytes.length).toBe(resource.costs.transferBytes);
			// Includes the local contact-occlusion UVs and embedded lookup texture.
			// Buildings and the articulated truck carry many more studs per part.
			const limit =
				model.id === 'brick-firestation'
					? { low: 6_000_000, high: 13_000_000 }
					: model.id === 'brick-volcano-truck'
						? { low: 5_800_000, high: 12_500_000 }
						: { low: 1_100_000, high: 2_100_000 };
			expect(bytes.length).toBeLessThan(limit[lod]);
			const gltf = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
			expect(gltf.buffers.every((buffer: { uri?: string }) => !buffer.uri)).toBe(true);
			// Contact occlusion is embedded in the GLB, without runtime asset requests.
			expect(gltf.images).toHaveLength(1);
			expect(gltf.images[0].mimeType).toBe('image/png');
			expect(gltf.images[0].bufferView).toBeTypeOf('number');
			expect(gltf.images[0].uri).toBeUndefined();
			for (const material of gltf.materials) {
				if (material.extensions?.KHR_materials_transmission) {
					expect(material.occlusionTexture).toBeUndefined();
				} else expect(material.occlusionTexture.index).toBeTypeOf('number');
			}
			for (const mesh of gltf.meshes)
				for (const primitive of mesh.primitives)
					expect(primitive.attributes.TEXCOORD_0).toBeTypeOf('number');
			// No second back-face transmission pass: clear moulded shells must
			// not repeatedly blur the image behind them in the detail LOD.
			expect(gltf.materials.every((material: any) => !material.doubleSided)).toBe(true);
			expect(
				gltf.meshes.every((mesh: any) =>
					mesh.primitives.every((primitive: any) => primitive.attributes.COLOR_0 === undefined)
				)
			).toBe(true);
			const rubber = gltf.materials.filter((material: { name: string }) =>
				material.name.endsWith('-rubber')
			);
			if (model.id !== 'brick-firestation') expect(rubber.length).toBeGreaterThan(0);
			expect(
				rubber.every((material: any) => material.pbrMetallicRoughness.roughnessFactor >= 0.7)
			).toBe(true);
			const transparent = gltf.materials.filter(
				(material: any) => material.extensions?.KHR_materials_transmission
			);
			expect(transparent.length).toBeGreaterThan(0);
			for (const material of transparent) {
				if (material.name.includes('Trans_Light_Blue')) {
					const [red, green, blue] = material.pbrMetallicRoughness.baseColorFactor;
					expect(blue).toBeGreaterThan(red * 1.8);
					expect(green).toBeGreaterThan(red * 1.7);
				}
				expect(material.alphaMode ?? 'OPAQUE').toBe('OPAQUE');
				expect(material.pbrMetallicRoughness.baseColorFactor[3]).toBe(1);
				// Clear tinted plastic has no opaque diffuse component.
				expect(material.extensions.KHR_materials_transmission.transmissionFactor).toBe(1);
				const pane = /Trans_(Light_Blue|Clear|Black)/.test(material.name);
				expect(material.extensions.KHR_materials_ior.ior).toBe(pane ? 1.16 : 1.49);
				expect(material.pbrMetallicRoughness.roughnessFactor).toBe(0);
				expect(material.extensions.KHR_materials_volume.thicknessFactor).toBeGreaterThan(0);
				expect(material.extensions.KHR_materials_volume.thicknessFactor).toBeLessThanOrEqual(0.001);
				// Finite world-space absorption would black out CSS-pixel-scaled catalog models.
				expect(material.extensions.KHR_materials_volume.attenuationDistance).toBeUndefined();
			}
			const steps = gltf.nodes
				.filter(
					(node: { extras?: { spatialSequenceStep?: number } }) => node.extras?.spatialSequenceStep
				)
				.map((node: { extras: { spatialSequenceStep: number } }) => node.extras.spatialSequenceStep)
				.sort((a: number, b: number) => a - b);
			expect(steps).toEqual(Array.from({ length: model.steps }, (_, i) => i + 1));
		}
		expect(model.geometry.low.costs.triangleCount).toBeLessThan(
			model.geometry.high.costs.triangleCount
		);
		const poster = posters.find((entry) => entry.id === model.id)!;
		expect(poster.environment).toBe(studio.sha256);
		expect(poster.low).toBe(model.geometry.low.revision);
		expect(poster.high).toBe(model.geometry.high.revision);
		expect(hash(read(`../../apps/website/static/assets/playground/${model.id}-poster.webp`))).toBe(
			poster.sha256
		);
		expect(poster.comparisons).toHaveLength(4);
		for (const view of poster.comparisons) {
			expect(view.from).toBe('high');
			expect(view.to).toBe('low');
			expect(view.silhouetteIoU).toBeGreaterThan(0.99);
		}
	});
