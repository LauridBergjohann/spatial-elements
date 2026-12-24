import { expect, it } from 'vitest';
import * as THREE from 'three/webgpu';
import { batchHeroAssembly } from './batchHeroAssembly.js';

it('batches only static steps in the same frame and keeps all triangles and the detail asset intact', () => {
	const source = new THREE.Group();
	const material = new THREE.MeshStandardMaterial();
	const box = new THREE.BoxGeometry();
	box.clearGroups();
	box.computeBoundingBox();
	for (let i = 0; i < 4; i++) {
		const part = new THREE.Mesh(box, material);
		part.userData.spatialSequenceStep = i + 1;
		source.add(part);
	}
	source.children[2].position.y = 1;
	source.children[3].visible = false;
	const hero = source.clone();
	const owned = batchHeroAssembly(hero);
	expect(owned).toHaveLength(1);
	expect(owned[0].index!.count).toBe(2 * box.index!.count);
	expect(owned[0].boundingBox?.equals(box.boundingBox!)).toBe(true);
	expect(owned[0].boundingSphere?.radius).toBeCloseTo(Math.sqrt(3) / 2);
	expect(hero.children).toHaveLength(3);
	expect(source.children).toHaveLength(4);
	expect((source.children[0] as THREE.Mesh).geometry).toBe(box);
	owned.forEach((geometry) => geometry.dispose());
});
