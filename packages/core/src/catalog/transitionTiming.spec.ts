import { expect, it } from 'vitest';
import { flightTiming, smoothFade, spatialMotion, motionInterval, heroJourneyTiming, transitionTiming } from './transitionTiming.js';
import { PreparationGate } from './PreparationGate.js';

it('accelerates shared heroes through the middle and settles symmetrically in 900 ms', () => {
	expect(heroJourneyTiming(0)).toEqual({ progress: 0, motion: 0, reveal: 0 });
	expect(heroJourneyTiming(450)).toEqual({ progress: 0.5, motion: 0.5, reveal: 0.5 });
	// At Bézier parameter 1/4 the time coordinate is 19/64 and the pose is 5/32.
	expect(heroJourneyTiming(900 * 19 / 64).motion).toBeCloseTo(5 / 32, 7);
	for (let ms = 0; ms <= 900; ms += 15) {
		const { motion, reveal } = heroJourneyTiming(ms);
		const reverse = heroJourneyTiming(900 - ms);
		expect(motion + reverse.motion).toBeCloseTo(1, 8);
		expect(reveal + reverse.reveal).toBeCloseTo(1, 8);
	}
});

it('keeps the reveal and motion monotonic across missed frames and a prepared first paint', () => {
	expect(heroJourneyTiming(0, true).motion).toBeGreaterThan(0);
	for (const prepared of [false, true]) {
		let last = heroJourneyTiming(0, prepared);
		for (const ms of [16, 120, 346, 603, 822, 899, 900]) {
			const sample = heroJourneyTiming(ms, prepared);
			expect(sample.motion).toBeGreaterThan(last.motion);
			expect(sample.reveal).toBeGreaterThan(last.reveal);
			last = sample;
		}
		expect(last).toEqual({ progress: 1, motion: 1, reveal: 1 });
		expect(heroJourneyTiming(1150, prepared)).toEqual(last);
	}
});

it('reveals a prepared background during motion even while High is unavailable', () => {
	let previous = 0;
	for (let time = 0; time <= 1200; time += 10) {
		const timing = transitionTiming(time, 'asynchronous', true);
		expect(timing.background).toBe(transitionTiming(time, 'synchronous').background);
		expect(timing.background).toBeGreaterThanOrEqual(previous);
		if (time < 400) expect(timing.geometry).toBe(0);
		if (time >= 400) expect(timing.background).toBe(1);
		previous = timing.background;
	}
});

it('shares the complete motion path while keeping unprepared reveals behind the final pose', () => {
	expect(transitionTiming(200, 'synchronous').motion).toBe(0.75);
	for (const time of [0, 70, 140, 250, 399]) {
		const warm = transitionTiming(time, 'synchronous');
		const cold = transitionTiming(time, 'asynchronous');
		expect(cold.motion).toBe(warm.motion);
		expect([cold.enter, cold.background, cold.geometry]).toEqual([0, 0, 0]);
	}
	for (const [time, expected] of [
		[0, 0],
		[100, 0.1464466094],
		[200, 0.5],
		[300, 0.8535533906]
	]) {
		const warm = transitionTiming(time, 'synchronous');
		expect(warm.enter).toBeCloseTo(expected, 8);
		expect(warm.background).toBe(warm.enter);
		expect(warm.geometry).toBe(warm.enter);
		expect(warm.complete).toBe(false);
	}
	expect(transitionTiming(400, 'synchronous')).toMatchObject({
		motion: 1,
		enter: 1,
		geometry: 1,
		complete: true
	});
	for (const [time, expected] of [
		[400, 0],
		[475, 0.1464466094],
		[550, 0.5],
		[625, 0.8535533906]
	]) {
		const cold = transitionTiming(time, 'asynchronous');
		expect(cold.motion).toBe(1);
		expect(cold.enter).toBeCloseTo(expected, 8);
		expect(cold.background).toBe(cold.enter);
		expect(cold.geometry).toBe(cold.enter);
		expect(cold.complete).toBe(false);
	}
	expect(transitionTiming(700, 'asynchronous')).toMatchObject({
		enter: 1,
		background: 1,
		geometry: 1,
		complete: true
	});
});

it('does not resume expensive work until motion releases it and discards cancelled waiters', async () => {
	const gate = new PreparationGate();
	gate.setPaused(true);
	const controller = new AbortController();
	const cancelled = gate.wait(controller.signal);
	const rejected = expect(cancelled).rejects.toMatchObject({ name: 'AbortError' });
	let applied = false;
	const active = gate.wait().then(() => {
		applied = true;
	});
	controller.abort();
	await rejected;
	await Promise.resolve();
	expect(applied).toBe(false);
	gate.setPaused(false);
	await active;
	expect(applied).toBe(true);
});

it('reverses nominal time before easing and keeps the HTML overlap in both directions', () => {
	const { hero, panel, photo } = spatialMotion;
	for (const duration of [hero.duration, photo.duration]) {
		for (const t of [0, 0.08, 0.32, 0.57, 0.715, 0.86, 1]) {
			const back = flightTiming((1 - t) * duration, duration, true);
			expect(back.motion).toBeCloseTo(heroJourneyTiming(t * 900).motion, 9);
			expect(back.time).toBeCloseTo(t);
		}
	}
	expect(smoothFade(0.57, panel.crossfade)).toBe(0);
	expect(smoothFade(0.715, panel.crossfade)).toBeCloseTo(0.5);
	expect(smoothFade(0.86, panel.crossfade)).toBe(1);
	expect(motionInterval(0.5, photo.copy)).toBeCloseTo(0.5);
	expect(flightTiming(1, 0, true).motion).toBe(0);
});

it('keeps the tray visible at departure and fades it continuously before landing', () => {
	const { tray } = spatialMotion.environment;
	expect(smoothFade(0.08, tray)).toBe(0);
	expect(smoothFade(0.47, tray)).toBeCloseTo(0.5);
	expect(smoothFade(0.86, tray)).toBe(1);
	expect(spatialMotion.panel.rewind(250)).toBe(200);
	expect(spatialMotion.panel.rewind(2000)).toBe(360);
});
