import { describe, expect, it } from 'vitest';
import { Group, Matrix4, Mesh, PerspectiveCamera, PlaneGeometry, Vector3 } from 'three/webgpu';
import type { SpatialSurfaceBinding, SpatialSurfaceOptions } from '../spatial-element/spatialHero.js';
import { surfacePlane, SurfaceProjector } from './SurfaceProjector.js';

function binding(options: Partial<SpatialSurfaceOptions> = {}): SpatialSurfaceBinding {
	return {
		element: { style: { setProperty(name: string, value: string) { Object.assign(this, { [name]: value }); } }, hidden: true, inert: true } as HTMLElement,
		options: { id: 'notice', resolution: [400, 200], ...options }
	};
}
const view = new Matrix4();
const camera = new PerspectiveCamera(38, 2, 0.1, 100);
camera.position.set(1, 0.3, 5);
camera.lookAt(0, 0, 0);
camera.updateMatrixWorld();
view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);

describe('surface projection', () => {
	it('projects all corners of a nested, scaled and rotated mesh into CSS pixels', () => {
		const root = new Group();
		const panel = new Mesh(new PlaneGeometry(2, 1));
		panel.name = 'lcd';
		root.rotation.set(0.1, 0.2, 0.3);
		root.scale.set(1.2, 0.7, 1);
		panel.position.y = 0.3;
		root.add(panel);
		const entry = binding({ target: 'lcd', interactive: true });
		const projector = new SurfaceProjector();
		for (const width of [800, 1400]) {
			root.position.x += 0.2;
			projector.project(entry, root, view, width, width / 2);
			expect(entry.element.hidden).toBe(false);
			expect(entry.element.inert).toBe(false);
			const css = new Matrix4().fromArray(entry.element.style.transform.slice(9, -1).split(',').map(Number));
			const left = new Vector3().applyMatrix4(css);
			const right = new Vector3(400, 0, 0).applyMatrix4(css);
			const stroke = parseFloat(Reflect.get(entry.element.style, '--surface-stroke'));
			expect(stroke * left.distanceTo(right) / 400).toBeCloseTo(3);
			for (const x of [0, 400]) for (const y of [0, 200]) {
				const actual = new Vector3(x, y, 0).applyMatrix4(css);
				const ndc = panel.localToWorld(new Vector3(x / 200 - 1, 0.5 - y / 200, 0)).project(camera);
				expect(actual.x).toBeCloseTo((1 + ndc.x) * width / 2, 7);
				expect(actual.y).toBeCloseTo((1 - ndc.y) * width / 4, 7);
			}
		}
		root.remove(panel);
		projector.project(entry, root, view, 800, 400);
		expect(entry.element.inert).toBe(true);
		expect(entry.worldMatrix).toBeUndefined();
	});
	it('binds two independent regions to the horizontal profile and releases both', () => {
		const mesh = new Mesh(new PlaneGeometry(2, 1, 2));
		mesh.material.name = 'screen';
		const positions = mesh.geometry.getAttribute('position');
		for (let i = 0; i < positions.count; i++) positions.setZ(i, positions.getX(i) ** 2 * 0.1);
		const projector = new SurfaceProjector();
		const entries = new Map<string, SpatialSurfaceBinding>();
		for (const u of [0, 0.5]) {
			const entry = binding({ id: String(u), target: { material: 'screen' }, region: [u, 0.1, 0.5, 0.8] });
			projector.project(entry, mesh, view, 900, 450);
			expect(entry.element.hidden).toBe(false);
			expect(entry.element.inert).toBe(true);
			const matrix = new Matrix4().fromArray(entry.worldMatrix!);
			expect(new Vector3(0, 0, 0).applyMatrix4(matrix).z).toBeCloseTo(u ? 0 : 0.1);
			expect(new Vector3(400, 200, 0).applyMatrix4(matrix).z).toBeCloseTo(u ? 0.1 : 0);
			entries.set(entry.options.id, entry);
		}
		projector.reset(entries);
		for (const entry of entries.values()) expect(entry.element.hidden).toBe(true);
	});
	it('restores opted-in poster links to their authored CSS when the scene unbinds', () => {
		const entry = binding({ interactive: true, poster: true, size: [2, 1] });
		entry.element.style.removeProperty = (name) => {
			Reflect.deleteProperty(entry.element.style, name);
			return '';
		};
		const projector = new SurfaceProjector();
		projector.project(entry, new Group(), view, 800, 400);
		expect(entry.worldMatrix).toBeDefined();
		projector.reset(new Map([[entry.options.id, entry]]));
		expect(entry.worldMatrix).toBeUndefined();
		expect(entry.element.style.transform).toBe('');
		expect(entry.element.hidden).toBe(false);
		expect(entry.element.inert).toBe(false);
		entry.options.opacity = 0;
		projector.reset(new Map([[entry.options.id, entry]]));
		expect(entry.element.hidden).toBe(true);
		expect(entry.element.inert).toBe(true);
	});
	it('uses local offsets and the centre of a free surface', () => {
		const entry = binding({ size: [1, 1], position: [1, 2, 3], rotation: [0, 1, 0] });
		const centre = new Vector3(200, 100, 0).applyMatrix4(surfacePlane(entry.options)!);
		expect(centre.distanceTo(new Vector3(1, 2, 3))).toBeLessThan(1e-8);
	});
	it.each<Partial<SpatialSurfaceOptions>>([
		{ visible: false }, { opacity: 0 }, { minWidth: 800 }, { position: [0, 0, 7] },
		{ position: [10, 0, 0] }, { rotation: [0, Math.PI, 0] }, { target: 'missing' }, { size: [0, 1] }
	])('keeps hidden controls inert for %o', options => {
		const entry = binding({ interactive: true, size: [2, 1], ...options });
		new SurfaceProjector().project(entry, new Group(), view, 800, 400);
		expect(entry.element.inert).toBe(true);
		expect(entry.element.hidden).toBe(true);
	});
});
