import { expect, test } from 'vitest';
import { backdropPlane, backdropView } from './backdropOrbit.js';

const camera = { target: [400, 300], distance: 1000, orbit: [5, 2.5] } as const;

test('one orbit preserves the pivot, scales at rest and produces depth-dependent parallax', () => {
	const rest = backdropView(camera, 0, 0);
	const orbit = backdropView(camera, 1, 0);
	let previous = -Infinity;
	for (const depth of [-0.4, -0.12, 0, 0.1, 0.25, 0.4]) {
		const project = backdropPlane(camera, 400, 300, 200, depth, 0, 0, 0);
		const base = project(rest);
		expect(base.matrix[0] / base.matrix[15]).toBeCloseTo(1);
		const moved = project(orbit);
		const shift = moved.matrix[12] / moved.matrix[15];
		if (!depth) expect(shift).toBeCloseTo(0);
		else expect(Math.sign(shift)).toBe(Math.sign(depth));
		expect(shift).toBeGreaterThan(previous);
		previous = shift;
		expect(moved.neutral).toEqual(base.eye);
		expect(project(rest)).toEqual(base);
	}
});

test('projecting a 3D point through a rotated panel equals direct world projection', () => {
	const angle = (-14 * Math.PI) / 180;
	const plane = backdropPlane(camera, 720, 180, 200, 0.25, -14, 0, 0);
	for (const [x, y] of [
		[1, 1],
		[-1, 0.6],
		[0, 0]
	]) {
		const view = backdropView(camera, x, y);
		const {
			eye: [a, b, c],
			matrix: m
		} = plane(view);
		// A point half a panel width in front of its centre.
		const u = (-100 * a) / (c - 0.5),
			v = (100 * b) / (c - 0.5);
		const w = m[3] * u + m[7] * v + m[15];
		const world = [240 + 75 * Math.sin(angle), 90, 250 + 75 * Math.cos(angle)];
		const dot = (axis: number[]) => axis.reduce((n, k, i) => n + k * world[i], 0);
		const scale = 1000 / (1000 - dot(view.normal));
		expect(720 + (m[0] * u + m[4] * v + m[12]) / w).toBeCloseTo(400 + scale * dot(view.right), 7);
		expect(180 + (m[1] * u + m[5] * v + m[13]) / w).toBeCloseTo(300 - scale * dot(view.up), 7);
	}
});
