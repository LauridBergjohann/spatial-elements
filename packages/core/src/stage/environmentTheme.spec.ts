import { expect, it, vi } from 'vitest';
import * as THREE from 'three/webgpu';
import type { SpatialEnvironment } from '../spatial-element/spatialHero.js';
import { resolveEnvironmentTheme } from './environmentTheme.js';
import { acquireWorld } from './SpatialEnvironmentWorld.js';
import { TaskLight } from './TaskLight.js';

const base: SpatialEnvironment = {
	intensity: 0.6, darkLightIntensity: 0.5,
	backgroundIntensity: 0.8, darkBackgroundIntensity: 0.25,
	lights: [{ position: [1, 2, 1], intensity: 3, castShadow: true }],
	taskLights: true,
	surface: { size: [4, 6], roughness: 0.36, color: '#334455' }
};

it('derives both modes from the base, with legacy dimming only for an absent dark variant', () => {
	const light = resolveEnvironmentTheme(base, false);
	const dark = resolveEnvironmentTheme(base, true);
	expect(light).toMatchObject({ intensity: 0.6, backgroundIntensity: 0.8, support: 1 });
	expect(dark).toMatchObject({ intensity: 0.3, backgroundIntensity: 0.2, support: 0.25 });
	expect(dark.lights[0].intensity).toBe(1.5);
	const original = structuredClone(base);
	const themes = {
		light: { intensity: 0, lights: [], surface: { roughness: 0 } },
		dark: { backgroundIntensity: 0, taskLights: false, surface: { color: '#111111' } }
	};
	expect(resolveEnvironmentTheme({ ...base, themes: { light: themes.light } }, true)).toEqual(dark);
	expect(resolveEnvironmentTheme({ ...base, themes: { dark: themes.dark } }, false)).toEqual(light);
	expect(resolveEnvironmentTheme({ ...base, themes: { dark: {} } }, true)).toEqual(light);
	expect(resolveEnvironmentTheme({ ...base, themes }, false)).toMatchObject({
		intensity: 0, lights: [], roughness: 0, color: '#334455'
	});
	expect(resolveEnvironmentTheme({ ...base, themes }, true)).toMatchObject({
		backgroundIntensity: 0, intensity: 0.6, support: 1, taskLights: false,
		lights: base.lights, roughness: 0.36, color: '#111111'
	});
	expect(base).toEqual(original);
});

it('can disable reflected light independently of the diffuse pools and floor paint', () => {
	const bakedLight = { lightColor: '#ffffff', overlayColor: '#ffcb00', reflectionHeight: 5.865 };
	const env: SpatialEnvironment = {
		surface: { size: [30, 48], kind: 'floor', bakedLight },
		themes: { dark: { surface: { bakedLight: { reflectionHeight: 0, segmented: true } } } }
	};
	expect(resolveEnvironmentTheme(env, true).bakedLight).toEqual({
		...bakedLight, reflectionHeight: 0, segmented: true
	});
	expect(resolveEnvironmentTheme(env, false).bakedLight).toEqual(bakedLight);
	expect(bakedLight.reflectionHeight).toBe(5.865);
});

it('applies legacy dimming once after capturing the room when only light has overrides', async () => {
	const lease = acquireWorld({
		...base,
		surface: { ...base.surface!, kind: 'floor' },
		depthOfField: { near: 2, far: 8, radius: 0.01 },
		themes: { light: { lights: [], surface: { color: '#ffffff' } } }
	}, {} as never, {} as never);
	const world = lease.value;
	await world.loaded;
	const scene = new THREE.Scene();
	world.mount(scene, false);
	world.mount(scene, true);
	const room = world.focus!.scene;
	expect(world.lighting.support).toBe(0.25);
	expect(scene.environmentIntensity).toBe(0.3);
	expect(room.environmentIntensity).toBe(0.6);
	expect(room.children.find(o => o instanceof THREE.DirectionalLight)?.intensity).toBe(3);
	expect(room.children.find(o => o instanceof THREE.Mesh)?.material.color.getHexString()).toBe('334455');
	lease.release();
});

it('keeps a single light rig and invalidates a stationary room only when its variant changes', async () => {
	const shared = new THREE.MeshBasicMaterial({ name: 'wall' });
	const room = new THREE.Mesh(new THREE.BoxGeometry(), shared);
	const assets = { acquire: () => ({ release: vi.fn(), createInstance: async () => ({
		scene: room, dispose: vi.fn()
	}) }) };
	const cache = {} as never;
	const env: SpatialEnvironment = {
		...base,
		surface: { kind: 'floor', size: [4, 6] },
		objects: [{ resource: { url: 'room', format: 'glb', revision: '1' } }],
		depthOfField: { near: 2, far: 8, radius: 0.01 },
		themes: { dark: { lights: [], roomMaterials: { wall: { color: '#333333' } } } }
	};
	const lease = acquireWorld(env, assets as never, cache);
	const world = lease.value;
	await world.loaded;
	const same = acquireWorld(structuredClone(env), assets as never, cache);
	expect(same.value).toBe(world);
	same.release();
	const other = acquireWorld({ ...env, themes: { dark: { lights: [] } } }, assets as never, cache);
	expect(other.value).not.toBe(world);
	other.release();
	const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera();
	const renderer = { getRenderTarget: () => new THREE.RenderTarget(640, 480),
		setRenderTarget: vi.fn(), render: vi.fn() } as unknown as THREE.WebGPURenderer;
	const dispose = vi.spyOn(room.material, 'dispose');
	for (let i = 0; i < 12; i++) {
		const dark = i % 2 === 0;
		world.mount(scene, dark);
		expect(scene.children.filter(o => o instanceof THREE.DirectionalLight)).toHaveLength(dark ? 0 : 1);
		expect(room.material.color.getHexString()).toBe(dark ? '333333' : 'ffffff');
		expect(shared.color.getHexString()).toBe('ffffff');
		expect(world.focus!.render(renderer, eye)).toBe(3);
		world.mount(scene, dark);
		expect(world.focus!.render(renderer, eye)).toBe(0);
	}
	lease.release();
	expect(dispose).toHaveBeenCalledOnce();
	room.geometry.dispose();
	shared.dispose();
});

it('moves the local emitter and bounded light together without adding a shadow map', () => {
	const fixture = new TaskLight({
		position: [0, 0.5, 0], size: [0.2, 0.02, 0.04], color: '#ffcb88', intensity: 1, range: 1.5
	});
	const pose = new THREE.Matrix4().makeTranslation(3, 1, -5);
	fixture.follow(pose, true);
	fixture.updateMatrixWorld();
	const light = fixture.children.find(o => o instanceof THREE.SpotLight)!;
	expect(light.getWorldPosition(new THREE.Vector3()).toArray()).toEqual([3, 1.48, -5]);
	expect(light.castShadow).toBe(false);
	fixture.follow(pose, false);
	expect(fixture.visible).toBe(false);
	fixture.dispose();
});
