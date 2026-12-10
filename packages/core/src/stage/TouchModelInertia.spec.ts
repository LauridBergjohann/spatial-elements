import { expect, test } from 'vitest';
import { Vector3 } from 'three';
import { TouchModelInertia } from './TouchModelInertia.js';

test('rotation and translation continue after release and stop without a permanent render loop', () => {
	const inertia = new TouchModelInertia(); inertia.begin(0);
	inertia.sample(0.1, 0.03, new Vector3(0.1, -0.02, 0), 5, 16);
	expect(inertia.release(25)).toBe(true);
	expect(inertia.advance(0.016)).toBe(true);
	expect(inertia.rotation.x).toBeGreaterThan(0); expect(inertia.pan.x).toBeGreaterThan(0);
	const first = inertia.rotation.length();
	inertia.advance(0.016); expect(inertia.rotation.length()).toBeLessThan(first);
	for (let i = 0; i < 200; i++) inertia.advance(0.016);
	expect(inertia.active).toBe(false);
});
test('paused release, cancellation and finger changes never reuse a stale throw', () => {
	const inertia = new TouchModelInertia(); inertia.begin(0);
	inertia.sample(0.1, 0, new Vector3(), 5, 16);
	expect(inertia.release(150)).toBe(false);
	inertia.begin(200); inertia.sample(0.2, 0, new Vector3(), 5, 216);
	inertia.begin(230); expect(inertia.release(240)).toBe(false);
	inertia.begin(250); inertia.sample(0.1, 0, new Vector3(), 5, 266); inertia.release(270); inertia.stop();
	expect(inertia.advance(0.016)).toBe(false);
});
test('decay covers the same distance at 60 and 120 Hz', () => {
	const travel = (dt: number) => {
		const inertia = new TouchModelInertia(); inertia.begin(0);
		inertia.sample(0.1, 0, new Vector3(), 5, 16); inertia.release(20);
		let total = 0; for (let t = 0; t < 0.5 - 1e-8; t += dt) { inertia.advance(dt); total += inertia.rotation.x; }
		return total;
	};
	expect(travel(1 / 60)).toBeCloseTo(travel(1 / 120), 8);
});
