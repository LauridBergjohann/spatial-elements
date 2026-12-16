import { expect, test } from 'vitest';
import { MathUtils, PerspectiveCamera, Vector3 } from 'three/webgpu';
import { SceneOrbit } from './SceneOrbit.js';
import { dragIntent } from './spatialDrag.js';

test('a tap and a vertical or ambiguous touch leave the gesture to the page', () => {
	expect(dragIntent(3, 3, false)).toBe('pending');
	expect(dragIntent(0, 6, false)).toBe('drag');
	expect(dragIntent(9, 0, true)).toBe('pending');
	expect(dragIntent(12, 12, true)).toBe('scroll');
	expect(dragIntent(-4, 27, true)).toBe('scroll');
	expect(dragIntent(-20, 7, true)).toBe('drag');
});

test('scene, card and custom limits damp toward separate endpoints', () => {
	const orbit = new SceneOrbit();
	orbit.turn(400, 400, 600, 400, { yaw: 25, pitch: 12 }, false);
	expect(orbit.step(performance.now() + 16, false)).toBe(true);
	expect(orbit.pose.yaw).toBeGreaterThan(-MathUtils.degToRad(25));
	expect(orbit.pose.yaw).toBeLessThan(0);
	for (let i = 1; i < 50; i++) orbit.step(performance.now() + 17 * i, false);
	expect(orbit.step(performance.now() + 900, false)).toBe(false);
	expect(orbit.pose.yaw).toBe(-MathUtils.degToRad(25));
	expect(orbit.pose.pitch).toBe(MathUtils.degToRad(12));
	orbit.reset();
	orbit.turn(400, 400, 600, 400, { previewYaw: 10, previewPitch: 7 }, true);
	orbit.step(0, true);
	expect(orbit.pose.yaw).toBe(-MathUtils.degToRad(10));
	expect(orbit.pose.pitch).toBe(MathUtils.degToRad(7));
});

test('cursor zoom is bounded, can pan only inside the crop and unwinds to the exact authored shot', () => {
	const orbit = new SceneOrbit();
	orbit.zoom(1, 0, 0, 0.2, 0.1, undefined);
	orbit.step(0, true);
	expect(orbit.pose.x).toBe(0);
	orbit.wheel(-5000, 0.5, 0.1, undefined);
	orbit.step(0, true);
	expect(orbit.pose.distance).toBeCloseTo(1 / 1.4);
	expect(orbit.pose.x).toBe(0.1);
	expect(orbit.pose.y).toBeCloseTo(0.1 * (1 - 1 / 1.4));
	orbit.zoom(1, 0, 0, 1, 1, undefined);
	orbit.step(0, true);
	expect(orbit.pose.x).toBe(-0.1);
	orbit.wheel(5000, -0.5, 0, undefined);
	orbit.step(0, true);
	expect(orbit.pose.distance).toBe(1);
	expect(Math.abs(orbit.pose.x) + Math.abs(orbit.pose.y)).toBe(0);
});

test('the same lens follows drag, partial collapse and landing with no residual pan or roll', () => {
	const orbit = new SceneOrbit();
	orbit.turn(270, -180, 680, 360, undefined, false);
	orbit.zoom(0.8, 0.2, 0.2, 0, 0, undefined);
	orbit.step(0, true);
	const camera = new PerspectiveCamera(35, 2);
	camera.position.set(0, 0.12, 1);
	camera.lookAt(0, 0, 0);
	const start = camera.quaternion.clone();
	for (const weight of [1, 0.5, 0]) {
		camera.quaternion.copy(start);
		const look = new Vector3();
		orbit.apply(camera, look, 1, weight);
		expect(camera.position.distanceTo(look)).toBeCloseTo(1 - 0.2 * weight);
		expect(look.length()).toBe(0);
		expect(camera.zoom).toBe(1);
		expect(new Vector3(1, 0, 0).applyQuaternion(camera.quaternion).y).toBeCloseTo(0);
		expect(new Vector3(0, 0, 1).applyQuaternion(camera.quaternion).y).toBeGreaterThan(0);
		if (!weight) {
			expect(camera.view?.enabled).toBe(false);
			expect(camera.quaternion.equals(start)).toBe(true);
		}
	}
});

test.each([true, false])(
	'horizontal motion keeps height, radius and pivot for multiple turns (preview %s)',
	(preview) => {
		const orbit = new SceneOrbit();
		const camera = new PerspectiveCamera(45, preview ? 4 / 3 : 0.5);
		const pivot = new Vector3(1, 0.25, -5);
		const start = new Vector3(1.2, 1.15, -3);
		const radius = start.distanceTo(pivot);
		if (!preview) orbit.zoom(0.8, 0.3, -0.3, 0, 0, undefined);
		const reset = () => {
			camera.position.copy(start);
			camera.lookAt(pivot);
		};
		reset();
		orbit.step(0, true);
		orbit.apply(camera, pivot, radius, 1, 0, 0, 0.08);
		const height = camera.position.y;
		const screen = pivot.clone().project(camera);
		for (let i = 0; i < 32; i++) {
			orbit.turn(80, 0, 640, 480, undefined, preview);
			orbit.step(0, true);
			reset();
			orbit.apply(camera, pivot, radius, 1, 0.045, 0, 0.08);
			expect(camera.position.y).toBeCloseTo(height, 10);
			expect(camera.position.distanceTo(pivot)).toBeCloseTo(radius * (preview ? 1 : 0.8), 10);
			expect(pivot.clone().project(camera).distanceTo(screen)).toBeCloseTo(0, 10);
			expect(camera.zoom).toBe(1);
		}
		expect(orbit.pose.yaw).toBeCloseTo(-4 * Math.PI);
		// A transition after two whole turns must not rewind the turns.
		reset();
		orbit.apply(camera, pivot, radius, 0.75, 0, 0, 0.08);
		expect(
			camera.position
				.clone()
				.sub(pivot)
				.normalize()
				.distanceTo(start.clone().sub(pivot).normalize())
		).toBeCloseTo(0, 10);
	}
);

test('lifting the camera orbits about the target and reverses immediately at the upper limit', () => {
	const orbit = new SceneOrbit();
	const camera = new PerspectiveCamera(40, 1);
	const pivot = new Vector3();
	function apply() {
		camera.position.set(0, 1, 3);
		camera.lookAt(pivot);
		orbit.step(0, true);
		orbit.apply(camera, pivot, Math.sqrt(10), 1);
		expect(pivot.clone().project(camera).y).toBeCloseTo(0, 10);
		expect(camera.position.length()).toBeCloseTo(Math.sqrt(10), 10);
		return camera.position.y;
	}
	apply();
	orbit.turn(0, 1500, 480, 480, undefined, false);
	const top = apply();
	expect(top).toBeGreaterThan(3);
	orbit.turn(0, -10, 480, 480, undefined, false);
	expect(apply()).toBeLessThan(top);
});
