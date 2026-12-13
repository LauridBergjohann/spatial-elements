import { it, expect, vi } from 'vitest';
import * as THREE from 'three/webgpu';
import { DetailEnvironment, placedFrame, worldCamera } from './DetailEnvironment.js';
import { resolveStageProfile } from './resolveStageProfile.js';
import type { StageExperienceOptions } from './stageTypes.js';
import { getSpatialElementScene } from '../spatial-element/spatialElementScene.js';
import { acquireWorld } from './SpatialEnvironmentWorld.js';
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

it('keeps the active geometry and restores camera layers on a live return from below', async () => {
	const world = acquireWorld({}, {} as never, {} as never);
	const detail = new DetailEnvironment(
		world,
		{},
		'test',
		{},
		new THREE.Box3(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1)),
		() => {}
	);
	await detail.loaded;
	const parent = new THREE.Group(),
		model = new THREE.Group(),
		camera = new THREE.PerspectiveCamera();
	parent.add(model);
	const masks: number[] = [];
	const renderer = {
		shadowMap: { enabled: false },
		toneMappingExposure: 2,
		clearDepth: () => {},
		render: () => {
			masks.push(camera.layers.mask);
			if (camera.layers.mask === 1) {
				expect(world.value.support.visible).toBe(false);
				expect(model.parent).toBe(detail.scene);
			}
		}
	} as unknown as THREE.WebGPURenderer;
	try {
		vi.stubGlobal('innerWidth', 800);
		vi.stubGlobal('innerHeight', 600);
		detail.draw(renderer, model, camera, true, 'one', new THREE.Vector3(), 0, () => {}, {
			placed: new THREE.Matrix4(),
			siblings: false,
			shift: new THREE.Vector3(),
			visibility: { support: 0, background: 1, validity: 1 }
		});
		// With the support gone, the room and product share one pass.
		expect(masks).toEqual([1]);
		expect(world.value.support.visible).toBe(true);
		masks.length = 0;
		detail.draw(renderer, model, camera, true, 'one', new THREE.Vector3(), 0, () => {}, {
			placed: new THREE.Matrix4(),
			siblings: false,
			shift: new THREE.Vector3(),
			visibility: { support: 0.5, background: 0.5, validity: 1 }
		});
		expect(masks).toEqual([1 << 30, 1]);
		expect(camera.layers.mask).toBe(1);
		expect(model.parent).toBe(parent);
		expect(renderer.shadowMap.enabled).toBe(false);
		expect(renderer.toneMappingExposure).toBe(2);
	} finally {
		detail.dispose();
		vi.unstubAllGlobals();
	}
});

it('reuses both shadow maps through repeated group dissolves and frees the extra map', async () => {
	const world = acquireWorld(
		{ lights: [{ position: [1, 1, 1], castShadow: true }] },
		{} as never,
		{} as never
	);
	const detail = new DetailEnvironment(
		world,
		{},
		'test',
		{},
		new THREE.Box3(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1)),
		() => {}
	);
	await detail.loaded;
	const model = new THREE.Group(),
		camera = new THREE.PerspectiveCamera();
	const submitted = new Set<THREE.DirectionalLight>();
	const renderer = {
		shadowMap: { enabled: false },
		toneMappingExposure: 2,
		render: (scene: THREE.Scene) => {
			const lights = scene.children.filter(
				(node): node is THREE.DirectionalLight =>
					node instanceof THREE.DirectionalLight && node.visible
			);
			expect(lights).toHaveLength(1);
			const light = lights[0];
			submitted.add(light);
			light.shadow.needsUpdate = false;
		}
	} as unknown as THREE.WebGPURenderer;
	try {
		vi.stubGlobal('innerWidth', 800);
		vi.stubGlobal('innerHeight', 600);
		for (const siblings of [true, false, true, false, true, false]) {
			camera.position.z += 0.1;
			detail.draw(
				renderer,
				model,
				camera,
				true,
				String(siblings),
				new THREE.Vector3(),
				0,
				() => {},
				{
					placed: new THREE.Matrix4(),
					siblings,
					shift: new THREE.Vector3(),
					visibility: { support: 1, background: 1, validity: 1 }
				}
			);
		}
		expect(detail.stats.shadows).toBe(2);
		expect(submitted.size).toBe(2);
		const disposals = [...submitted].map((light) => vi.spyOn(light.shadow, 'dispose'));
		detail.dispose();
		for (const dispose of disposals) expect(dispose).toHaveBeenCalledOnce();
	} finally {
		detail.dispose();
		vi.unstubAllGlobals();
	}
});
