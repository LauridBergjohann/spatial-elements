import { expect, test } from 'vitest';
import { Box3, Group, MathUtils, Matrix4, PerspectiveCamera, Vector3 } from 'three/webgpu';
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
	orbit.turn(400, 400, 600, 400, undefined, false);
	expect(orbit.step(performance.now() + 16, false)).toBe(true);
	expect(orbit.pose.yaw).toBeGreaterThan(-MathUtils.degToRad(25));
	expect(orbit.pose.yaw).toBeLessThan(0);
	for (let i = 1; i < 50; i++) orbit.step(performance.now() + 17 * i, false);
	expect(orbit.step(performance.now() + 900, false)).toBe(false);
	expect(orbit.pose.yaw).toBe(-MathUtils.degToRad(25));
	expect(orbit.pose.pitch).toBe(MathUtils.degToRad(12));
	orbit.reset();
	orbit.turn(400, 400, 600, 400, { previewYaw: 10 }, true);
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
		expect(orbit.apply(camera, look, 1, weight)).toBeCloseTo(1 - 0.2 * weight);
		expect(new Vector3(1, 0, 0).applyQuaternion(camera.quaternion).y).toBeCloseTo(0);
		expect(new Vector3(0, 0, 1).applyQuaternion(camera.quaternion).y).toBeGreaterThan(0);
		if (!weight) {
			expect(look.length()).toBe(0);
			expect(camera.quaternion.equals(start)).toBe(true);
		}
	}
});

test('a narrow rotated view fits the products while deliberate zoom can still crop them', () => {
	const root = new Group();
	const bounds = new Box3(new Vector3(-0.54, -0.15, -0.24), new Vector3(0.54, 0.15, 0.24));
	const orbit = new SceneOrbit();
	orbit.turn(160, 0, 390, 844, undefined, false);
	const width = () => {
		const camera = new PerspectiveCamera(45, 0.5, 0.01, 100);
		const target = new Vector3();
		orbit.step(1, true);
		const radius = orbit.apply(camera, target, 3, 1);
		camera.position.set(0, 0, radius).applyQuaternion(camera.quaternion).add(target);
		camera.updateMatrixWorld();
		orbit.frame(camera, [{ root, bounds }], 1, 3, radius, 0);
		const box = bounds
			.clone()
			.applyMatrix4(
				new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
			);
		return Math.max(box.max.x, -box.min.x);
	};
	expect(width()).toBeCloseTo(0.95);
	orbit.zoom(0.72, 0, 0, 0, 0, undefined);
	expect(width()).toBeGreaterThan(1.1);
});
