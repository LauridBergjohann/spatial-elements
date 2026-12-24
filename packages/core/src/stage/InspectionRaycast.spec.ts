import { expect, test } from 'vitest';
import {
	BoxGeometry,
	DoubleSide,
	Matrix4,
	Mesh,
	MeshBasicMaterial,
	Raycaster,
	Vector3
} from 'three/webgpu';
import { InspectionRaycast } from './InspectionRaycast.js';
test('acceleration agrees with mesh picking without changing shared indices, groups or bounds', () => {
	const geometry = new BoxGeometry(1, 2, 3),
		original = geometry.index!.array.slice(),
		groups = structuredClone(geometry.groups);
	const mesh = new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide }));
	mesh.applyMatrix4(new Matrix4().makeRotationY(0.5));
	mesh.scale.set(0.4, 2, 1.3);
	mesh.position.set(1, 2, 3);
	mesh.updateMatrixWorld();
	const index = new InspectionRaycast();
	expect(index.ready(mesh)).toBe(false);
	index.prepare(mesh);
	expect(index.ready(mesh)).toBe(true);
	for (let x = -3; x <= 3; x += 0.5) {
		const ray = new Raycaster(new Vector3(x, 2, 10), new Vector3(0, 0, -1));
		const actual = index.distance(mesh, ray),
			expected = ray.intersectObject(mesh, false)[0]?.distance;
		if (expected === undefined) expect(actual).toBeUndefined();
		else expect(actual).toBeCloseTo(expected, 9);
	}
	expect(geometry.index!.array).toEqual(original);
	expect(geometry.groups).toEqual(groups);
	expect(geometry.boundingBox).toBeNull();
	index.clear();
	expect(index.ready(mesh)).toBe(false);
	expect(geometry.index!.array).toEqual(original);
});
