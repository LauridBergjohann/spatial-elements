import { expect, it, vi } from 'vitest';
import { PerspectiveCamera, Scene, Group, type WebGPURenderer } from 'three/webgpu';
import type { SpatialHeroScene } from './SpatialHeroScene.js';
import { interpolateLens, pairHeroObjects, prepareHeroRoom } from './HeroJourney.js';

it('pairs all shared objects once, reserving exact repeated placements before matching by object id', () => {
	const old = [
		{ id: 'tool', placement: 'left', index: 0 },
		{ id: 'tool', placement: 'right', index: 1 },
		{ id: 'desk', index: 2 },
		{ id: 'car', index: 3 }
	];
	const next = [
		{ id: 'car', index: 0 },
		{ id: 'tool', placement: 'right', index: 1 },
		{ id: 'room', index: 2 },
		{ id: 'tool', placement: 'centre', index: 3 }
	];
	const pairs = pairHeroObjects([...old].reverse(), next);
	expect(pairs.map(({ from, to }) => [from.index, to.index]).sort()).toEqual([
		[0, 3],
		[1, 1],
		[3, 0]
	]);
	expect(pairHeroObjects(old, [next[1]])).toEqual([{ from: old[1], to: next[1] }]);
	expect(pairHeroObjects([old[2]], next)).toHaveLength(0);
});

it('matches both endpoint projections after a manual orbit, pan and zoom', () => {
	const a = new PerspectiveCamera(38, 2, 0.05, 1000),
		b = new PerspectiveCamera(55, 1.6, 0.02, 1000);
	a.position.set(-1, 1, 2);
	a.rotation.set(0.13, -0.5, 0.05);
	a.zoom = 2.5;
	a.setViewOffset(2, 1, 0.12, -0.08, 2, 1);
	b.position.set(1, 2, 1);
	const camera = new PerspectiveCamera();
	for (const [t, end] of [
		[0, a],
		[1, b]
	] as const) {
		interpolateLens(camera, a, b, t, end.aspect);
		end.updateMatrixWorld();
		for (const key of ['projectionMatrix', 'matrixWorldInverse'] as const) {
			camera[key].elements.forEach((v, i) => expect(v).toBeCloseTo(end[key].elements[i], 6));
		}
	}
	interpolateLens(camera, a, b, 0.5, 1.8);
	expect(camera.position.toArray()).toEqual([0, 1.5, 1.5]);
	expect(camera.quaternion.angleTo(a.quaternion)).toBeCloseTo(
		a.quaternion.angleTo(b.quaternion) / 2
	);
});

it('reuses each room only while its frame, shared models and lens are current', () => {
	const frame = { width: 1440, height: 900, progress: 0, reducedMotion: false };
	function endpoint() {
		const root = new Group();
		const scene = new Scene();
		scene.add(root);
		const view = {
			camera: new PerspectiveCamera(),
			scene,
			models: [{ id: 'pickup', index: 0, root }],
			lights: [],
			exposure: 1,
			roomRevision: 22,
			registration: { canvas: { getBoundingClientRect: () => frame }, frame: () => frame },
			draw: vi.fn(() => expect(root.visible).toBe(false))
		} as unknown as NonNullable<ReturnType<SpatialHeroScene['journeyView']>>;
		return {
			view,
			hero: { journeyView: () => view, render: vi.fn() } as unknown as SpatialHeroScene
		};
	}
	const from = endpoint(),
		to = endpoint();
	const renderer = { shadowMap: {}, backend: {} } as unknown as WebGPURenderer;
	for (const name of [
		'getCanvasTarget',
		'setCanvasTarget',
		'getOutputRenderTarget',
		'setOutputRenderTarget',
		'getRenderTarget',
		'setRenderTarget',
		'getClearColor',
		'getClearAlpha',
		'setClearColor',
		'getViewport',
		'setViewport',
		'getScissor',
		'setScissor',
		'getScissorTest',
		'setScissorTest',
		'setPixelRatio',
		'setSize',
		'render'
	])
		Object.assign(renderer, { [name]: vi.fn() });
	const result = prepareHeroRoom(renderer, from.hero, to.hero)!;
	try {
		for (const { view } of [from, to]) {
			expect(view.draw).toHaveBeenCalledOnce();
			expect(view.models[0].root.parent).toBe(view.scene);
			expect(view.models[0].root.visible).toBe(true);
		}
		expect(result.matchesSource(from.view)).toBe(true);
		expect(result.matchesSource({ ...from.view, roomRevision: 23 })).toBe(false);
		const box = { ...frame, left: 0, top: 0 };
		expect(result.matches(box, to.view.camera, to.view.models)).toBe(true);
		expect(result.matches(box, to.view.camera, [])).toBe(false);
		expect(result.matches({ ...box, height: 700 }, to.view.camera, to.view.models)).toBe(false);
		to.view.camera.zoom = 2;
		to.view.camera.updateProjectionMatrix();
		expect(result.matches(box, to.view.camera, to.view.models)).toBe(false);
	} finally {
		result.composite.dispose();
	}
});
