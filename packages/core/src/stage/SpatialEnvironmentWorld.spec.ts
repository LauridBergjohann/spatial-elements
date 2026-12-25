import { expect, it, vi } from 'vitest';
import { Texture, TextureLoader, CubeTexture, Mesh } from 'three/webgpu';
import { acquireWorld } from './SpatialEnvironmentWorld.js';
import type { EnvironmentCache } from '../catalog/EnvironmentCache.js';
import type { SpatialElementAssetManager } from '../catalog/assets/SpatialElementAssetManager.js';

it('shares a serialized world across owners and frees its maps only on last release', async () => {
	const map = new Texture(),
		dispose = vi.spyOn(map, 'dispose');
	const loader = vi.spyOn(TextureLoader.prototype, 'loadAsync').mockResolvedValue(map);
	const cache = {} as EnvironmentCache,
		assets = {} as SpatialElementAssetManager;
	try {
		const a = acquireWorld({ background: 'room', rotation: 1 }, assets, cache);
		const b = acquireWorld({ rotation: 1, background: 'room' }, assets, cache);
		expect(b.value).toBe(a.value);
		a.release();
		a.release();
		await b.value.loaded;
		expect(loader).toHaveBeenCalledOnce();
		expect(dispose).not.toHaveBeenCalled();
		b.release();
		expect(dispose).toHaveBeenCalledOnce();
	} finally {
		loader.mockRestore();
	}
});
it('skips hidden supports on direct visits and reuses an existing full world during flight', async () => {
	const env = { surface: { size: [1, 1] as const, texture: 'tray.webp' } };
	const assets = {} as SpatialElementAssetManager,
		cache = {} as EnvironmentCache;
	const loader = vi.spyOn(TextureLoader.prototype, 'loadAsync').mockResolvedValue(new Texture());
	try {
		const direct = acquireWorld(env, assets, cache, 'model', true);
		await direct.value.loaded;
		expect(loader).not.toHaveBeenCalled();
		const full = acquireWorld(env, assets, cache);
		await full.value.loaded;
		const viaHero = acquireWorld(env, assets, cache, 'model', true);
		expect(viaHero.value).toBe(full.value);
		expect(loader).toHaveBeenCalledOnce();
		direct.release();
		viaHero.release();
		full.release();
	} finally {
		loader.mockRestore();
	}
});
it('projects upright walls from the same cubemap and disposes the shell with the world', async () => {
	const release = vi.fn();
	const cache = {
		acquireCube: () => ({ ready: Promise.resolve({ texture: new CubeTexture() }), release })
	} as unknown as EnvironmentCache;
	const world = acquireWorld(
		{
			background: 'room.webp',
			groundProjection: { captureHeight: 1.5, radius: 25, wallRadius: 6 }
		},
		{} as SpatialElementAssetManager,
		cache
	);
	await world.value.loaded;
	const shell = world.value.support.children.find(
		(node) => node instanceof Mesh && node.geometry.type === 'CylinderGeometry'
	) as Mesh;
	shell.geometry.computeBoundingBox();
	expect(shell.geometry.boundingBox!.min.y).toBe(0);
	expect(shell.geometry.boundingBox!.max.x).toBeCloseTo(6);
	const dispose = vi.spyOn(shell.geometry, 'dispose');
	world.release();
	expect(dispose).toHaveBeenCalledOnce();
	expect(release).toHaveBeenCalledOnce();
});
it('expands directional shadow coverage for a real floor and keeps a table map tight', async () => {
	const assets = {} as SpatialElementAssetManager,
		cache = {} as EnvironmentCache;
	for (const [kind, span, pixels] of [
		['floor', 6, 2048],
		['tabletop', 1, 1024],
		[undefined, 1, 1024]
	] as const) {
		const world = acquireWorld(
			{
				surface: { kind, size: [30, 48] },
				lights: [{ position: [-5, 7, 2.8], castShadow: true }]
			},
			assets,
			cache
		);
		await world.value.loaded;
		const shadow = world.value.lights[0].shadow;
		expect(shadow.camera.left).toBe(-span);
		expect(shadow.camera.top).toBe(span);
		expect(shadow.mapSize.width).toBe(pixels);
		expect(shadow.autoUpdate).toBe(false);
		world.release();
	}
});
it('disposes late textures after an interrupted load', async () => {
	const map = new Texture(),
		dispose = vi.spyOn(map, 'dispose');
	const loader = vi.spyOn(TextureLoader.prototype, 'loadAsync').mockResolvedValue(map);
	try {
		const a = acquireWorld(
			{ background: 'room' },
			{} as SpatialElementAssetManager,
			{} as EnvironmentCache
		);
		a.release();
		await a.value.loaded;
		expect(dispose).toHaveBeenCalledOnce();
	} finally {
		loader.mockRestore();
	}
});

it('promotes only the selected surface once, preserving its UVs and releasing both maps', async () => {
	const small = new Texture(), full = new Texture();
	const dropSmall = vi.spyOn(small, 'dispose'), dropFull = vi.spyOn(full, 'dispose');
	const loader = vi.spyOn(TextureLoader.prototype, 'loadAsync')
		.mockResolvedValueOnce(small).mockResolvedValueOnce(full);
	try {
		const env = { surface: { size: [1, 1], texture: 'oak.webp', textureRepeat: [3, 2],
			previewMaps: { texture: 'oak-card.webp' } } } as const;
		const lease = acquireWorld(env, {} as never, {} as never, undefined, false, true);
		const world = lease.value;
		await world.loaded;
		const slab = world.support.children.find(node => node instanceof Mesh) as Mesh;
		expect(loader.mock.calls.map(args => args[0])).toEqual(['oak-card.webp']);
		expect(slab.material).toMatchObject({ map: small });
		await Promise.all([world.refineSurface(), world.refineSurface()]);
		expect(loader.mock.calls.map(args => args[0])).toEqual(['oak-card.webp', 'oak.webp']);
		expect(slab.material).toMatchObject({ map: full });
		expect(full.repeat.toArray()).toEqual([3, 2]);
		expect(dropSmall).toHaveBeenCalledOnce();
		expect(dropFull).not.toHaveBeenCalled();
		lease.release();
		expect(dropFull).toHaveBeenCalledOnce();
		expect(dropSmall).toHaveBeenCalledOnce();
	} finally {
		loader.mockRestore();
	}
});

it('uses the original map if an optional preview is missing', async () => {
	const loader = vi.spyOn(TextureLoader.prototype, 'loadAsync')
		.mockRejectedValueOnce(new Error('missing')).mockResolvedValueOnce(new Texture());
	try {
		const env = { surface: { size: [1, 1], texture: 'desk', previewMaps: { texture: 'card' } } } as const;
		const lease = acquireWorld(env, {} as never, {} as never, undefined, false, true);
		await lease.value.refineSurface();
		expect(loader.mock.calls.map(args => args[0])).toEqual(['card', 'desk']);
		lease.release();
	} finally {
		loader.mockRestore();
	}
});

it('fits only the room to an orbit and isolates baked materials from shared instances', async () => {
	const { BoxGeometry, Group, MeshStandardMaterial, PerspectiveCamera, Vector3 } = await import('three/webgpu');
	const material = new MeshStandardMaterial();
	const geometry = new BoxGeometry(6, 6, 6);
	const meshes: Mesh[] = [];
	const assets = { acquire: () => ({ release() {}, async createInstance() {
		const scene = new Group();
		const mesh = new Mesh(geometry, material);
		meshes.push(mesh);
		scene.add(mesh);
		return { scene, dispose() {} };
	} }) } as unknown as SpatialElementAssetManager;
	const resource = { url: '/room.glb', revision: 'v1', format: 'glb' as const };
	const lease = acquireWorld({ fit: 'camera-orbit', padding: 0.25, objects: [
		{ resource, layer: 'room', baked: true }, { resource, layer: 'support' }
	] }, assets, {} as EnvironmentCache);
	try {
		await lease.value.loaded;
		const camera = new PerspectiveCamera(55, 1.5, 0.05, 100);
		camera.position.z = 6;
		lease.value.fitCamera(camera, new Vector3());
		expect(meshes[0].getWorldScale(new Vector3()).x).toBeGreaterThan(2);
		expect(meshes[1].getWorldScale(new Vector3()).x).toBe(1);
		expect(meshes[0].castShadow).toBe(false);
		expect(meshes[0].material).not.toBe(material);
		expect(meshes[1].material).toBe(material);
		camera.position.z = 1;
		lease.value.fitCamera(camera, new Vector3());
		expect(meshes[0].getWorldScale(new Vector3()).x).toBe(1);
	} finally { lease.release(); material.dispose(); geometry.dispose(); }
});

it('installs a linear light map on an owned material and releases it with the world', async () => {
	const { BoxGeometry, Group, MeshStandardMaterial } = await import('three/webgpu');
	const mesh = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
	const original = mesh.material;
	const map = new Texture();
	const load = vi.spyOn(TextureLoader.prototype, 'loadAsync').mockResolvedValue(map);
	const disposed = vi.spyOn(map, 'dispose');
	const assets = { acquire: () => ({ release() {}, async createInstance() {
		return { scene: new Group().add(mesh), dispose() {} };
	} }) } as unknown as SpatialElementAssetManager;
	const lease = acquireWorld({ objects: [{ resource: { url: '/shelf.glb', revision: 'v1', format: 'glb' },
		lightMap: { texture: '/light.webp', intensity: 1.5 } }] }, assets, {} as EnvironmentCache);
	try {
		await lease.value.loaded;
		expect(mesh.material.lightMap).toBe(map);
		expect(mesh.material.lightMapIntensity).toBe(1.5);
		expect(map.channel).toBe(1);
		expect(map.flipY).toBe(false);
		expect(original.lightMap).toBeNull();
	} finally { lease.release(); load.mockRestore(); mesh.geometry.dispose(); original.dispose(); }
	expect(disposed).toHaveBeenCalledOnce();
});
