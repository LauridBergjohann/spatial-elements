import { describe, expect, it, vi } from 'vitest';
import { HeroNavigation, type HeroResolver, type HeroTransitionEvent } from '../packages/sveltekit/src/stage/heroNavigation.js';
import { spatialHeroFrom, type SpatialScene } from '../packages/core/src/spatial-element/spatialContent.js';
import { linkedHero } from '../packages/core/src/spatial-element/spatialHero.js';

const from = new URL('https://example.test/de/');
const to = new URL('/de/play/', from);
function scene(id: string, href: string, model = 'pickup'): SpatialScene {
	return {
		id, kind: 'scene', title: id, href, camera: { position: [0, 1, 2], target: [0, 0, 0] },
		environment: {}, fallbackImage: '/photo.webp',
		placements: [{ id: 'one', object: { id: model, kind: 'object', title: model, hdr: '/sky.hdr',
			geometry: { low: '/truck.glb', high: '/truck.glb' } } }]
	};
}
const destination = scene('play', to.href);
function fixture(resolveHero: HeroResolver, explicit?: SpatialScene[], reducedMotion = false) {
	const events: HeroTransitionEvent[] = [];
	const warm = vi.fn();
	const navigation = new HeroNavigation(() => ({ resolveHero, onHeroTransition: e => events.push(e) }), warm);
	const read = () => spatialHeroFrom(scene('desk', from.href));
	const bound = navigation.register({
		read, canvas: {} as HTMLCanvasElement, destinations: () => explicit, onHover() {}, onReady() {},
		frame: () => ({ progress: 0, width: 900, height: 600, reducedMotion })
	})!;
	const route = () => linkedHero(read(), bound.destinations(), from, to);
	return { navigation, route, events, warm };
}

describe('lazy hero destinations', () => {
	it('joins hover, focus and a cold tap to one lookup before capture', async () => {
		const resolve = vi.fn(async () => destination);
		const { navigation, warm, events, route } = fixture(resolve);
		navigation.prepare(from, to);
		navigation.begin(from, to, false);
		await navigation.capture(to, false, () => {
			expect(route()?.id).toBe('pickup');
			navigation.start('pickup');
			return undefined;
		});
		navigation.end(true);
		expect(resolve).toHaveBeenCalledTimes(1);
		expect(warm).toHaveBeenCalledTimes(1);
		expect(events.map(e => e.phase)).toEqual(['resolving', 'start', 'finish']);
	});
	it('captures a synchronously resolved or explicit target without awaiting a frame', () => {
		const resolve = vi.fn(() => destination);
		for (const explicit of [undefined, [destination]]) {
			const { navigation, route } = fixture(resolve, explicit);
			navigation.begin(from, to, !!explicit);
			const capture = vi.fn(() => undefined);
			expect(route()?.id).toBe('pickup');
			expect(navigation.capture(to, true, capture)).toBeUndefined();
			expect(capture).toHaveBeenCalledOnce();
		}
		expect(resolve).toHaveBeenCalledOnce();
	});
	it('aborts stale work and ignores late arrivals after a different destination', async () => {
		const signals: AbortSignal[] = [];
		const { navigation, warm } = fixture(async (_, signal) => {
			signals.push(signal);
			return destination;
		});
		navigation.prepare(from, to);
		navigation.prepare(from, new URL('/other', from));
		await Promise.resolve();
		expect(signals[0].aborted).toBe(true);
		expect(warm).not.toHaveBeenCalled();
	});
	it('bounds unresolved navigation and preserves ordinary routing', async () => {
		vi.useFakeTimers();
		try {
			const { navigation, events } = fixture(() => new Promise(() => {}));
			navigation.begin(from, to, false);
			const capture = vi.fn(() => undefined);
			const complete = navigation.capture(to, false, capture);
			await vi.advanceTimersByTimeAsync(120);
			await complete;
			expect(capture).toHaveBeenCalledOnce();
			expect(events.at(-1)?.reason).toBe('timeout');
		} finally { vi.useRealTimers(); }
	});
	it.each([
		['resolver-failed', () => Promise.reject(new Error('offline'))],
		['no-destination', () => undefined],
		['same-scene', () => scene('desk', to.href)],
		['different-path', () => scene('play', '/wrong/')],
		['no-shared-object', () => scene('play', to.href, 'car')]
	] as const)('reports %s and allows navigation', async (reason, resolve) => {
		const { navigation, events, warm } = fixture(resolve);
		navigation.begin(from, to, false);
		await navigation.capture(to, false, () => undefined);
		expect(events.at(-1)).toMatchObject({ phase: 'skip', reason });
		expect(warm).not.toHaveBeenCalled();
	});
	it('does no speculative work for fragments, reduced motion or other origins', () => {
		const resolve = vi.fn(() => destination);
		const { navigation } = fixture(resolve);
		navigation.prepare(from, new URL('#photo', to));
		navigation.prepare(from, new URL('https://other.invalid/'));
		fixture(resolve, undefined, true).navigation.prepare(from, to);
		expect(resolve).not.toHaveBeenCalled();
	});
});
