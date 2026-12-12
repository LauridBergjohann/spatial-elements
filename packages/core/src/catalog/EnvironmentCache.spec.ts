import { expect, it, vi } from 'vitest';
import * as THREE from 'three/webgpu';
import { EnvironmentCache } from './EnvironmentCache.js';
import { PreparationGate } from './PreparationGate.js';

function setup() {
	const renderer = {
		getCanvasTarget: vi.fn(),
		getRenderTarget: vi.fn(),
		getClearColor: vi.fn(),
		getClearAlpha: vi.fn(),
		getViewport: vi.fn(),
		getScissor: vi.fn(),
		getScissorTest: () => true,
		getMRT: () => null,
		setMRT: vi.fn(),
		setCanvasTarget: vi.fn(),
		setRenderTarget: vi.fn(),
		setClearColor: vi.fn(),
		setViewport: vi.fn(),
		setScissor: vi.fn(),
		setScissorTest: vi.fn()
	};
	const gate = new PreparationGate();
	const cache = new EnvironmentCache(renderer as unknown as THREE.WebGPURenderer, gate);
	const source = new THREE.DataTexture(null, 2048, 1024);
	const release = vi.fn();
	const value = { url: 'room.hdr', source, target: new THREE.RenderTarget() };
	vi.spyOn(cache, 'acquire').mockReturnValue({ ready: Promise.resolve(value), value, release });
	const convert = vi
		.spyOn(THREE.CubeRenderTarget.prototype, 'fromEquirectangularTexture')
		.mockReturnThis();
	return { gate, cache, source, release, convert, renderer };
}

it('shares a gated display cube by source and resolution and releases it after the last user', async () => {
	const { gate, cache, source, convert, renderer } = setup();
	try {
		gate.setPaused(true);
		const first = cache.acquireCube('room.hdr'),
			second = cache.acquireCube('room.hdr'),
			large = cache.acquireCube('room.hdr', 1024);
		await Promise.resolve();
		expect(convert).not.toHaveBeenCalled();
		gate.setPaused(false);
		const target = await first.ready;
		expect(await second.ready).toBe(target);
		expect((await large.ready).width).toBe(1024);
		expect(convert).toHaveBeenCalledTimes(2);
		expect(convert).toHaveBeenCalledWith(renderer, source);
		expect(renderer.setScissorTest).toHaveBeenLastCalledWith(true);
		const dispose = vi.spyOn(target, 'dispose');
		first.release();
		first.release();
		expect(dispose).not.toHaveBeenCalled();
		second.release();
		expect(dispose).toHaveBeenCalledOnce();
		large.release();
		expect(cache.getRenderTargets()).toHaveLength(0);
	} finally {
		cache.dispose();
		vi.restoreAllMocks();
	}
});

it('cancels a pending cube if the scene disappears during preparation', async () => {
	const { cache, gate, convert } = setup();
	try {
		gate.setPaused(true);
		const entry = cache.acquireCube('room.hdr');
		await Promise.resolve();
		entry.release();
		await expect(entry.ready).rejects.toMatchObject({ name: 'AbortError' });
		expect(gate.getActivity().waiting).toBe(0);
		expect(convert).not.toHaveBeenCalled();
	} finally {
		cache.dispose();
		vi.restoreAllMocks();
	}
});
