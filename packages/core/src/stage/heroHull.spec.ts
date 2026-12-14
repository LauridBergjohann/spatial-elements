import { expect, it } from 'vitest';
import * as THREE from 'three/webgpu';
import { insideHeroHull } from './heroHull.js';

it('covers empty space between uprights without picking empty bounding-box corners', () => {
	const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, 0.1, 10);
	camera.position.z = 5;
	camera.updateMatrixWorld();
	const root = new THREE.Group();
	const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2, 0.1));
	post.position.x = -1;
	const other = post.clone();
	other.position.x = 1;
	root.add(post, other);
	root.rotation.z = Math.PI / 4;
	root.updateMatrixWorld();
	expect(insideHeroHull(root, camera, new THREE.Vector2(0, 0))).toBe(true);
	expect(insideHeroHull(root, camera, new THREE.Vector2(0.55, 0.55))).toBe(false);
	other.visible = false;
	expect(insideHeroHull(root, camera, new THREE.Vector2(0, 0))).toBe(false);
});
