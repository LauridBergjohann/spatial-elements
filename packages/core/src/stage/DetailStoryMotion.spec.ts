import { expect, test } from 'vitest';
import { DetailStoryMotion } from './DetailStoryMotion.js';
import type { DetailSectionFrame, SpatialSplitRegistration } from '../spatial-element/spatialSplitSection.js';

const frame = (y: number, intent = 1): DetailSectionFrame => ({
	scrollY: y, nativeScrollY: y, scrollIntent: intent, activeId: 'overview', readingHeight: 800, readingTop: 100, readingBottom: 900,
	anchors: [0, 400, 1200, 2000].map((scrollY, i) => ({ id: ['overview', 'assembly', 'inspection', 'feature'][i], scrollY,
		transitionStart: i === 1 ? 80 : undefined, top: scrollY + 100, bottom: scrollY + 900,
		modelFrame: { left: i * 100, top: 100, width: 800, height: 800 } })),
	callouts: [
		{ id: 'assembly', assembly: { selectedStep: 3 } }, { id: 'inspection', inspection: {} }, { id: 'feature' }
	] as SpatialSplitRegistration[]
});
function run(motion: DetailStoryMotion, source: DetailSectionFrame, start = 16, end = start + 3000, contact = false) {
	let result = source;
	for (let time = start; time <= end; time += 16) result = motion.advance(source, time, 0.016, false, contact);
	return result;
}

test('one wheel jump animates framing, pose coordinate, assembly state and controls on one clock', () => {
	const motion = new DetailStoryMotion();
	motion.advance(frame(0, 0), 0, 0.016, false);
	const next = motion.advance(frame(400), 16, 0.016, false);
	expect(next.story!.position).toBeGreaterThan(0);
	expect(next.story!.position).toBeLessThan(1);
	expect(next.assemblyPresentation!.progress).toBe(next.story!.progress);
	expect(next.modelFrame!.left).toBeCloseTo(100 * next.story!.progress);
	const rest = run(motion, frame(400));
	expect(rest.story!.ownerId).toBe('assembly'); expect(rest.story!.opacity).toBe(1);
	expect(rest.assemblyPresentation!.progress).toBe(1); expect(motion.animating).toBe(false);
});

test('stopping between visible sections settles in travel direction without moving the document', () => {
	const motion = new DetailStoryMotion();
	motion.advance(frame(400, 0), 0, 0.016, false);
	const rest = run(motion, frame(1040));
	expect(rest.story!.position).toBe(2); expect(rest.inspection).toBeDefined();
	expect(rest.documentScrollY).toBe(1040); expect(rest.nativeScrollY).toBe(1040);
	expect(rest.assemblyPresentation?.progress ?? 0).toBe(0);
	expect(motion.animating).toBe(false);
	// Resuming forward stays at the visible endpoint instead of returning to 1040.
	const resumed = motion.advance(frame(1050, 2), 3032, 0.016, false);
	expect(resumed.story!.position).toBe(2);
	const reverse = motion.advance(frame(1020, 3), 3048, 0.016, false);
	expect(reverse.story!.position).toBeGreaterThan(1.9);
	expect(reverse.story!.position).toBeLessThan(2);
	expect(run(motion, frame(560, 4), 3064).story!.position).toBe(1);
});

test('upward settling, contact suppression and reduced motion', () => {
	for (const mode of ['normal', 'contact', 'reduced']) {
		const motion = new DetailStoryMotion(); motion.advance(frame(1200, 0), 0, 0.016, false);
		let result!: DetailSectionFrame;
		for (let time = 16; time < 3000; time += 16) result = motion.advance(frame(560), time, 0.016, mode === 'reduced', mode === 'contact');
		expect(result.story!.position).toBe(mode === 'normal' ? 1 : 1.2);
	}
});

test('interaction freezes the current framing and resolves partial assembly content', () => {
	const motion = new DetailStoryMotion(); const partial = motion.advance(frame(850), 0, 0.016, false);
	motion.takeManual();
	const final = run(motion, frame(850));
	expect(final.story!.position).toBe(2);
	expect(final.modelFrame).toEqual(partial.modelFrame);
	expect(final.assemblyPresentation?.progress ?? 0).toBe(0);
});

test('a manually adjusted terminal framing never snaps back on later document scrolling', () => {
	const motion = new DetailStoryMotion(); const partial = motion.advance(frame(1800), 0, 0.016, false);
	motion.takeManual();
	run(motion, frame(1800));
	const resumed = run(motion, frame(2200, 2), 3032, 6048);
	expect(resumed.modelFrame).toEqual(partial.modelFrame);
	expect(resumed.story!.position).toBe(3);
});

test('hero hold, expanded inventory hold and final pose remain stable', () => {
	const motion = new DetailStoryMotion(); motion.advance(frame(0, 0), 0, 0.016, false);
	expect(run(motion, frame(70)).story!.position).toBe(0);
	const expanded = frame(1700, 2); expanded.anchors[3].transitionStart = 1800;
	expect(run(motion, expanded, 3032, 6048).story!.position).toBe(2);
	expect(run(motion, frame(3000, 3), 6064, 9080).story!.position).toBe(3);
	expect(motion.animating).toBe(false);
});

test('anchor navigation skips intermediate owners and completes after the native navigation ends', () => {
	const motion = new DetailStoryMotion(); motion.advance(frame(0, 0), 0, 0.016, false);
	const source = frame(1000); source.navigation = { token: 1, fromY: 0, toY: 2000, targetId: 'feature' };
	for (let time = 16; time < 150; time += 16) {
		const next = motion.advance(source, time, 0.016, false);
		expect(next.story!.ownerId === undefined || next.story!.ownerId === 'feature').toBe(true);
		expect(next.assemblyPresentation).toBeUndefined();
	}
	source.scrollY = source.nativeScrollY = 2000; source.scrollIntent++;
	motion.advance(source, 160, 0.016, false);
	source.navigation = undefined;
	const final = run(motion, source, 176);
	expect(final.story!.position).toBe(3); expect(final.story!.ownerId).toBe('feature');
	expect(motion.animating).toBe(false);
});

test('settling cannot pull an offscreen destination into the story', () => {
	const motion = new DetailStoryMotion(); motion.advance(frame(400, 0), 0, 0.016, false);
	const distant = frame(550); distant.anchors[2].top = 2000; distant.anchors[2].bottom = 2800;
	expect(run(motion, distant).story!.position).toBe(1.1875);
});

test('one wheel tick cannot acquire the next or previous section merely because its edge is visible', () => {
	for (const [start, end] of [[400, 500], [1200, 1100]]) {
		const motion = new DetailStoryMotion(); motion.advance(frame(start, 0), 0, 0.016, false);
		const rest = run(motion, frame(end));
		expect(rest.story!.position).toBe((end - 400) / 800 + 1);
		expect(rest.story!.ownerId).toBe(start === 400 ? 'assembly' : 'inspection');
		expect(rest.story!.settling).toBe(false);
	}
	const motion = new DetailStoryMotion(); motion.advance(frame(400, 0), 0, 0.016, false);
	const edge = frame(1040); edge.anchors[2].top = 1800; edge.anchors[2].bottom = 2600;
	expect(run(motion, edge).story!.position).toBe(1.8);
});

test('a wheel transition and its completion have a continuous, long enough velocity profile', () => {
	const motion = new DetailStoryMotion(); motion.advance(frame(400, 0), 0, 0.016, false);
	const values: number[] = [1];
	for (let time = 16; time <= 1000; time += 16) values.push(motion.advance(frame(1040), time, 0.016, false).story!.position);
	const travel = values.slice(1).map((value, i) => value - values[i]);
	expect(values[6]).toBeLessThan(1.15);
	expect(values[20]).toBeLessThan(1.65);
	expect(Math.max(...travel)).toBeLessThan(0.04);
	// No stop/restart between the scroll-follow movement and completion.
	expect(travel.slice(3, 35).every(step => step > 0.001)).toBe(true);
	expect(run(motion, frame(1040), 1008).story!.position).toBe(2);
	expect(motion.animating).toBe(false);
});

test('pixel rounding near an endpoint finishes exactly so idle frames need no transition pass', () => {
	for (const start of [0, 1200]) for (const end of [399.6, 400.4]) {
		const motion = new DetailStoryMotion(); motion.advance(frame(start, 0), 0, 0.016, false);
		const rest = run(motion, frame(end));
		expect(rest.story!.position).toBe(1);
		expect(rest.assemblyPresentation!.progress).toBe(1);
		expect(motion.animating).toBe(false);
	}
});
