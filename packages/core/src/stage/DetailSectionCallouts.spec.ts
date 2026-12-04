import { expect, test } from 'vitest';
import { Box3, Matrix4, Object3D, Vector3 } from 'three';
import { detailCalloutActivation, detailCalloutLocalPoint, detailCalloutOpacity } from './DetailSectionCallouts.js';

test('a feature stays in model space through rotation, translation and scale', () => {
	const model = new Object3D();
	model.rotation.z = Math.PI / 2;
	model.position.set(3, 5, 0);
	model.updateMatrixWorld();
	const local = new Vector3(1, 0.5, 0);
	const original = local.clone().applyMatrix4(model.matrixWorld);
	const bounds = new Box3(new Vector3(2, 3, -1), new Vector3(4, 7, 1));
	const fractions = original.clone().sub(bounds.min).divide(bounds.getSize(new Vector3()));
	const captured = detailCalloutLocalPoint(fractions.toArray(), bounds, new Matrix4().copy(model.matrixWorld).invert());
	expect(captured.distanceTo(local)).toBeLessThan(1e-10);
	model.rotation.set(0.3, 1.2, -0.5);
	model.position.set(-2, 1, 4);
	model.scale.setScalar(2);
	model.updateMatrixWorld();
	expect(captured.applyMatrix4(model.matrixWorld).distanceTo(local.applyMatrix4(model.matrixWorld))).toBeLessThan(1e-10);
});

test('scroll fading peaks at the reading focus and tapers symmetrically to zero', () => {
	expect(detailCalloutOpacity(500, 500, 400)).toBe(1);
	expect(detailCalloutOpacity(100, 500, 400)).toBe(0);
	expect(detailCalloutOpacity(900, 500, 400)).toBe(0);
	expect(detailCalloutOpacity(950, 500, 400)).toBe(0);
	expect(detailCalloutOpacity(300, 500, 400)).toBe(0.5);
	expect(detailCalloutOpacity(700, 500, 400)).toBe(0.5);
	expect(detailCalloutOpacity(499, 500, 400)).toBeGreaterThan(0.999);
});

test('adjacent activation intervals fade through zero instead of overlapping', () => {
	for (let focus = 0; focus <= 800; focus += 10) {
		const opacities = [detailCalloutActivation(0, 400, focus), detailCalloutActivation(400, 800, focus)];
		expect(opacities.filter(opacity => opacity > 0).length).toBeLessThanOrEqual(1);
	}
	expect(detailCalloutActivation(0, 400, 200)).toBe(1);
	expect(detailCalloutActivation(0, 400, 400)).toBe(0);
	expect(detailCalloutActivation(400, 800, 400)).toBe(0);
});
