import { expect, test } from 'vitest';
import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { DetailHeroParallax, sampleDetailHeroParallax } from './DetailHeroParallax.js';
import type { DetailSectionFrame } from '../spatial-element/spatialSplitSection.js';

const frame: DetailSectionFrame = { activeId: 'overview', scrollY: 0, nativeScrollY: 0, readingHeight: 900, scrollIntent: 0,
	anchors: [{ id: 'overview', scrollY: 0 }, { id: 'first', scrollY: 1800, transitionStart: 1000 }, { id: 'second', scrollY: 2800 }] };
const at = (y: number) => sampleDetailHeroParallax(y, 1000, frame);

test('ordinary and split heroes share bounded motion, which reaches zero at the first pose', () => {
	expect(at(0).rise).toBe(0);
	expect(at(1).rise).toBeGreaterThan(0);
	for (const y of [100, 400, 900]) expect(at(y)).toEqual(sampleDetailHeroParallax(y, 1000));
	expect(at(240).rise).toBeGreaterThan(80);
	expect(at(240).rise).toBeGreaterThan(98);
	expect(at(1000).rise).toBeLessThan(220);
	expect(at(1000).pitch).toBeLessThan(MathUtils.degToRad(9));
	expect(at(1800)).toEqual({ rise: 0, pitch: 0, weight: 0 });
	expect(at(5000)).toEqual(at(1800));
	// The gentle nonzero tangent remains subpixel-continuous at the handoff.
	expect(Math.abs(at(1000.01).rise - at(999.99).rise)).toBeLessThan(0.002);
	expect(at(1799.99).rise).toBeLessThan(0.002);
});

test('the 3XL model pane never inherits hero rise or camera pitch', () => {
	for (const scrollY of [0, 200, 999, 1200, 1800, 2800]) {
		expect(sampleDetailHeroParallax(scrollY, 1000, { ...frame, fixedStage: true }))
			.toEqual({ rise: 0, pitch: 0, weight: 0 });
	}
});

test('camera contribution is reversible, preserves focus/distance, and never accumulates on idle frames', () => {
	const motion = new DetailHeroParallax(), camera = new PerspectiveCamera();
	const target = new Vector3(3, 2, -1);
	camera.position.set(6, 8, 12); camera.lookAt(target);
	const original = camera.position.clone(), distance = original.distanceTo(target);
	for (let i = 0; i < 100; i++) {
		motion.remove(camera, target); motion.apply(camera, target, at(600));
		expect(camera.position.distanceTo(target)).toBeCloseTo(distance, 10);
	}
	expect(camera.position.distanceTo(original)).toBeGreaterThan(0.1);
	motion.remove(camera, target); motion.apply(camera, target, at(0));
	expect(camera.position.distanceTo(original)).toBeLessThan(1e-10);
});

test('manual input adopts the visible pose without doubling the camera offset', () => {
	const motion = new DetailHeroParallax(), camera = new PerspectiveCamera(), target = new Vector3();
	camera.position.set(0, 0, 10); camera.lookAt(target);
	motion.apply(camera, target, at(400));
	camera.position.applyAxisAngle(new Vector3(0, 1, 0), 0.4); camera.lookAt(target);
	const manual = camera.position.clone(); motion.adopt();
	motion.remove(camera, target); motion.apply(camera, target, at(400));
	expect(camera.position.distanceTo(manual)).toBeLessThan(1e-10);
	motion.remove(camera, target); motion.apply(camera, target, at(700));
	expect(camera.position.distanceTo(manual)).toBeLessThan(0.4);
	motion.remove(camera, target); motion.apply(camera, target, at(400));
	expect(camera.position.distanceTo(manual)).toBeLessThan(1e-10);
});

test('anchor travel blends directly and clears the manual contribution on return to overview', () => {
	const navigation = { token: 1, fromY: 2600, toY: 0 };
	for (const y of [2600, 2200, 1600, 600, 0]) {
		const sample = sampleDetailHeroParallax(y, 1000, { ...frame, navigation });
		expect(sample.pitch).toBe(0); expect(sample.rise).toBe(0);
	}
	const motion = new DetailHeroParallax(), camera = new PerspectiveCamera(), target = new Vector3();
	camera.position.z = 10; motion.apply(camera, target, at(400)); motion.adopt();
	motion.apply(camera, target, sampleDetailHeroParallax(0, 1000, { ...frame, navigation: { token: 2, fromY: 400, toY: 0 } }));
	const end = camera.position.clone();
	motion.remove(camera, target); motion.apply(camera, target, at(0));
	expect(camera.position.distanceTo(end)).toBeLessThan(1e-10);
});
