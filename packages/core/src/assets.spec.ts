import { expect, it } from 'vitest';
import { defineSpatialAsset } from './assets.js';

it('builds a stable public GLB resource without exposing a filesystem path', async () => {
	const file = new URL('../../../fixtures/demo-assets/torus-knot-low.glb', import.meta.url);
	const asset = await defineSpatialAsset(file, '/low.glb');
	expect(asset.url).toBe('/low.glb');
	expect(asset.metadata.bytes).toBeGreaterThan(100);
	expect(asset.metadata.triangles).toBeGreaterThan(0);
	expect(asset.metadata.bounds?.min[0]).toBeLessThan(asset.metadata.bounds!.max[0]);
	expect(asset.revision).toBe((await defineSpatialAsset(file, '/mirror.glb')).revision);
	expect(JSON.stringify(asset)).not.toContain('demo-assets');
	await expect(defineSpatialAsset(new URL('../../../package.json', import.meta.url), '/x.glb')).rejects.toThrow('GLB');
});
