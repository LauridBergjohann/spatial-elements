import { expect, test } from 'vitest';
import { DetailStoryMotion, storyPosition } from './DetailStoryMotion.js';
import { storyEase, inverseStoryEase, storyEaseSpeed } from './detailStoryCurve.js';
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
	const next = motion.advance({ ...frame(240), nativeScrollY: 400, scrollSettled: false }, 16, 0.016, false);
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

test('assembly release begins only after the document finishes, then decelerates on its own path', () => {
	const motion = new DetailStoryMotion(); motion.advance(frame(400, 0), 0, 0.016, false);
	for (let time = 16; time <= 1000; time += 16) {
		const source = { ...frame(400 + 640 * time / 1000, time), nativeScrollY: 1040, scrollSettled: false };
		const result = motion.advance(source, time, 0.016, false);
		expect(result.story!.position).toBeCloseTo(storyPosition(source), 8);
		expect(result.story!.settling).toBe(false);
	}
	const values: number[] = [motion.value!.story!.position];
	for (let time = 1008; time <= 4000; time += 16) values.push(motion.advance(frame(1040), time, 0.016, false).story!.position);
	const travel = values.slice(1).map((value, i) => value - values[i]);
	expect(Math.max(...travel)).toBeLessThan(0.04);
	expect(values[20]).toBeLessThan(2);
	expect(values.at(-1)).toBe(2);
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

test('a pause in the middle finishes content, but stages the model toward its document destination', () => {
	for (const [start, end, station, offset] of [[400, 800, 2, 400], [1200, 800, 1, -400]]) {
		const motion = new DetailStoryMotion(); motion.advance(frame(start, 0), 0, 0.016, false);
		const result = run(motion, frame(end), 16, 5000);
		expect(result.story!.position).toBe(station);
		expect(result.assemblyPresentation?.progress ?? 0).toBe(station === 1 ? 1 : 0);
		expect(result.story!.opacity).toBe(1);
		expect(result.modelFrame!.top).toBeCloseTo(100 + offset);
		expect(result.documentScrollY).toBe(end);
		expect(motion.animating).toBe(false);
		// Further native travel consumes the staging offset without replaying a wipe.
		const continued = run(motion, frame(end + Math.sign(offset) * 80, 2), 5016, 10000);
		expect(continued.story!.position).toBe(station);
		expect(continued.modelFrame!.top).toBeCloseTo(100 + offset - Math.sign(offset) * 80);
		const before = continued.modelFrame!.top;
		const reverse = motion.advance(frame(end, 3), 10016, 0.016, false);
		// Reversal translates with the document immediately, while pose travel
		// starts from the displayed frame rather than jumping back to its station.
		expect((reverse.modelFrame!.top - before) * Math.sign(offset)).toBeGreaterThan(0);
		expect(Math.abs(reverse.modelFrame!.top - before)).toBeLessThanOrEqual(80);
	}
});

test('fast native travel skips obsolete intermediate poses and assembly content', () => {
	const motion = new DetailStoryMotion(); motion.advance(frame(0, 0), 0, 0.016, false);
	const values: DetailSectionFrame[] = [];
	for (let time = 16; time <= 3000; time += 16) values.push(motion.advance({ ...frame(Math.min(1200, time * 4)), nativeScrollY: 1200, scrollSettled: time >= 300 }, time, 0.016, false));
	expect(values.some(f => f.navigation && f.navigation.progress! > 0.1 && f.navigation.progress! < 0.9)).toBe(true);
	expect(values.every(f => f.story!.ownerId !== 'assembly')).toBe(true);
	expect(values.every(f => !f.assemblyPresentation)).toBe(true);
	expect(values.at(-1)!.story!.position).toBe(2);
	expect(motion.animating).toBe(false);
});

test('a fast gesture targets the actual fractional destination and retargets from the visible image', () => {
	const motion = new DetailStoryMotion(); motion.advance(frame(0, 0), 0, 0.016, false);
	const first = motion.advance({ ...frame(300), nativeScrollY: 800, scrollSettled: false }, 16, 0.016, false);
	expect(first.navigation?.toY).toBe(800);
	const next = motion.advance({ ...frame(600, 2), nativeScrollY: 850, scrollSettled: false }, 32, 0.016, false);
	expect(next.navigation!.token).not.toBe(first.navigation!.token);
	expect(next.story!.position).toBeGreaterThan(first.story!.position);
	const rest = run(motion, frame(850, 2), 48, 5000);
	expect(rest.story!.position).toBe(2);
	expect(rest.assemblyPresentation).toBeUndefined();
	expect(rest.modelFrame!.top).toBeCloseTo(450);
	expect(motion.animating).toBe(false);
});

test('repeated coarse wheel retargets and reversals retain the displayed owner, not a skipped assembly', () => {
	for (const visible of [true, false]) {
		const source = (y: number, intent: number, nativeScrollY = y): DetailSectionFrame => ({
			...frame(y, intent), nativeScrollY, scrollSettled: false,
			anchors: ['overview', 'feature-1', 'assembly', 'inspection', 'feature-4', 'feature-5'].map((id, i) => ({
				id, scrollY: i * 1000, ...(visible ? {} : { top: 10000, bottom: 10800 }),
				modelFrame: { left: i * 100, top: 100, width: 800, height: 800 }
			})),
			callouts: [{ id: 'feature-1' }, { id: 'assembly', assembly: { selectedStep: 3 } },
				{ id: 'inspection', inspection: {} }, { id: 'feature-4' }, { id: 'feature-5' }] as SpatialSplitRegistration[]
		});
		const motion = new DetailStoryMotion();
		motion.advance(source(1000, 0), 0, 0.016, false);
		for (const [time, y, destination] of [[16, 2000, 4400], [32, 2300, 4900], [48, 2600, 5000], [64, 2500, 0]]) {
			const result = motion.advance(source(y, time, destination), time, 0.016, false);
			expect(result.story!.from).toBe(1);
			expect(result.story!.ownerId).toBe(visible ? 'feature-1' : undefined);
			expect(result.assembly).toBeUndefined();
			expect(result.assemblyPresentation).toBeUndefined();
		}
		// Model contact during the direct journey must choose its displayed source,
		// not whichever skipped index the interpolation coordinate passed through.
		motion.takeManual();
		const rest = run(motion, source(2500, 64, 0), 80, 4080);
		expect(rest.story!.position).toBe(1);
		expect(rest.assembly).toBeUndefined();
	}
});

test('an anchor link interrupting a direct jump keeps its actual source owner', () => {
	const source = (y: number, intent: number) => {
		const f = frame(y, intent);
		f.anchors = f.anchors.map(anchor => ({ ...anchor, top: undefined, bottom: undefined }));
		return f;
	};
	const motion = new DetailStoryMotion();
	motion.advance(source(0, 0), 0, 0.016, false);
	const direct = motion.advance({ ...source(600, 1), nativeScrollY: 2000, scrollSettled: false }, 16, 0.016, false);
	expect(direct.story!.position).toBeCloseTo(0.9);
	const interrupted = motion.advance({ ...source(620, 1),
		navigation: { token: 1, fromY: 600, toY: 1200, targetId: 'inspection' } }, 32, 0.016, false);
	expect(interrupted.story!.from).toBe(0);
	expect(interrupted.assembly).toBeUndefined();
	expect(interrupted.assemblyPresentation).toBeUndefined();
});

test('a busy renderer does not stretch story motion using the input-controls delta cap', () => {
	for (const interval of [16, 100, 200, 1000, 2000]) {
		const motion = new DetailStoryMotion(); motion.advance(frame(0, 0), 0, 0.016, false);
		motion.advance(frame(400), 16, 0.016, false);
		let result!: DetailSectionFrame;
		for (let time = 16 + interval; time <= 2016; time += interval)
			result = motion.advance(frame(400), time, Math.min(interval / 1000, 0.05), false);
		expect(result.story!.position).toBeGreaterThan(0.998);
		for (let time = 2016 + interval; time <= 4016; time += interval)
			result = motion.advance(frame(400), time, Math.min(interval / 1000, 0.05), false);
		expect(result.story!.position).toBe(1);
		expect(motion.animating).toBe(false);
	}
});

test('scrolling back through a hero hold releases a zoomed assembly reached by an anchor link', () => {
	const motion = new DetailStoryMotion(); motion.advance(frame(0, 0), 0, 0.016, false);
	const link = frame(0); link.navigation = { token: 1, fromY: 0, toY: 0, targetId: 'assembly' };
	expect(run(motion, link).story!.position).toBe(1);
	run(motion, frame(20, 2), 3032, 6048);
	motion.takeManual();
	expect(run(motion, frame(20, 2), 6064, 9080).story!.position).toBe(1);
	const hero = run(motion, frame(0, 3), 9096, 12112);
	expect(hero.story!.position).toBe(0);
	expect(hero.assemblyPresentation?.progress ?? 0).toBe(0);
});

test('release follows one continuous curve and all spatial components finish on the same frame', () => {
	for (const direction of [-1, 1]) {
		const motion = new DetailStoryMotion();
		const source = (y: number, intent: number) => {
			const f = frame(y, intent);
			// A hold before inspection used to add a second vertical movement at
			// the exact assembly endpoint, after the horizontal movement had ended.
			f.anchors[2].transitionStart = 900;
			f.anchors[1].bottom = 1500;
			return f;
		};
		const start = direction < 0 ? 1200 : 900;
		motion.advance(source(start, 0), 0, 0.016, false);
		let previous!: DetailSectionFrame;
		for (let time = 16; time <= 960; time += 16) previous = motion.advance(source(start + direction * 150 * time / 960, time), time, 0.016, false);
		const states = [previous];
		for (let time = 976; time <= 4960; time += 16) states.push(motion.advance(source(1050, 960), time, 0.016, false));
		const settled = states.findIndex(s => s.story!.position === (direction < 0 ? 1 : 2));
		expect(settled).toBeGreaterThan(85); // A substantial release is at least 1.4s.
		expect(settled).toBeLessThan(150);
		const end = states[settled].modelFrame!;
		for (const state of states.slice(settled)) expect(state.modelFrame).toEqual(end);
		const steps = states.slice(1).map((s, i) => ({
			x: s.modelFrame!.left - states[i].modelFrame!.left,
			y: s.modelFrame!.top - states[i].modelFrame!.top
		}));
		// No direction reversal, stop/restart or sharp change of tangent at release.
		expect(steps.every(s => s.x * direction >= -1e-8 && s.y * direction >= -1e-8)).toBe(true);
		for (let i = 1; i < settled; i++) expect(Math.hypot(steps[i].x - steps[i - 1].x, steps[i].y - steps[i - 1].y)).toBeLessThan(0.7);
		expect(states[settled].story!.opacity).toBe(1);
		expect(states[settled].assemblyPresentation?.progress ?? 0).toBe(direction < 0 ? 1 : 0);
		expect(motion.animating).toBe(false);
	}
});

test('document movement is applied in the same frame, both during and after continuation', () => {
	for (const direction of [-1, 1]) for (const pause of [700, 3000]) {
		const a = new DetailStoryMotion(), b = new DetailStoryMotion();
		for (const m of [a, b]) {
			m.advance(frame(direction < 0 ? 1200 : 400, 0), 0, 0.016, false);
			run(m, frame(800, 1), 16, pause);
		}
		const baseline = a.advance(frame(800, 1), pause + 16, 0.016, false);
		const scrolled = b.advance(frame(800 + direction * 80, 2), pause + 16, 0.016, false);
		expect(scrolled.modelFrame!.top - baseline.modelFrame!.top).toBeCloseTo(-direction * 80, 8);
		expect(scrolled.modelFrame!.left).toBeCloseTo(baseline.modelFrame!.left, 8);
		expect(scrolled.assemblyPresentation).toEqual(baseline.assemblyPresentation);
	}
});

test('resuming through the destination releases its document attachment without retaining an offset', () => {
	for (const direction of [-1, 1]) for (const pause of [200, 1000, 3000]) {
		const motion = new DetailStoryMotion();
		const destination = direction < 0 ? 400 : 1200;
		motion.advance(frame(direction < 0 ? 1200 : 400, 0), 0, 0.016, false);
		run(motion, frame(800, 1), 16, pause);
		const result = run(motion, frame(destination, 2), pause + 16, pause + 4016);
		expect(result.story!.position).toBe(direction < 0 ? 1 : 2);
		expect(result.modelFrame).toEqual(result.anchors[direction < 0 ? 1 : 2].modelFrame);
		expect(motion.animating).toBe(false);
	}
});

test('scrolling to inspection interrupts manual content completion after zooming near assembly', () => {
	const motion = new DetailStoryMotion();
	motion.advance(frame(400, 0), 0, 0.016, false);
	run(motion, frame(496, 1), 16, 1800);
	motion.takeManual();
	motion.advance(frame(496, 1), 1816, 0.016, false);
	expect(run(motion, frame(1200, 2), 1832, 5832).story!.position).toBe(2);
});

test('keyboard and wheel frames share the document clock with no late camera tail', () => {
	const motion = new DetailStoryMotion();
	motion.advance(frame(400, 0), 0, 0.001, false);
	for (const [time, y] of [[16, 520], [32, 700], [48, 930], [64, 1100], [80, 1200]]) {
		const source = { ...frame(y), nativeScrollY: 1200, scrollSettled: y === 1200 };
		const result = motion.advance(source, time, 0.016, false);
		expect(result.story!.position).toBe(storyPosition(source));
		expect(result.modelFrame!.left).toBeCloseTo(100 + 100 * storyEase((y - 400) / 800));
	}
	expect(motion.advance(frame(1200), 96, 0.016, false).story!.position).toBe(2);
	expect(motion.animating).toBe(false);
});

test('station curve retains motion at the edges and has an accurate inverse for assembly continuation', () => {
	for (let i = 0; i <= 100; i++) {
		const t = i / 100;
		expect(storyEaseSpeed(t)).toBeGreaterThanOrEqual(0.3);
		expect(storyEaseSpeed(t)).toBeLessThanOrEqual(1.35);
		expect(inverseStoryEase(storyEase(t))).toBeCloseTo(t, 10);
	}
});

test('a direct fractional feature jump hands off its frame and emphasis without a correction', () => {
	for (const [start, end] of [[0, 1560], [2000, 160]]) {
		const source = (y: number, intent: number) => {
			const value = frame(y, intent);
			value.callouts = value.callouts!.map(section => ({ ...section, assembly: undefined }));
			return value;
		};
		const motion = new DetailStoryMotion();
		motion.advance(source(start, 0), 0, 0.016, false);
		motion.advance({ ...source((start + end) / 2, 1), nativeScrollY: end, scrollSettled: false }, 16, 0.016, false);
		const arrival = motion.advance(source(end, 1), 32, 0.016, false);
		const rest = motion.advance(source(end, 1), 48, 0.016, false);
		expect(rest.story!.position).toBe(arrival.story!.position);
		expect(rest.modelFrame).toEqual(arrival.modelFrame);
		expect(rest.story!.opacity).toBeCloseTo(arrival.story!.opacity, 8);
	}
});

test('only transitions touching assembly complete on release, including fast native travel', () => {
	for (const kind of ['feature', 'inspection']) for (const [start, end] of [[0, 320], [400, 160], [400, 800], [1200, 800], [0, 1600], [2000, 800]]) {
		const source = (y: number, intent: number) => {
			const f = frame(y, intent);
			f.callouts = f.callouts!.map(s => ({ ...s, assembly: undefined, inspection: kind === 'inspection' ? {} : undefined })) as SpatialSplitRegistration[];
			return f;
		};
		const motion = new DetailStoryMotion();
		motion.advance(source(start, 0), 0, 0.016, false);
		const rest = run(motion, source(end, 1), 16, 6000);
		const expected = new DetailStoryMotion().advance(source(end, 1), 0, 0.016, false);
		expect(rest.story!.position).toBe(expected.story!.position);
		expect(rest.modelFrame).toEqual(expected.modelFrame);
		expect(rest.story!.settling).toBe(false);
	}
	// An assembly elsewhere on the page must not enable completion on this leg.
	for (const start of [1200, 2000]) {
		const motion = new DetailStoryMotion();
		motion.advance(frame(start, 0), 0, 0.016, false);
		const rest = run(motion, frame(1600, 1));
		expect(rest.story!.position).toBe(2.5);
		expect(rest.story!.settling).toBe(false);
	}
});

test('upward assembly release attaches to the transition boundary, not the beginning of a long hold', () => {
	for (const station of [0, 1]) {
		const source = (y: number, intent: number) => {
			const f = frame(y, intent);
			f.anchors[station + 1].transitionStart = station === 0 ? 300 : 1000;
			if (station === 1) f.anchors[1].bottom = 1500;
			return f;
		};
		const boundary = station === 0 ? 300 : 1000;
		const end = station === 0 ? 320 : 1060;
		const motion = new DetailStoryMotion();
		motion.advance(source(station === 0 ? 400 : 1200, 0), 0, 0.016, false);
		let result = run(motion, source(end, 1), 16, 4000);
		expect(result.story!.position).toBe(station);
		expect(result.modelFrame!.top).toBeCloseTo(100 + boundary - end);
		// Small document ticks cross the hold boundary without a correction jump.
		let time = 4016, previous = result;
		for (let y = end - 2; y >= boundary - 20; y -= 2) {
			result = motion.advance(source(y, time), time, 0.016, false);
			expect(Math.abs(result.modelFrame!.top - previous.modelFrame!.top)).toBeLessThan(3);
			previous = result; time += 16;
		}
		result = run(motion, source(0, time), time + 16, time + 5000);
		expect(result.story!.position).toBe(0);
		expect(result.modelFrame).toEqual(result.anchors[0].modelFrame);
	}
});

test('pause, reverse and resume across assembly boundaries never leave a stranded framing offset', () => {
	for (const pause of [200, 3000]) for (const boundary of [300, 1200]) for (const direction of [-1, 1]) {
		const source = (y: number, intent: number) => {
			const f = frame(y, intent);
			f.anchors[1].transitionStart = 300;
			return f;
		};
		const motion = new DetailStoryMotion();
		const start = boundary === 300 ? (direction < 0 ? 400 : 300) : (direction < 0 ? 1200 : 400);
		const middle = boundary === 300 ? (direction < 0 ? 320 : 380) : 800;
		motion.advance(source(start, 0), 0, 0.016, false);
		run(motion, source(middle, 1), 16, pause);
		let time = pause + 16;
		for (const end of [middle - direction * 30, middle + direction * 40, 0, 400, 1200, 0]) {
			const result = run(motion, source(end, time), time, time + 5000);
			if ([0, 400, 1200].includes(end)) {
				const index = end === 0 ? 0 : end === 400 ? 1 : 2;
				expect(result.story!.position).toBe(index);
				expect(result.modelFrame, JSON.stringify({ pause, boundary, direction, end })).toEqual(result.anchors[index].modelFrame);
			}
			time += 5016;
		}
	}
});
