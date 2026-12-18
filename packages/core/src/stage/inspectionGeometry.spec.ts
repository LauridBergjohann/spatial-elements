import { afterEach, expect, test, vi } from 'vitest';
import {
	BoxGeometry,
	Group,
	Matrix4,
	Mesh,
	MeshBasicMaterial,
	PerspectiveCamera
} from 'three/webgpu';
import { SpatialInspectionSession } from '../spatial-element/spatialInspection.js';
import { DetailInspection } from './DetailInspection.js';
import { loadInspectionSurfaces } from './inspectionGeometry.js';
vi.mock('./inspectionGeometry.js', () => ({ loadInspectionSurfaces: vi.fn() }));
afterEach(() => vi.resetAllMocks());
const session = () =>
	new SpatialInspectionSession({
		frameRevision: 'one',
		geometry: { url: '/surface.bin', sha256: 'a'.repeat(64) },
		items: [{ id: 'tool', targetIds: ['a', 'b'] }],
		targets: [
			{ id: 'a', surface: true },
			{ id: 'b', surface: true }
		]
	});
const setup = () => {
	const model = new Group(),
		product = new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial());
	model.add(product);
	return { model, product };
};
test('active-only exact geometry is idle-invisible, grouped on selection, occluded and disposed', async () => {
	const a = new BoxGeometry(0.1, 0.1, 0.1),
		b = new BoxGeometry(0.1, 0.1, 0.1);
	a.translate(0, 0, 0.5);
	b.translate(0.3, 0, 0.5);
	a.computeBoundingSphere();
	b.computeBoundingSphere();
	a.computeBoundingBox();
	b.computeBoundingBox();
	vi.mocked(loadInspectionSurfaces).mockResolvedValue(
		new Map([
			['a', a],
			['b', b]
		])
	);
	const dispose = vi.spyOn(a, 'dispose'),
		inspector = new DetailInspection(() => {}),
		s = session(),
		{ model, product } = setup();
	inspector.update(s, model, [product], 'one', new Matrix4());
	expect(s.state.ready).toBe(false);
	await vi.waitFor(() => expect(inspector.group.children.length).toBe(2));
	inspector.update(s, model, [product], 'one', new Matrix4());
	expect(s.state.ready).toBe(true);
	expect(inspector.group.children.every((m) => !m.visible)).toBe(true);
	const camera = new PerspectiveCamera(45, 1, 0.01, 100);
	camera.position.z = 3;
	camera.lookAt(0, 0, 0);
	expect(inspector.pick(50, 50, camera, 100, 100)?.targetId).toBe('a');
	s.selectItem('tool');
	inspector.update(s, model, [product], 'one', new Matrix4());
	inspector.animate(0, true);
	expect(inspector.group.children.every((m) => m.visible)).toBe(true);
	camera.position.z = -3;
	camera.lookAt(0, 0, 0);
	expect(inspector.pick(50, 50, camera, 100, 100)).toBeUndefined();
	inspector.clear();
	expect(dispose).toHaveBeenCalledOnce();
	expect(inspector.group.children).toHaveLength(0);
	expect(s.state.ready).toBe(false);
	expect(s.state.selectedItemId).toBe('tool');
});
test('late resource arrival after deactivation cannot reattach helpers', async () => {
	let resolve!: (g: Map<string, BoxGeometry>) => void;
	vi.mocked(loadInspectionSurfaces).mockReturnValue(new Promise((r) => (resolve = r)));
	const inspector = new DetailInspection(() => {}),
		{ model, product } = setup();
	inspector.update(session(), model, [product], 'one', new Matrix4());
	const signal = vi.mocked(loadInspectionSurfaces).mock.calls[0][2];
	inspector.clear();
	expect(signal.aborted).toBe(true);
	const geometry = new BoxGeometry(),
		dispose = vi.spyOn(geometry, 'dispose');
	resolve(new Map([['a', geometry]]));
	await vi.waitFor(() => expect(dispose).toHaveBeenCalledOnce());
	expect(inspector.group.children).toHaveLength(0);
});

test('only one verified build surface set is retained between steps and overview', async () => {
	const a = new BoxGeometry(), b = new BoxGeometry();
	a.computeBoundingSphere();
	b.computeBoundingSphere();
	vi.mocked(loadInspectionSurfaces).mockResolvedValue(new Map([['a', a], ['b', b]]));
	const dispose = vi.spyOn(a, 'dispose');
	const inspector = new DetailInspection(() => {});
	const s = session(), { model, product } = setup();
	const step = ['a'], roots = [product], rotation = new Matrix4();
	inspector.update(s, model, roots, 'one', rotation, step);
	await vi.waitFor(() => expect(inspector.group.children.length).toBe(2));
	for (let i = 0; i < 12; i++) {
		inspector.update(undefined, model, roots, 'one', rotation);
		expect(s.available).toBe(false);
		expect(inspector.group.visible).toBe(false);
		inspector.update(s, model, roots, 'one', rotation, step);
		expect(s.available).toBe(true);
	}
	expect(loadInspectionSurfaces).toHaveBeenCalledOnce();
	expect(dispose).not.toHaveBeenCalled();
	inspector.dispose();
	expect(dispose).toHaveBeenCalledOnce();
});
