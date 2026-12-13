import { expect, it, vi } from 'vitest';
import { Texture, TextureLoader } from 'three/webgpu';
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
