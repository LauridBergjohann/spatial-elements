import { it, expect } from 'vitest';
import * as THREE from 'three/webgpu';
import { placedFrame, worldCamera } from './DetailEnvironment.js';
import { resolveStageProfile } from './resolveStageProfile.js';
import type { StageExperienceOptions } from './stageTypes.js';
import { getSpatialElementScene } from '../spatial-element/spatialElementScene.js';
import { preparationKey } from '../catalog/CatalogPreparation.js';

it('keeps normalized projection and picking consistent through orbit, sensor tilt and off-axis panel fit', () => {
	const camera = new THREE.PerspectiveCamera(42, 1.8, 0.01, 1000);
	camera.position.set(1, 2, 4);
	camera.lookAt(0, 0, 0);
	camera.setViewOffset(1600, 900, 170, 0, 1600, 900);
	camera.updateMatrixWorld();
	const model = new THREE.Matrix4()
		.makeRotationY(0.08)
		.scale(new THREE.Vector3(3, 3, 3))
		.setPosition(0.1, -0.2, 0);
	const placed = new THREE.Matrix4().makeRotationX(0.8).setPosition(1, 2, -1);
	const eye = worldCamera(camera, model, placed);
	const point = new THREE.Vector3(0.03, 0.04, 0.05);
	expect(
		point
			.clone()
			.applyMatrix4(placed)
			.project(eye)
			.distanceTo(point.applyMatrix4(model).project(camera))
	).toBeLessThan(1e-8);
});
it('rests on the complete authored bounds and cancels detail rotation exactly once', () => {
	const bounds = new THREE.Box3(new THREE.Vector3(-1, -1, -0.1), new THREE.Vector3(1, 1, 0.1));
	const angle = Math.PI / 2;
	const frame = placedFrame(
		{
			scale: 2,
			restOnSurface: true,
			portrait: { position: [1, 0.5, -2] },
			rotation: [angle, 0, 0]
		},
		true,
		{ rotation: { x: angle } },
		bounds
	);
	expect(frame.elements[12]).toBe(1);
	expect(
		bounds.applyMatrix4(frame.multiply(new THREE.Matrix4().makeRotationX(angle))).min.y
	).toBeCloseTo(0.5);
});
it('preserves legacy HDR and separates placement from preparation identity', () => {
	const base = { glb: 'a', hdr: 'studio' } as StageExperienceOptions;
	expect(resolveStageProfile(base).hdr).toBe('studio');
	const environment = { hdr: 'lamp', background: 'room' };
	expect(resolveStageProfile({ ...base, detailEnvironment: { environment } }).hdr).toBe('lamp');
	expect(resolveStageProfile({ ...base, detailEnvironment: { environment: {} } }).hdr).toBe(
		'studio'
	);
	const scene = getSpatialElementScene({
		geometry: { low: 'a', high: 'a' },
		hdr: 'studio',
		environment,
		environmentOptions: { placement: { contacts: [] } }
	});
	expect(scene.environmentOptions?.placement?.contacts).toEqual([]);
	expect(preparationKey(scene)).toBe(
		preparationKey({ ...scene, environment: undefined, hdr: 'lamp' })
	);
});
