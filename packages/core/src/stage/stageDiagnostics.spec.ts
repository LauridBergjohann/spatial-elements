import { expect, it, vi } from 'vitest';
import type { WebGPURenderer } from 'three/webgpu';
import type { SpatialElementAssetManager } from '../catalog/assets/SpatialElementAssetManager.js';
import { FrameMeter } from './stageDiagnostics.js';

it('reports submission deltas without resetting renderer counters or querying unsupported GPU features', () => {
	const render = { drawCalls: 15, triangles: 45 };
	const renderer = { info: { render }, hasFeature: () => false, resolveTimestampsAsync: vi.fn() };
	const assets = { getStats: () => ({ estimatedResidentBytes: 240, cachedResources: 4, pendingLoads: 1,
		loadTimings: [{ fetchMs: 20, gateWaitMs: 5, decodeMs: 10 }] }) };
	const notify = vi.fn();
	const meter = new FrameMeter(renderer as unknown as WebGPURenderer,
		assets as unknown as SpatialElementAssetManager, notify);
	meter.begin('page')();
	expect(notify).not.toHaveBeenCalled();
	const end = meter.begin('hero', { levels: ['bus low'], shadows: 2 });
	render.drawCalls += 3;
	render.triangles += 60;
	end();
	expect(notify).toHaveBeenCalledWith(expect.objectContaining({
		drawCalls: 3, triangles: 60, gpuMs: undefined, levels: ['bus low'], shadows: 2, lastLoadMs: 35, cached: 4
	}));
	expect(render.drawCalls).toBe(18);
	expect(renderer.resolveTimestampsAsync).not.toHaveBeenCalled();
	meter.dispose();
});
