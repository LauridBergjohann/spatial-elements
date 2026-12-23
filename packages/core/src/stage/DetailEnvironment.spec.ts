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

it('includes the contact shadow on the synchronous first frame of a retained world', async () => {
	const world = acquireWorld({}, {} as never, {} as never);
	await world.value.loaded;
	const texture = world.value.shadowTexture = new THREE.Texture();
	const bounds = new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 1, 1));
	const detail = new DetailEnvironment(world, { placement: { position: [2, 0, 1] } }, 'test', {}, bounds, () => {});
	try {
		detail.frame(false);
		expect(detail.ready).toBe(true);
		const contact = detail.scene.children.find((node) => node instanceof THREE.Group);
		expect(contact?.position.x).toBe(2);
		expect(contact?.children).toHaveLength(1);
		await detail.loaded;
		expect(detail.scene.children.filter((node) => node instanceof THREE.Group)).toHaveLength(1);
	} finally {
		detail.dispose();
		texture.dispose();
	}
});

it('scales light independently from the backdrop without accumulating theme changes', async () => {
	const world = acquireWorld({
		intensity: 0.6, darkLightIntensity: 0.8, backgroundIntensity: 0.5, darkBackgroundIntensity: 0.4,
		lights: [{ position: [1, 2, 1], intensity: 3 }]
	}, {} as never, {} as never);
	await world.value.loaded;
	const scene = new THREE.Scene();
	try {
		for (const dark of [false, true, true, false]) {
			world.value.mount(scene, dark);
			expect(scene.environmentIntensity).toBeCloseTo(dark ? 0.48 : 0.6);
			expect(scene.backgroundIntensity).toBeCloseTo(dark ? 0.2 : 0.5);
			expect(world.value.lights[0].intensity).toBeCloseTo(dark ? 2.4 : 3);
		}
	} finally {
		world.release();
	}
});

it('preserves HDR exposure and limits extra blur below the worktop', async () => {
	const world = acquireWorld({ backgroundIntensity: 0.64, backgroundBlur: 0.055 }, {} as never, {} as never);
	const detail = new DetailEnvironment(world, { softBackgroundBelow: true }, 'test', {},
		new THREE.Box3(), () => {});
	await detail.loaded;
	const renderer = { shadowMap: { enabled: false }, toneMappingExposure: 1, render: () => {} } as unknown as THREE.WebGPURenderer;
	try {
		vi.stubGlobal('innerWidth', 800);
		vi.stubGlobal('innerHeight', 600);
		const eye = new THREE.PerspectiveCamera();
		const blurs = [];
		for (const y of [0, -0.1, -0.3, -1, 0]) {
			eye.position.set(0, y, 1);
			detail.draw(renderer, new THREE.Group(), eye, true, 'one', new THREE.Vector3(), 0, () => {}, {
				placed: new THREE.Matrix4(), siblings: false, shift: new THREE.Vector3(),
				visibility: { support: 0, background: 1, validity: 1 }
			});
			expect(detail.scene.backgroundIntensity).toBe(0.64);
			blurs.push(detail.scene.backgroundBlurriness);
		}
		expect(blurs[0]).toBeCloseTo(0.055, 2);
		expect(blurs[0]).toBe(blurs[4]);
		expect(blurs[3]).toBeLessThan(0.12);
		expect(blurs[3]).toBeGreaterThan(blurs[2]);
		expect(blurs[2]).toBeGreaterThan(blurs[1]);
	} finally {
		detail.dispose();
		vi.unstubAllGlobals();
	}
});

it('renders the same focused room under the floor and never substitutes the lighting HDR', async () => {
	const world = acquireWorld({
		surface: { size: [10, 10], kind: 'floor' },
		depthOfField: { near: 2, far: 4, radius: 0.02 }
	}, {} as never, {} as never);
	const detail = new DetailEnvironment(world, { softBackgroundBelow: true }, 'test', {},
		new THREE.Box3(), () => {});
	await detail.loaded;
	const focus = world.value.focus!;
	const lighting = new THREE.Texture();
	world.value.underView = lighting;
	const passes: THREE.Scene[] = [];
	const renderer = {
		shadowMap: { enabled: false },
		toneMappingExposure: 1.15,
		clearDepth: () => {},
		render: (scene: THREE.Scene) => {
			// Both direct passes must keep the flight's interpolated exposure.
			expect(renderer.toneMappingExposure).toBe(1.15);
			expect(scene.background).not.toBe(lighting);
			passes.push(scene);
		}
	} as unknown as THREE.WebGPURenderer;
	try {
		vi.stubGlobal('innerWidth', 800);
		vi.stubGlobal('innerHeight', 600);
		const render = vi.spyOn(focus, 'renderDetail').mockReturnValue(3);
		const eye = new THREE.PerspectiveCamera();
		eye.position.set(0, -1, 1);
		detail.draw(renderer, new THREE.Group(), eye, true, 'one', new THREE.Vector3(), 0, () => {}, {
			placed: new THREE.Matrix4(), siblings: false, shift: new THREE.Vector3(),
			visibility: { support: 0, background: 1, validity: 1 }
		});
		expect(render).toHaveBeenCalledWith(renderer, eye, 1, 0);
		expect(passes).toEqual([focus.backdrop, detail.scene]);
	} finally {
		lighting.dispose();
		detail.dispose();
		vi.unstubAllGlobals();
	}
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

it('keeps the complete and step shadows independent throughout an assembly wipe in either direction', async () => {
	const world = acquireWorld({ lights: [{ position: [1, 1, 1], castShadow: true }] }, {} as never, {} as never);
	const bounds = new THREE.Box3(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1));
	const detail = new DetailEnvironment(world, { placement: { position: [1, 0, 0] } }, 'test', {}, bounds, () => {});
	const camera = new THREE.PerspectiveCamera(), model = new THREE.Group();
	camera.position.set(0, 2, 4);
	const shadows = new Map<THREE.LightShadow, number>();
	const scenes = new Map<THREE.Scene, THREE.LightShadow>();
	const captured: number[] = [];
	let state = 0;
	const renderer = {
		shadowMap: { enabled: false }, toneMappingExposure: 1,
		render(scene: THREE.Scene, eye: THREE.PerspectiveCamera) {
			expect(eye.position.x).toBeCloseTo(1);
			const light = scene.children.find(node => node instanceof THREE.DirectionalLight && node.visible) as THREE.DirectionalLight;
			expect(scene.getObjectById(model.id)).toBe(model);
			if (scenes.has(scene)) expect(scenes.get(scene)).toBe(light.shadow);
			scenes.set(scene, light.shadow);
			if (light.shadow.needsUpdate) {
				shadows.set(light.shadow, state);
				light.shadow.needsUpdate = false;
			}
			captured.push(shadows.get(light.shadow)!);
		}
	} as unknown as THREE.WebGPURenderer;
	try {
		await detail.loaded;
		vi.stubGlobal('innerWidth', 1200);
		vi.stubGlobal('innerHeight', 700);
		const builds = [22, 22, 8, 22, 8, 8, 9, 22, 9, 22];
		for (state of builds) {
			detail.draw(renderer, model, camera, true, 'high', new THREE.Vector3(), 0, () => {},
				undefined, 1, state === 22 ? undefined : state);
		}
		expect(captured).toEqual(builds);
		expect(shadows.size).toBe(2);
		expect(scenes.size).toBe(2);
		expect(detail.stats.shadows).toBe(3);
	} finally {
		detail.dispose();
		vi.unstubAllGlobals();
	}
});
