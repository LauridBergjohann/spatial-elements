import { afterEach, expect, it, vi } from 'vitest';
import type { SpatialHeroRegistration, SpatialHeroScene } from '../spatial-element/spatialHero.js';
import { compatibleScene, sceneFrame, SceneEntrance } from './SceneEntrance.js';
import { ScenePreviews } from './ScenePreviews.js';

const source: SpatialHeroScene = {
	sceneId: 'desk',
	camera: { position: [1, 1, 1], target: [0, 0, 0] },
	environment: { hdr: 'room.hdr' },
	elements: [
		{
			placementId: 'a',
			element: {
				id: 'mouse',
				title: 'Mouse',
				eyebrow: '',
				href: '/mouse',
				features: [],
				geometry: { low: 'a', high: 'b' }
			}
		}
	]
};
it('requires a compatible physical composition, not a particular page or link', () => {
	expect(
		compatibleScene(source, {
			...source,
			highlight: true,
			elements: [{ ...source.elements[0], href: '/elsewhere' }]
		})
	).toBe(true);
	for (const change of [
		{ sceneId: 'different' },
		{ sceneId: undefined },
		{ environment: {} },
		{ elements: [] },
		{ elements: [{ ...source.elements[0], position: [1, 0, 0] as const }] }
	])
		expect(compatibleScene(source, { ...source, ...change })).toBe(false);
});
it('preserves both rectangles and smoothly passes the portrait boundary', () => {
	const start = { left: 21, top: 58, width: 380, height: 250 },
		end = { left: 0, top: 0, width: 390, height: 844 };
	expect(sceneFrame(start, end, 0.2, 0)).toMatchObject({ ...start, portraitMix: 0, shift: 0.2 });
	expect(sceneFrame(start, end, 0.2, 1)).toMatchObject({ ...end, portraitMix: 1, shift: 0 });
	const half = sceneFrame(start, end, 0.2, 0.5);
	expect(half.portraitMix).toBeCloseTo(0.5);
	expect(half.shift).toBeCloseTo(0.1);
	expect(half.width / half.height).toBeCloseTo(385 / 547);
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});
function preview(keepMounted = false) {
	vi.useFakeTimers();
	vi.stubGlobal('document', { body: { appendChild: vi.fn() } });
	vi.stubGlobal('innerWidth', 800);
	vi.stubGlobal('innerHeight', 600);
	vi.stubGlobal('getComputedStyle', () => ({ borderTopLeftRadius: '12px' }));
	let intersect!: (entries: { isIntersecting: boolean }[]) => void;
	vi.stubGlobal(
		'IntersectionObserver',
		class {
			constructor(callback: typeof intersect) {
				intersect = callback;
			}
			observe() {}
			disconnect() {}
		}
	);
	vi.stubGlobal(
		'ResizeObserver',
		class {
			observe() {}
			disconnect() {}
		}
	);
	const scene = {
		render: vi.fn(),
		dispose: vi.fn(),
		presented: true,
		freezePreview: vi.fn(),
		approachPreview: vi.fn(),
		resumePreview: vi.fn(),
		enter: vi.fn()
	};
	const pool = new ScenePreviews(() => scene as never, vi.fn());
	const registration = {
		canvas: {
			style: {},
			dataset: {},
			isConnected: true,
			remove: vi.fn(),
			parentElement: { isConnected: keepMounted, append: vi.fn(), closest: () => null },
			getBoundingClientRect: () => ({
				left: 0,
				top: 0,
				width: 300,
				height: 200,
				right: 300,
				bottom: 200
			})
		},
		preview: { occurrence: 'first' },
		read: () => source,
		frame: () => ({ reducedMotion: false }),
		onReady: vi.fn()
	} as unknown as SpatialHeroRegistration;
	const release = pool.register(registration);
	pool.render({} as never);
	expect(scene.render).not.toHaveBeenCalled();
	intersect([{ isIntersecting: true }]);
	pool.render({} as never);
	expect(pool.capture('other')).toBe(false);
	expect(pool.capture('first')).toBe(true);
	if (!keepMounted) release();
	expect(scene.dispose).not.toHaveBeenCalled();
	return { pool, scene, registration, release };
}
it('transfers exactly once and ignores stale expiry', () => {
	const { pool, scene, registration } = preview();
	expect(pool.transferring).toBe(true);
	expect(pool.adopt(registration)).toBe(scene);
	expect(pool.transferring).toBe(false);
	expect(pool.adopt(registration)).toBeUndefined();
	vi.advanceTimersByTime(2000);
	pool.dispose();
	expect(scene.dispose).not.toHaveBeenCalled();
	expect(scene.enter).toHaveBeenCalledTimes(1);
});
it('expires a missing target and rejects a late claim', () => {
	const { pool, scene, registration } = preview();
	vi.advanceTimersByTime(2000);
	expect(pool.adopt(registration)).toBeUndefined();
	pool.dispose();
	expect(scene.dispose).toHaveBeenCalledTimes(1);
});
it('releases incompatible destinations and repeated cancellation safely', () => {
	const { pool, scene, registration } = preview();
	expect(
		pool.adopt({ ...registration, read: () => ({ ...source, sceneId: 'other' }) })
	).toBeUndefined();
	pool.cancel();
	expect(scene.dispose).toHaveBeenCalledTimes(1);
});
it('returns a cancelled capture to the mounted card and lets it open again', () => {
	const { pool, scene, registration, release } = preview(true);
	pool.cancel();
	expect(scene.resumePreview).toHaveBeenCalledOnce();
	expect(scene.dispose).not.toHaveBeenCalled();
	expect(pool.capture('first')).toBe(true);
	release();
	expect(pool.adopt(registration)).toBe(scene);
	pool.dispose();
	expect(scene.dispose).not.toHaveBeenCalled();
});

it.each([
	{ returning: false, midpoint: 205 },
	{ returning: true, midpoint: 195 }
])(
	'samples the WebGPU lens and CSS box on one clock (returning=$returning)',
	({ returning, midpoint }) => {
		const { pool, scene, registration } = preview();
		pool.adopt(registration);
		let flight = scene.enter.mock.calls[0][0] as SceneEntrance;
		if (returning) {
			flight.close();
			flight = new SceneEntrance({ ...registration, preview: undefined }, vi.fn());
		}
		const animate = vi.fn();
		Object.assign(registration.canvas, { animate });
		const target = {
			...registration,
			preview: returning ? registration.preview : undefined,
			canvas: {
				isConnected: true,
				closest: () => null,
				getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 800 })
			}
		} as unknown as SpatialHeroRegistration;
		flight.begin(target);
		expect(flight.sample()).toMatchObject({ width: 300, height: 200 });
		const advance = () => {
			for (let i = 0; i < 5; i++) {
				vi.advanceTimersByTime(midpoint / 5);
				if (i < 4) flight.sample();
			}
		};
		advance();
		expect(flight.sample()).toMatchObject({ width: 375, height: 650 });
		const { width, height } = registration.canvas.style;
		expect(parseFloat(width) / parseFloat(height)).toBeCloseTo(375 / 650);
		expect(animate).not.toHaveBeenCalled();
		advance();
		expect(flight.sample()).toBeUndefined();
		flight.close();
		pool.dispose();
	}
);

it('preserves intermediate frames and monotonic edges after a stalled first submission', () => {
	const { pool, scene, registration } = preview();
	pool.adopt(registration);
	const flight = scene.enter.mock.calls[0][0] as SceneEntrance;
	const target = {
		...registration,
		preview: undefined,
		canvas: {
			isConnected: true,
			closest: () => null,
			getBoundingClientRect: () => ({ left: -20, top: -50, width: 900, height: 600 })
		}
	} as unknown as SpatialHeroRegistration;
	flight.begin(target);
	flight.sample();
	let right = 300,
		bottom = 200;
	for (const delta of [650, 16, 16, 125, 16, 16]) {
		vi.advanceTimersByTime(delta);
		expect(flight.sample()).toBeDefined();
		const { left, top, width, height } = registration.canvas.style;
		const nextRight = parseFloat(left) + parseFloat(width);
		const nextBottom = parseFloat(top) + parseFloat(height);
		expect(nextRight).toBeGreaterThan(right);
		expect(nextBottom).toBeGreaterThan(bottom);
		expect(nextBottom).toBeLessThan(550);
		right = nextRight;
		bottom = nextBottom;
	}
	flight.close();
	pool.dispose();
});
