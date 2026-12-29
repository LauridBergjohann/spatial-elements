import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { HeroHighlight, heroSensorTarget } from './HeroHighlight.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function setup() {
	const frame = { progress: 0, reducedMotion: false };
	const invalidate = vi.fn();
	const sweep = new HeroHighlight(
		() => frame,
		invalidate,
		() => [2, 0, 1]
	);
	return { frame, invalidate, sweep };
}

it('consumes repeated ready signals once and staggers the projected order', () => {
	const { sweep, frame } = setup();
	sweep.present(true);
	vi.advanceTimersByTime(499);
	sweep.present(true);
	expect(sweep.active).toBe(false);
	vi.advanceTimersByTime(1);
	expect(sweep.starts).toBe(1);
	expect(sweep.sample(2, 550, 0)?.phase).toBeCloseTo(50 / 900);
	expect(sweep.sample(0, 550, 0)).toBeUndefined();
	expect(sweep.sample(1, 1150, 0)?.phase).toBe(0.5);
	for (let t = 550; t <= 1600; t += 50) sweep.tick(frame, t);
	expect(sweep.active).toBe(false);
	sweep.present(true);
	vi.advanceTimersByTime(2000);
	expect(sweep.starts).toBe(1);
});
it('staggers native surfaces with models and clears them on expiry or cancellation', () => {
	const frame = { progress: 0, reducedMotion: false };
	const attributes = new Set<string>();
	const style = new Map<string, string>();
	const surface = {
		offsetWidth: 540, offsetHeight: 366,
		toggleAttribute: (name: string) => attributes.add(name),
		hasAttribute: (name: string) => attributes.has(name),
		removeAttribute: (name: string) => attributes.delete(name),
		style: { setProperty: style.set.bind(style), removeProperty: style.delete.bind(style) }
	} as unknown as HTMLElement;
	const sweep = new HeroHighlight(() => frame, () => {}, () => [2, surface, 1]);
	sweep.play();
	sweep.tick(frame, 70);
	expect(attributes.size).toBe(0);
	for (let t = 140; t < 1050; t += 70) {
		sweep.tick(frame, t);
		expect(attributes.has('data-surface-scan')).toBe(true);
		expect(Number(style.get('--scan-phase'))).toBeCloseTo((t - 100) / 900);
		expect(parseFloat(style.get('--scan-unit')!)).toBeCloseTo(100 / (1 + Math.tan(Math.PI / 18) * 540 / 366));
	}
	sweep.tick(frame, 1050);
	expect(attributes.size).toBe(0);
	expect(style.size).toBe(0);
	frame.reducedMotion = true;
	sweep.play();
	sweep.tick(frame, performance.now());
	expect(style.get('--surface-scan')).toBe('65.0%');
	expect(style.has('--scan-phase')).toBe(false);
	sweep.cancel();
	expect(attributes.size).toBe(0);
	expect(style.size).toBe(0);
});

it('keeps the first band on screen when the first GPU frame arrives late', () => {
	const { sweep, frame } = setup();
	sweep.play();
	sweep.tick(frame, 1500);
	expect(sweep.sample(2, 1500, 0)?.phase).toBeLessThan(0.1);
	expect(sweep.active).toBe(true);
});

it('replaces pending and running hints, then cancels on navigation or suspension', () => {
	const { sweep } = setup();
	sweep.present(true);
	sweep.play();
	vi.advanceTimersByTime(200);
	sweep.play();
	expect(sweep.sample(2, 200, 0)?.phase).toBe(0);
	vi.advanceTimersByTime(500);
	expect(sweep.starts).toBe(2);
	sweep.cancel();
	sweep.present(true);
	expect(sweep.pending).toBe(false);
	expect(sweep.active).toBe(false);
	expect(vi.getTimerCount()).toBe(0);
});
it('does not defer an ineligible automatic hint until returning to the top', () => {
	for (const option of [true, { autoStart: false }]) {
		const { sweep, frame } = setup();
		frame.progress = option === true ? 0.12 : 0;
		sweep.present(option);
		frame.progress = 0;
		sweep.present(option);
		vi.advanceTimersByTime(600);
		expect(sweep.starts).toBe(0);
	}
});
it('discards the delay while scrolling and fades an ongoing sweep before the cutoff', () => {
	const { sweep, frame } = setup();
	sweep.present(true);
	frame.progress = 0.01;
	sweep.tick(frame, 50);
	expect(sweep.pending).toBe(false);
	frame.progress = 0;
	sweep.play();
	frame.progress = 0.1;
	sweep.tick(frame, 300);
	expect(sweep.sample(2, 370, 0.1)?.opacity).toBeCloseTo(0.5);
	sweep.tick(frame, 440);
	expect(sweep.active).toBe(false);
	sweep.play();
	frame.progress = 0.4;
	sweep.tick(frame, 445);
	expect(sweep.active).toBe(false);
	sweep.play();
	expect(sweep.active).toBe(false);
});
it('keeps reduced motion static and repaints on expiry only', () => {
	const { sweep, frame, invalidate } = setup();
	frame.reducedMotion = true;
	sweep.present(true);
	expect(sweep.pending).toBe(false);
	sweep.play();
	invalidate.mockClear();
	vi.advanceTimersByTime(1500);
	sweep.tick(frame, performance.now());
	expect(sweep.sample(1, performance.now(), 0)).toEqual({ opacity: 0.65 });
	expect(invalidate).not.toHaveBeenCalled();
	vi.advanceTimersByTime(1400);
	expect(sweep.active).toBe(false);
	expect(invalidate).toHaveBeenCalledOnce();
});
it('amplifies intentional device tilt with a bounded camera offset', () => {
	expect(heroSensorTarget(2, 2)).toEqual([0.6, -0.6]);
	expect(heroSensorTarget(-2, -3)).toEqual([-0.6, 0.9]);
	expect(heroSensorTarget(12, 9)).toEqual([1.5, -1.5]);
	expect(heroSensorTarget(-12, -9)).toEqual([-1.5, 1.5]);
});
