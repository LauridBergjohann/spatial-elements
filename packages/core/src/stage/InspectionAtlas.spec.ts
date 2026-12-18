import { expect, test } from 'vitest';
import { BoxGeometry, Mesh, PerspectiveCamera, Vector4 } from 'three/webgpu';
import { InspectionAtlas } from './InspectionAtlas.js';

function setup() {
	const camera = new PerspectiveCamera(40, 1, 0.1, 20);
	camera.position.z = 3;
	camera.updateMatrixWorld();
	const geometry = new BoxGeometry(0.6, 0.5, 0.3);
	const near = new Mesh(geometry),
		far = new Mesh(geometry);
	near.userData.inspectionSelected = far.userData.inspectionSelected = true;
	far.position.z = -0.2;
	return { camera, near, far, atlas: new InspectionAtlas(3) };
}
test('coincident placements retain disjoint mask pixels even when preview changes the crop', () => {
	const { camera, near, far, atlas } = setup();
	const active = new Set([near, far]);
	expect(atlas.layout(active, camera, 900, 900, 4)).toBe(2);
	const initial = atlas.bounds.map((r) => r.clone());
	const preview = new Mesh(near.geometry);
	preview.position.x = -0.8;
	preview.userData.inspectionSelected = false;
	active.add(preview);
	for (const width of [900, 1800, 900]) {
		atlas.layout(active, camera, width, width, width === 900 ? 4 : 8);
		expect(atlas.scale).toBe(1);
		const tiles = atlas.bounds.map((r, i) => {
			const { x, y, z } = atlas.offsets[i];
			expect(z).toBe(i === 2 ? 0 : 1);
			expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true);
			if (i < 2 && width === 900) expect(r).toEqual(initial[i]);
			return r.clone().add(new Vector4(x, y, x, y));
		});
		for (const [i, t] of tiles.entries()) {
			for (const a of tiles.slice(i + 1))
				expect(t.z <= a.x || t.w <= a.y || t.x >= a.z || t.y >= a.w).toBe(true);
		}
	}
});
test('offscreen previews leave no stale tile and near-plane intersections stay bounded', () => {
	const { camera, near, far, atlas } = setup();
	const active = new Set([near, far]);
	atlas.layout(active, camera, 1200, 900, 5);
	far.position.x = 100;
	near.position.z = 3;
	expect(atlas.layout(active, camera, 6000, 4800, 10)).toBe(1);
	expect(far.userData.inspectionSlot).toBe(-1);
	expect(atlas.area.toArray()).toEqual([0, 0, 6000, 4800]);
	expect(Math.max(atlas.width, atlas.height)).toBeLessThanOrEqual(4096);
});
