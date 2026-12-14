import * as THREE from 'three/webgpu';

// Called only for a ray miss inside a candidate's projected bounds. A point lies
// outside the projected convex hull iff all vertex directions fit in an open
// half-plane through it. Track the two edges of that wedge, stopping as soon as
// it closes. No hull meshes, sorting, per-vertex allocation or GPU readback.
export function insideHeroHull(root: THREE.Object3D, camera: THREE.Camera, point: THREE.Vector2) {
	const view = new THREE.Matrix4().multiplyMatrices(
		camera.projectionMatrix,
		camera.matrixWorldInverse
	);
	const clip = new THREE.Matrix4();
	const instance = new THREE.Matrix4();
	let lx = 0,
		ly = 0,
		rx = 0,
		ry = 0;
	let started = false,
		inside = false;
	root.traverseVisible((mesh) => {
		if (inside || !(mesh instanceof THREE.Mesh)) return;
		const position = mesh.geometry.getAttribute('position');
		if (!position) return;
		const count = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
		for (let n = 0; n < count; n++) {
			clip.multiplyMatrices(view, mesh.matrixWorld);
			if (mesh instanceof THREE.InstancedMesh) {
				mesh.getMatrixAt(n, instance);
				clip.multiply(instance);
			}
			const m = clip.elements;
			for (let i = 0; i < position.count; i++) {
				const a = position.getX(i),
					b = position.getY(i),
					c = position.getZ(i);
				const w = m[3] * a + m[7] * b + m[11] * c + m[15];
				if (w <= 0) continue;
				const x = m[0] * a + m[4] * b + m[8] * c + m[12] - point.x * w;
				const y = m[1] * a + m[5] * b + m[9] * c + m[13] - point.y * w;
				if (!started) {
					lx = rx = x;
					ly = ry = y;
					started = true;
				}
				const left = lx * y - ly * x,
					right = rx * y - ry * x;
				if (
					(left < 0 && right > 0) ||
					(left === 0 && lx * x + ly * y <= 0) ||
					(right === 0 && rx * x + ry * y <= 0)
				) {
					inside = true;
					return;
				}
				if (left < 0) {
					lx = x;
					ly = y;
				} else if (right > 0) {
					rx = x;
					ry = y;
				}
			}
		}
	});
	return inside;
}
