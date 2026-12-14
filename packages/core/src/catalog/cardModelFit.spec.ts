import { expect, it } from 'vitest';
import { Euler, Vector3 } from 'three';
import { cardMotionFit, cardModelFit } from './cardModelFit.js';

it('fits wide and tall geometry to the available rectangle including perspective', () => {
	for (const size of [
		[6, 1, 1],
		[1, 6, 1],
		[3, 3, 4]
	]) {
		const corners = [-1, 1].flatMap((x) =>
			[-1, 1].flatMap((y) =>
				[-1, 1].map((z) => ({ x: (x * size[0]) / 2, y: (y * size[1]) / 2, z: (z * size[2]) / 2 }))
			)
		);
		const scale = cardModelFit(corners, 320, 228);
		const extents = corners.map((p) => ({
			x: Math.abs((p.x * scale) / (1 - (p.z * scale) / 1000)),
			y: Math.abs((p.y * scale) / (1 - (p.z * scale) / 1000))
		}));
		const width = Math.max(...extents.map((p) => p.x)) * 2;
		const height = Math.max(...extents.map((p) => p.y)) * 2;
		expect(width).toBeLessThanOrEqual(320 * 0.87 + 0.001);
		expect(height).toBeLessThanOrEqual(228 * 0.87 + 0.001);
		expect(Math.max(width / 320, height / 228)).toBeCloseTo(0.87);
	}
});

it('protects the label at combined sensor and pointer limits', () => {
	const corners = [-1, 1].flatMap((x) =>
		[-1, 1].flatMap((y) => [-1, 1].map((z) => new Vector3(x * 4, y, z * 2)))
	);
	const scale = cardMotionFit(corners, 400, 120, 1.4);
	for (const corner of corners)
		for (const sign of [-1, 1]) {
			const p = corner
				.clone()
				.multiplyScalar(scale)
				.applyEuler(
					new Euler((13 * Math.PI) / 180, (sign * 22 * Math.PI) / 180, (6 * Math.PI) / 180, 'ZXY')
				);
			expect(Math.abs(p.y / (1 - p.z / 1000))).toBeLessThan(60);
			expect(Math.abs(p.x / (1 - p.z / 1000))).toBeLessThan(200);
		}
});
