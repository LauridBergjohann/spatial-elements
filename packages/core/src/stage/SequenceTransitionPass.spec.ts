import { expect, test, vi } from 'vitest';
import * as THREE from 'three/webgpu';
import { SequenceTransitionPass } from './SequenceTransitionPass.js';

test('endpoint captures reuse targets, bypass rest states and restore the caller after failures', () => {
	const destination = new THREE.RenderTarget(640, 480, { samples: 4, type: THREE.HalfFloatType });
	let target: THREE.RenderTarget | null = destination, scissor = true;
	const canvas = {} as THREE.CanvasTarget, viewport = new THREE.Vector4(1, 2, 3, 4);
	const renderer = {
		getCanvasTarget: () => canvas, setCanvasTarget: vi.fn(),
		getRenderTarget: () => target, setRenderTarget: (value: THREE.RenderTarget | null) => { target = value; },
		getClearColor: (value: THREE.Color) => value.set('black'), getClearAlpha: () => 0, setClearColor: vi.fn(),
		getViewport: (value: THREE.Vector4) => value.copy(viewport), setViewport: vi.fn(),
		getScissor: (value: THREE.Vector4) => value.copy(viewport), setScissor: vi.fn(),
		getScissorTest: () => scissor, setScissorTest: (value: boolean) => { scissor = value; },
		clear: vi.fn(), render: vi.fn()
	} as unknown as THREE.WebGPURenderer;
	const pass = new SequenceTransitionPass('radial');
	const draw = vi.fn();
	pass.render(renderer, destination, 0, draw); pass.render(renderer, destination, 1, draw);
	expect(pass.targets).toHaveLength(0);
	expect(draw.mock.calls).toEqual([[true], [false]]);
	pass.render(renderer, destination, 0.5, draw);
	expect(pass.stats).toMatchObject({ captures: 2, composites: 1 });
	const targets = pass.targets;
	expect(targets.map(t => [t.width, t.height, t.samples, t.depthBuffer])).toEqual([[640, 480, 4, true], [640, 480, 0, false]]);
	pass.render(renderer, destination, 0.25, draw);
	expect(pass.targets).toEqual(targets);
	for (const progress of [0, 1]) pass.render(renderer, destination, progress, draw);
	expect(pass.stats).toMatchObject({ captures: 4, composites: 2 });
	expect(() => pass.render(renderer, destination, 0.4, () => { throw new Error('device failure'); })).toThrow('device failure');
	expect(target).toBe(destination); expect(scissor).toBe(true);
	const dispose = targets.map(t => vi.spyOn(t, 'dispose'));
	pass.dispose();
	for (const spy of dispose) expect(spy).toHaveBeenCalledOnce();
	destination.dispose();
});
