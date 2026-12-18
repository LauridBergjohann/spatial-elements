import { expect, test, vi } from 'vitest';
import {
	BoxGeometry,
	Group,
	Matrix4,
	Mesh,
	MeshBasicMaterial,
	PerspectiveCamera
} from 'three/webgpu';
import {
	SpatialInspectionSession,
	type SpatialInspectionDefinition
} from '../spatial-element/spatialInspection.js';
import { DetailInspection, assemblyOverview } from './DetailInspection.js';
const definition: SpatialInspectionDefinition = {
	frameRevision: 'one',
	items: [{ id: 'pair', targetIds: ['b', 'a'] }],
	targets: ['b', 'a'].map((id) => ({ id, region: { center: [0, 0, 0.7], size: [0.3, 0.3, 0.1] } }))
};
test('a build selects only current placements, gives selection priority and clears on step change', () => {
	const inspector = new DetailInspection(() => {}),
		model = new Group();
	const camera = new PerspectiveCamera(40, 1, 0.1, 20);
	camera.position.z = 3;
	camera.updateMatrixWorld();
	const build = new SpatialInspectionSession(definition);
	const additions = ['b'];
	inspector.update(build, model, [model], 'one', new Matrix4(), additions);
	const hit = inspector.pick(50, 50, camera, 100, 100)!;
	expect(hit.targetId).toBe('b');
	inspector.hover(hit);
	expect(build.state.hoveredItemId).toBe('pair');
	inspector.animate(0, true);
	expect(inspector.snapshot(camera, 100, 100).targets.find((t) => t.id === 'b')).toMatchObject({
		tinted: false,
		outline: 3
	});
	expect(inspector.select({ ...hit, targetId: 'a' })).toBe(false);
	expect(inspector.select(hit)).toBe(true);
	inspector.animate(1, true);
	inspector.update(build, model, [model], 'one', new Matrix4(), additions);
	const targets = inspector.snapshot(camera, 100, 100).targets;
	expect(targets.find((t) => t.id === 'b')).toMatchObject({ tinted: true, outline: 3 });
	expect(targets.find((t) => t.id === 'a')).toMatchObject({ tinted: false, outline: 0 });
	inspector.update(build, model, [model], 'one', new Matrix4(), ['a']);
	expect(build.state.hoveredItemId).toBeUndefined();
	expect(build.state.selectedItemId).toBeUndefined();
	const inspection = new SpatialInspectionSession(definition);
	inspector.update(inspection, model, [model], 'one', new Matrix4());
	expect(build.available).toBe(false);
	expect(inspector.selectable).toBe(true);
	expect(inspector.snapshot(camera, 100, 100).targets.every((t) => !t.outline && !t.tinted)).toBe(
		true
	);
	inspector.dispose();
});

test('a prior placement of the selected part jumps to its own step without including future copies', () => {
	const steps = [['a'], ['b'], ['c']];
	const reveal = vi.fn(),
		goToStep = vi.fn(() => true);
	const build = new SpatialInspectionSession(
		{
			...definition,
			assemblySteps: steps,
			items: [{ id: 'pair', targetIds: ['a', 'b', 'c'] }],
			targets: ['a', 'b', 'c'].map((id, i) => ({
				id,
				region: { center: [i * 0.6, 0, 0], size: [0.3, 0.3, 0.1] }
			}))
		},
		() => {},
		{ reveal, goToStep }
	);
	const inspector = new DetailInspection(() => {}),
		model = new Group();
	const camera = new PerspectiveCamera(55, 1, 0.1, 20);
	camera.position.z = 3;
	const update = (index: number) =>
		inspector.update(build, model, [model], 'one', new Matrix4(), steps[index]);
	update(1);
	const prior = inspector.pick(50, 50, camera, 100, 100)!;
	expect(prior.targetId).toBe('a');
	expect(inspector.select({ session: build, targetId: 'c' })).toBe(false);
	build.selectItem('pair');
	inspector.hover(prior);
	inspector.animate(0, true);
	const parts = () =>
		inspector.snapshot(camera, 100, 100).targets.map((t) => [t.id, t.outline, t.tinted]);
	expect(parts()).toEqual([
		['a', 3, false],
		['b', 3, true],
		['c', 0, false]
	]);
	expect(goToStep).not.toHaveBeenCalled();
	expect(inspector.select(prior)).toBe(true);
	expect(goToStep).toHaveBeenCalledWith(1);
	update(0);
	inspector.animate(1, true);
	expect(parts()).toEqual([
		['a', 3, true],
		['b', 0, false],
		['c', 0, false]
	]);
	expect(build.state.selectedItemId).toBe('pair');
	expect(reveal).toHaveBeenCalledTimes(2);
	update(1);
	expect(build.state.selectedItemId).toBeUndefined();

	// Even a placement from the last real step is a jump from the overview.
	inspector.update(build, model, [model], 'one', new Matrix4(), assemblyOverview);
	const last = { session: build, targetId: 'c' };
	inspector.hover(last);
	inspector.animate(2, true);
	expect(parts().filter(([, width]) => width)).toEqual([['c', 3, false]]);
	expect(inspector.select(last)).toBe(true);
	expect(goToStep).toHaveBeenLastCalledWith(3);
	update(2);
	inspector.animate(3, true);
	expect(parts().filter(([, width]) => width)).toEqual([['c', 3, true]]);
	inspector.dispose();
});
test('selecting another surface of the same selected part deselects it without another list reveal', () => {
	const session = new SpatialInspectionSession(definition);
	const requestRender = vi.fn(),
		inspector = new DetailInspection(requestRender),
		model = new Group();
	inspector.update(session, model, [model], 'one', new Matrix4());
	expect(inspector.select({ session, targetId: 'a' })).toBe(true);
	expect(session.state.selectedItemId).toBe('pair');
	const revision = session.state.modelSelectionRevision;
	expect(inspector.select({ session, targetId: 'b' })).toBe(true);
	expect(session.state.selectedItemId).toBeUndefined();
	expect(session.state.modelSelectionRevision).toBe(revision);
	expect(inspector.select({ session, targetId: 'a' })).toBe(true);
	expect(session.state.selectedItemId).toBe('pair');
	expect(session.state.modelSelectionRevision).toBe(revision + 1);
	expect(requestRender).toHaveBeenCalledTimes(3);
	inspector.dispose();
});
test('nearest visible regions are deterministic, product-occluded from behind, and follow the common frame through LOD replacement', () => {
	const s = new SpatialInspectionSession(definition),
		inspector = new DetailInspection(() => {}),
		model = new Group();
	const product = new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial());
	model.add(product);
	const camera = new PerspectiveCamera(45, 1, 0.01, 100);
	camera.position.set(0, 0, 3);
	camera.lookAt(0, 0, 0);
	const update = () => inspector.update(s, model, [product], 'one', new Matrix4());
	update();
	expect(inspector.pick(50, 50, camera, 100, 100)?.targetId).toBe('a');
	inspector.select(inspector.pick(50, 50, camera, 100, 100)!);
	expect(s.state.selectedItemId).toBe('pair');
	camera.position.z = -3;
	camera.lookAt(0, 0, 0);
	expect(inspector.pick(50, 50, camera, 100, 100)).toBeUndefined();
	model.position.x = 2;
	camera.position.set(2, 0, 3);
	camera.lookAt(2, 0, 0);
	update();
	expect(inspector.pick(50, 50, camera, 100, 100)?.targetId).toBe('a');
	const next = product.clone();
	model.add(next);
	product.visible = false;
	inspector.update(s, model, [next], 'one', new Matrix4());
	expect(s.state.selectedItemId).toBe('pair');
	inspector.animate(0, true);
	expect(inspector.snapshot(camera, 100, 100).targets.map((t) => [t.opacity, t.outline])).toEqual([
		[0, 3],
		[0, 3]
	]);
	const old = inspector.pick(50, 50, camera, 100, 100)!;
	inspector.clear();
	expect(inspector.select(old)).toBe(false);
	expect(inspector.group.children).toHaveLength(0);
	expect(model.children).toHaveLength(2); // No markers can contaminate fit, sequence or asset instances.
	inspector.dispose();
	product.geometry.dispose();
	(product.material as MeshBasicMaterial).dispose();
});

test('frame mismatch disables picking and an obsolete owner cannot change the new inspection', () => {
	const first = new SpatialInspectionSession(definition);
	const second = new SpatialInspectionSession(definition);
	const inspector = new DetailInspection(() => {});
	const model = new Group();
	const camera = new PerspectiveCamera(45, 1, 0.01, 100);
	camera.position.z = 3;
	camera.lookAt(0, 0, 0);
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	try {
		inspector.update(first, model, [model], 'stale-revision', new Matrix4());
		expect(first.state).toMatchObject({ active: true, ready: false });
		expect(inspector.pick(50, 50, camera, 100, 100)).toBeUndefined();
		expect(warn).toHaveBeenCalledOnce();
		inspector.update(first, model, [model], 'one', new Matrix4());
		const oldHit = inspector.pick(50, 50, camera, 100, 100)!;
		inspector.update(second, model, [model], 'one', new Matrix4());
		first.dispose();
		expect(inspector.select(oldHit)).toBe(false);
		expect(second.state).toMatchObject({ active: true, ready: true, selectedItemId: undefined });
		expect(inspector.select(inspector.pick(50, 50, camera, 100, 100)!)).toBe(true);
		expect(second.state.selectedItemId).toBe('pair');
	} finally {
		inspector.dispose();
		warn.mockRestore();
	}
});
test('preview is independent of selection, with one outline per group', () => {
	const camera = new PerspectiveCamera(40, 1, 0.1, 20);
	const inspector = new DetailInspection(() => {}),
		model = new Group();
	const session = new SpatialInspectionSession({
		...definition,
		items: ['a', 'b'].map((id) => ({ id, targetIds: [id] }))
	});
	inspector.update(session, model, [model], 'one', new Matrix4());
	inspector.select({ session, targetId: 'a' });
	inspector.hover({ session, targetId: 'b' });
	const outlines = () => {
		inspector.animate(0, true);
		return Object.fromEntries(
			inspector.snapshot(camera, 100, 100).targets.map((t) => [t.id, [t.outline, t.tinted]])
		);
	};
	expect(outlines()).toEqual({ a: [3, true], b: [3, false] });
	inspector.hover({ session, targetId: 'a' });
	expect(outlines()).toEqual({ a: [3, true], b: [0, false] });
	inspector.select({ session, targetId: 'a' });
	expect(outlines()).toEqual({ a: [3, false], b: [0, false] });
	inspector.dispose();
});
