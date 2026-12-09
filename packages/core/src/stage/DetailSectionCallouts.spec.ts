import { expect, test, vi } from 'vitest';
import { Box3, Matrix4, Object3D, PerspectiveCamera, Vector3 } from 'three';
import { DetailSectionCallouts, detailCalloutEnvelope, detailCalloutLocalPoint } from './DetailSectionCallouts.js';
import type { DetailSectionFrame } from '../spatial-element/spatialSplitSection.js';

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

test('ordinary content hides a feature line together with its panel without changing the retained camera owner', () => {
	const style = { setProperty: vi.fn(), removeProperty: vi.fn(), opacity: '', cssText: '', color: '' };
	const node = () => ({ dataset: {}, style: { ...style }, append() {}, remove() {}, replaceChildren() {},
		setAttribute: vi.fn(), getAttribute: () => '500' });
	vi.stubGlobal('document', { createElementNS: node });
	vi.stubGlobal('window', { innerWidth: 1000, innerHeight: 800 });
	vi.stubGlobal('getComputedStyle', () => ({ borderLeftColor: '#00875a' }));
	try {
		const heading = { getBoundingClientRect: () => ({ top: 280, height: 40 }) };
		const panel = { querySelector: () => heading, getBoundingClientRect: () => ({ left: 650, right: 950, top: 200, bottom: 600 }) };
		const element = { dataset: {}, style, querySelector: () => panel };
		const frame = { anchors: [{ id: 'feature', scrollY: 0 }], scrollY: 0, readingHeight: 800,
			story: { ownerId: 'feature', opacity: 1 }, callouts: [{ id: 'feature', element, callout: { anchor: [0.5, 0.5, 0.5] } }]
		} as unknown as DetailSectionFrame;
		const callouts = new DetailSectionCallouts(), model = new Object3D(), camera = new PerspectiveCamera(45, 1.25, 0.1, 100);
		camera.position.z = 10;
		callouts.setReference(new Box3(new Vector3(-1, -1, -1), new Vector3(1, 1, 1)), new Matrix4());
		callouts.update(frame, model, camera, 1);
		expect(style.setProperty).toHaveBeenLastCalledWith('--spatial-callout-opacity', '1');
		frame.contentPresentation = { ownerId: undefined, opacity: 0 };
		callouts.update(frame, model, camera, 1);
		expect(style.setProperty).toHaveBeenLastCalledWith('--spatial-callout-opacity', '0');
		expect(frame.story!.ownerId).toBe('feature');
		callouts.dispose();
	} finally { vi.unstubAllGlobals(); }
});
