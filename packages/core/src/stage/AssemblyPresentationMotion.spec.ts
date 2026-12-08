import { expect, test } from 'vitest';
import { AssemblyPresentationMotion } from './AssemblyPresentationMotion.js';
const target = { id: 'build', selectedStep: 3, progress: 1, side: 'enter' as const };

test('a discrete scroll jump renders intermediate frames and settles without new scroll events', () => {
	const motion = new AssemblyPresentationMotion();
	motion.update(undefined, 0, 0, false);
	const first = motion.update(target, 500, 1 / 60, false)!;
	expect(first.progress).toBeGreaterThan(0);
	expect(first.progress).toBeLessThan(0.3);
	expect(motion.animating).toBe(true);
	for (let i = 0; i < 60; i++) motion.update(target, 500, 1 / 60, false);
	expect(motion.value?.progress).toBe(1);
	expect(motion.animating).toBe(false);
});

test('an exit retains its selected build and wipe direction until the transition completes', () => {
	const motion = new AssemblyPresentationMotion();
	motion.update(target, 500, 0, false);
	expect(motion.update(undefined, 1200, 1 / 60, false)).toMatchObject({ selectedStep: 3, side: 'exit' });
	expect(motion.value!.progress).toBeGreaterThan(0.7);
	for (let i = 0; i < 60; i++) motion.update(undefined, 1200, 1 / 60, false);
	expect(motion.value).toBeUndefined();
	expect(motion.animating).toBe(false);
});

test('reversal retargets from the current blend without queuing a completed leg', () => {
	const motion = new AssemblyPresentationMotion();
	motion.update(undefined, 0, 0, false);
	const entering = motion.update(target, 500, 1 / 60, false)!.progress;
	const reversing = motion.update(undefined, 0, 1 / 60, false)!;
	expect(reversing.progress).toBeLessThan(entering);
	expect(reversing.progress).toBeGreaterThan(0);
	expect(reversing.side).toBe('enter');
});

test('precision follow is frame-rate independent', () => {
	const values = [30, 60, 120].map(fps => {
		const motion = new AssemblyPresentationMotion();
		motion.update(undefined, 0, 0, false);
		for (let i = 0; i < fps / 5; i++) motion.update(target, 500, 1 / fps, false);
		return motion.value!.progress;
	});
	expect(values[0]).toBeCloseTo(values[1], 8);
	expect(values[1]).toBeCloseTo(values[2], 8);
});

test('initial deep links and reduced motion use the exact target; reset releases the previous page', () => {
	const motion = new AssemblyPresentationMotion();
	expect(motion.update(target, 500, 0, false)?.progress).toBe(1);
	expect(motion.update(undefined, 0, 0, true)).toBeUndefined();
	expect(motion.update(target, 500, 0, true)?.progress).toBe(1);
	expect(motion.animating).toBe(false);
	motion.reset();
	expect(motion.value).toBeUndefined();
	expect(motion.update({ ...target, progress: 0.4 }, 300, 0, false)?.progress).toBe(0.4);
});
