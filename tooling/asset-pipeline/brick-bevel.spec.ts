import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { BoxGeometry, Vector3 } from 'three';
import { expect, it } from 'vitest';

const blender =
	process.env.BLENDER_BIN ??
	path.resolve('.artifacts/blender-tool/blender-4.5.3-windows-x64/blender.exe');

// Blender emits two little-endian records per part, low followed by high.
function firstPart(file: string) {
	const bytes = readFileSync(file);
	let offset = 0;
	function floats(count: number) {
		const values = Array.from(new Float32Array(bytes.buffer, bytes.byteOffset + offset, count));
		offset += count * 4;
		return values;
	}
	function geometry() {
		const count = bytes.readUInt32LE(offset);
		offset += 4;
		return { positions: floats(3 * count), normals: floats(3 * count), occlusion: floats(count) };
	}
	return { low: geometry(), high: geometry() };
}

// Offline conversion integration test. Runtime/CI asset checks do not require Blender.
it.skipIf(!existsSync(blender))(
	'bevels actual edges in both LODs, preserves planar normals and closes the shell',
	() => {
		const directory = path.resolve('.artifacts/brick-bevel-test');
		mkdirSync(directory, { recursive: true });
		const geometry = new BoxGeometry(10, 10, 10).toNonIndexed();
		// Imported custom normals can disagree with the actual planar surface.
		// A bevel must not spread those values across the retained broad face.
		geometry.attributes.normal.setXYZ(0, 0.6, 0.8, 0);
		geometry.attributes.normal.setXYZ(1, 0.6, 0, 0.8);
		const input = path.join(directory, 'input.json'),
			output = path.join(directory, 'output.bin');
		writeFileSync(
			input,
			JSON.stringify([
				{
					positions: Array.from(geometry.attributes.position.array),
					normals: Array.from(geometry.attributes.normal.array),
					center: [0, 0, 0],
					scale: [0.996, 0.996, 0.996],
					bevel: 0.08
				}
			])
		);
		execFileSync(blender, [
			'--background',
			'--factory-startup',
			'--python-exit-code',
			'1',
			'--python',
			'tooling/asset-pipeline/bevel-bricks.py',
			'--',
			input,
			output
		]);
		const lods = firstPart(output);
		for (const lod of ['low', 'high'] as const) {
			expect(lods[lod].occlusion.every((value: number) => value === 1)).toBe(true);
			const { positions, normals } = lods[lod] as { positions: number[]; normals: number[] };
			expect(Math.min(...positions)).toBeCloseTo(-4.98, 5);
			expect(Math.max(...positions)).toBeCloseTo(4.98, 5);
			const edges = new Map<string, number>();
			let flat = 0,
				curved = 0;
			for (let i = 0; i < positions.length; i += 9) {
				const vertices = [0, 3, 6].map((offset) => new Vector3().fromArray(positions, i + offset));
				const cross = vertices[1]
					.clone()
					.sub(vertices[0])
					.cross(vertices[2].clone().sub(vertices[0]));
				const area = cross.length() / 2;
				expect(area).toBeGreaterThan(1e-8);
				const faceNormal = cross.normalize();
				if (area > 1) flat++;
				else curved++;
				for (let corner = 0; corner < 3; corner++) {
					const normal = new Vector3().fromArray(normals, i + corner * 3);
					expect(normal.length()).toBeCloseTo(1, 4);
					if (area > 1) expect(normal.dot(faceNormal)).toBeGreaterThan(0.9999);
					const key = [vertices[corner], vertices[(corner + 1) % 3]]
						.map((v) =>
							v
								.toArray()
								.map((value) => value.toFixed(5))
								.join(',')
						)
						.sort()
						.join('|');
					edges.set(key, (edges.get(key) ?? 0) + 1);
				}
			}
			expect(flat).toBe(12);
			expect(curved).toBeGreaterThan(0);
			expect([...edges.values()].every((count) => count === 2)).toBe(true);
		}
		expect(lods.low.positions.length).toBeLessThan(lods.high.positions.length);
		// A neighbouring cube darkens only the contact bevel, not its broad
		// face or the far outside edge. Transparent neighbours cast no contact AO.
		const [part] = JSON.parse(readFileSync(input, 'utf8'));
		const neighbour = {
			...part,
			center: [10, 0, 0],
			positions: part.positions.map((value: number, i: number) => value + (i % 3 === 0 ? 10 : 0))
		};
		for (const transparent of [false, true]) {
			writeFileSync(input, JSON.stringify([part, { ...neighbour, transparent }]));
			execFileSync(blender, [
				'--background',
				'--factory-startup',
				'--python-exit-code',
				'1',
				'--python',
				'tooling/asset-pipeline/bevel-bricks.py',
				'--',
				input,
				output
			]);
			const contact = firstPart(output);
			for (const lod of ['low', 'high'] as const) {
				const { positions, occlusion } = contact[lod];
				expect(occlusion.every((value: number) => value >= Math.fround(0.06) && value <= 1)).toBe(true);
				if (transparent) expect(occlusion.every((value: number) => value === 1)).toBe(true);
				else {
					expect(Math.min(...occlusion)).toBeLessThan(0.5);
					for (let i = 0; i < occlusion.length; i++)
						if (positions[i * 3] < 0) expect(occlusion[i]).toBe(1);
				}
			}
		}
		geometry.dispose();
	},
	60_000
);
