import { expect, test } from 'vitest';
import { Box3, Matrix4, Object3D, Vector3 } from 'three';
import { detailCalloutEnvelope, detailCalloutLocalPoint } from './DetailSectionCallouts.js';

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

const anchors = [0, 600, 1000, 1400, 1800].map((scrollY, i) => ({ id: String(i), scrollY }));
test('short sections stay clearly highlighted around their pose, with long reversible fades', () => {
	for (let y = 870; y <= 1130; y += 10) {
		const state = detailCalloutEnvelope(anchors, y, 1500)!;
		expect(state.id).toBe('2');
		expect(state.opacity).toBeGreaterThan(0.5);
		expect(state.opacity).toBe(detailCalloutEnvelope(anchors, 2000 - y, 1500)!.opacity);
	}
	expect(detailCalloutEnvelope(anchors, 1000, 1500)?.opacity).toBe(1);
	expect(detailCalloutEnvelope(anchors, 950, 1500)?.opacity).toBe(1);
	expect(detailCalloutEnvelope(anchors, 1050, 1500)?.opacity).toBe(1);
	// Both fades span 130 px, instead of the previous 80 px cap.
	expect(detailCalloutEnvelope(anchors, 865, 1500)?.opacity).toBeCloseTo(0.5);
	expect(detailCalloutEnvelope(anchors, 1135, 1500)?.opacity).toBeCloseTo(0.5);
});

test('ownership changes between poses at zero opacity without gaps or overlap', () => {
	for (const boundary of [800, 1200, 1600]) {
		expect(detailCalloutEnvelope(anchors, boundary, 1500)?.opacity).toBe(0);
		const before = detailCalloutEnvelope(anchors, boundary - 1, 1500)!;
		const after = detailCalloutEnvelope(anchors, boundary + 1, 1500)!;
		expect(before.id).not.toBe(after.id);
		expect(before.opacity).toBeGreaterThan(0);
		expect(after.opacity).toBeCloseTo(before.opacity);
	}
	expect(detailCalloutEnvelope(anchors, 3000, 1500)?.opacity).toBe(0);
});

test('the first callout respects the hero hold and collapsed anchors remain finite', () => {
	const intro = [{ id: 'hero', scrollY: 0 }, { id: 'feature', scrollY: 2000, transitionStart: 1000 }];
	expect(detailCalloutEnvelope(intro, 1400, 1000)?.id).toBe('hero');
	expect(detailCalloutEnvelope(intro, 1500, 1000)).toEqual({ id: 'feature', opacity: 0 });
	expect(detailCalloutEnvelope(intro, 2000, 1000)).toEqual({ id: 'feature', opacity: 1 });
	expect(detailCalloutEnvelope([{ id: 'hero', scrollY: 0 }, { id: 'feature', scrollY: 0 }], 0, 1000)).toEqual({ id: 'feature', opacity: 1 });
	expect(detailCalloutEnvelope([], 0, 1000)).toBeUndefined();
});
