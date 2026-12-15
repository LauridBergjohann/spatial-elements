import { expect, it } from 'vitest';
import { Euler, Vector3 } from 'three';
import { CardPointerMotion, cardProximity } from './cardProximity.js';
import { extendCardSupport, cardMotionFit, cardModelFit } from './cardModelFit.js';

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

it('eases in before reaching the card, stays continuous on its edge and spans the caption', () => {
	const area = { left: 220, top: 140, width: 400, height: 420 };
	const horizontal = (x: number) => Math.abs(cardProximity(x, 350, area).x);
	expect(horizontal(152)).toBe(0);
	expect(horizontal(186)).toBeCloseTo(0.5);
	expect(horizontal(210)).toBeGreaterThan(horizontal(186));
	expect(cardProximity(186, 350, area, false).weight).toBe(0);
	expect(cardProximity(420, 350, area).weight).toBe(1);
	for (const [width, reach] of [
		[120, 34],
		[400, 68],
		[800, 76]
	]) {
		const rect = { ...area, width };
		expect(cardProximity(220 - reach, 350, rect).weight).toBe(0);
		expect(cardProximity(220 - reach / 2, 350, rect).weight).toBeCloseTo(0.5);
	}
	expect(horizontal(219.99)).toBeCloseTo(horizontal(220));
	expect(cardProximity(420, 535, area).y).toBeGreaterThan(0.85);
	expect(horizontal(420)).toBe(0);
});

it('attenuates fast edge crossings without lagging slow movements or losing the stopped pose', () => {
	const motion = new CardPointerMotion();
	motion.move(0, 0, 0);
	motion.move(3, 4, 10);
	expect(motion.response(11)).toBe(1);
	motion.move(50, 4, 20);
	expect(motion.response(36)).toBeLessThan(0.1);
	expect(motion.response(80)).toBeGreaterThan(motion.response(36));
	expect(motion.response(130)).toBe(1);
	motion.reset();
	motion.move(700, 50, 150);
	expect(motion.response(151)).toBe(1);
});

it('limits enlargement by the measured silhouette even at combined pitch, roll and yaw', () => {
	const vertices = [new Vector3(3, 0, 0), new Vector3(0, 1, 2), new Vector3(-3, -1, 1)];
	const support = new Vector3();
	for (const v of vertices) extendCardSupport(support, v);
	for (const [w, h] of [
		[420, 296],
		[238, 260],
		[376, 122]
	]) {
		const scale = cardMotionFit(vertices, w, h, 1.18, support);
		expect(scale).toBeLessThanOrEqual(cardMotionFit(vertices, w, h, 1.18) * 1.19);
		for (const v of vertices)
			for (const x of [-10, 0, 10])
				for (const y of [-16, 0, 16])
					for (const z of [-6, 0, 6]) {
						const d = Math.PI / 180;
						const p = v
							.clone()
							.multiplyScalar(scale)
							.applyEuler(new Euler(x * d, y * d, z * d, 'ZXY'));
						expect(Math.abs(p.x / (1 - p.z / 1000))).toBeLessThan(w / 2);
						expect(Math.abs(p.y / (1 - p.z / 1000))).toBeLessThan(h / 2);
					}
	}
});
