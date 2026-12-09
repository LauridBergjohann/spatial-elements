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


test('camera pose and framing stop with the document while only Assembly content finishes', () => {
	for (const [start, end, content] of [[0, 336, 1], [400, 336, 0], [400, 560, 0], [1200, 560, 1]]) {
		const motion = new DetailStoryMotion();
		motion.advance(frame(start, 0), 0, 0.016, false);
		const first = motion.advance({ ...frame(end), scrollSettled: false }, 16, 0.016, false);
		expect(first.assemblyPresentation!.progress).toBeCloseTo(0.5);
		const values: DetailSectionFrame[] = [];
		for (let time = 32; time <= 1600; time += 16) values.push(motion.advance(frame(end), time, 0.016, false));
		for (const value of values) {
			expect(value.story!.position).toBe(storyPosition(frame(end)));
			expect(value.scrollY).toBe(end);
			expect(value.documentScrollY).toBe(end);
			expect(value.modelFrame).toEqual(first.modelFrame);
		}
		expect(values.some(value => value.story!.settling)).toBe(true);
		const last = values.at(-1)!;
		expect(last.assemblyPresentation!.progress).toBe(content);
		expect(last.story!.settling).toBe(false);
		expect(motion.animating).toBe(false);
	}
});

test('Assembly enters later and exits earlier without extending the pose timeline', () => {
	const at = (y: number) => new DetailStoryMotion().advance(frame(y), 0, 0.016, false);
	for (const y of [0, 200, 240, 272]) expect(at(y).assemblyPresentation?.progress ?? 0).toBe(0);
	expect(at(336).assemblyPresentation!.progress).toBeCloseTo(0.5);
	expect(at(400).assemblyPresentation!.progress).toBe(1);
	expect(at(560).assemblyPresentation!.progress).toBeCloseTo(0.5);
	for (const y of [720, 800, 1200]) expect(at(y).assemblyPresentation?.progress ?? 0).toBe(0);
	expect(at(240).story!.progress).toBe(0.5);
	expect(at(560).story!.progress).toBeCloseTo(0.032);
	// A pause before the fade window cannot pull an upcoming build into view.
	const motion = new DetailStoryMotion(); motion.advance(frame(0, 0), 0, 0.016, false);
	const rest = run(motion, frame(240));
	expect(rest.story!.position).toBe(0.5);
	expect(rest.assemblyPresentation!.progress).toBe(0);
	expect(motion.animating).toBe(false);
});

test('document animation owns the complete Assembly fade until its actual scroll target settles', () => {
	const motion = new DetailStoryMotion(); motion.advance(frame(0, 0), 0, 0.016, false);
	for (let time = 16; time <= 1000; time += 16) {
		const source = { ...frame(280 + 56 * time / 1000, 1), nativeScrollY: 336, scrollSettled: false };
		const result = motion.advance(source, time, 0.016, false);
		const fraction = (source.scrollY - 272) / 128;
		expect(result.assemblyPresentation!.progress).toBeCloseTo(storyEase(fraction), 10);
		expect(result.story!.settling).toBe(false);
		expect(result.modelFrame!.left).toBeCloseTo(100 * storyEase(storyPosition(source)));
	}
});

test('resuming or reversing during and after content completion never jumps framing or alpha', () => {
	for (const [start, stop] of [[0, 336], [400, 336], [400, 560], [1200, 560]]) {
		for (const pause of [200, 1500]) for (const direction of [-1, 1]) {
			const motion = new DetailStoryMotion(); motion.advance(frame(start, 0), 0, 0.016, false);
			let previous = run(motion, frame(stop, 1), 16, pause);
			for (let step = 1; step <= 16; step++) {
				const source = { ...frame(stop + direction * step, step + 1), scrollSettled: false };
				const result = motion.advance(source, pause + step * 16, 0.016, false);
				const canonical = new DetailStoryMotion().advance(source, 0, 0.016, false);
				expect(result.modelFrame).toEqual(canonical.modelFrame);
				expect(result.story!.position).toBe(storyPosition(source));
				expect(Math.abs(result.assemblyPresentation!.progress - previous.assemblyPresentation!.progress)).toBeLessThan(0.06);
				previous = result;
			}
			const rest = run(motion, frame(stop + direction * 16, 17), pause + 272, pause + 2000);
			expect([0, 1]).toContain(rest.assemblyPresentation!.progress);
			expect(motion.animating).toBe(false);
		}
	}
});

test('completed entry remains assembled when scrolling on, then exits on the other side', () => {
	const motion = new DetailStoryMotion(); motion.advance(frame(0, 0), 0, 0.016, false);
	expect(run(motion, frame(336)).assemblyPresentation!.progress).toBe(1);
	for (const y of [340, 370, 399, 400]) {
		const result = motion.advance({ ...frame(y, y), scrollSettled: false }, 3100 + y, 0.016, false);
		expect(result.assemblyPresentation!.progress).toBe(1);
	}
	const leaving = motion.advance({ ...frame(560, 560), scrollSettled: false }, 4000, 0.016, false);
	expect(leaving.assemblyPresentation!.progress).toBeCloseTo(0.5);
	expect(run(motion, frame(560, 560), 4016).assemblyPresentation!.progress).toBe(0);
});

test('last Assembly retains its state throughout following ordinary document content', () => {
	const source = (y: number, intent: number) => ({ ...frame(y, intent), anchors: frame(y).anchors.slice(0, 2) });
	const motion = new DetailStoryMotion(); motion.advance(source(0, 0), 0, 0.016, false);
	for (const y of [400, 500, 1400, 3000]) {
		const result = run(motion, source(y, y), y + 16, y + 1200);
		expect(result.assemblyPresentation!.progress).toBe(1);
		expect(result.modelFrame).toEqual(result.anchors[1].modelFrame);
	}
});

test('feature and inspection legs never acquire any post-scroll clock', () => {
	for (const kind of ['feature', 'inspection']) for (const [start, end] of [[0, 320], [400, 160], [400, 800], [1200, 800], [0, 1600], [2000, 800]]) {
		const source = (y: number, intent: number) => ({
			...frame(y, intent), callouts: frame(y).callouts!.map(s => ({ ...s, assembly: undefined,
				inspection: kind === 'inspection' ? {} : undefined })) as SpatialSplitRegistration[]
		});
		const motion = new DetailStoryMotion(); motion.advance(source(start, 0), 0, 0.016, false);
		const first = motion.advance(source(end, 1), 16, 0.016, false);
		const rest = run(motion, source(end, 1), 32);
		expect(rest.story!.position).toBe(storyPosition(source(end, 1)));
		expect(rest.modelFrame).toEqual(first.modelFrame);
		expect(rest.story!.settling).toBe(false);
		expect(motion.animating).toBe(false);
	}
});

test('reduced motion resolves only content and never rewrites pose or scroll position', () => {
	const motion = new DetailStoryMotion(); motion.advance(frame(0, 0), 0, 0.016, true);
	motion.advance(frame(336), 16, 0.016, true);
	const rest = motion.advance(frame(336), 80, 0.064, true);
	expect(rest.assemblyPresentation!.progress).toBe(1);
	expect(rest.story!.position).toBe(0.8);
	expect(rest.scrollY).toBe(336);
	expect(motion.animating).toBe(false);
});

test('restored partial Assembly content finishes its nearest endpoint until real input establishes direction', () => {
	for (const fraction of [0.4, 0.6]) {
		const motion = new DetailStoryMotion(), y = 272 + 128 * fraction;
		const first = motion.advance(frame(y), 0, 0.016, false);
		expect(first.assemblyPresentation!.progress).toBeCloseTo(storyEase(fraction));
		const rest = run(motion, frame(y), 16, 1600);
		expect(rest.assemblyPresentation!.progress).toBe(fraction > 0.5 ? 1 : 0);
		expect(rest.modelFrame).toEqual(first.modelFrame);
		expect(rest.story!.position).toBe(first.story!.position);
		expect(rest.scrollY).toBe(y);
		expect(motion.animating).toBe(false);
	}
	const motion = new DetailStoryMotion();
	motion.advance(frame(348.8, 0), 0, 0.016, false);
	const rest = run(motion, frame(347.8, 1), 16, 1600);
	// This value remains nearer assembled, but actual upward travel exits it.
	expect(rest.assemblyPresentation!.progress).toBe(0);
	expect(rest.story!.position).toBe(storyPosition(frame(347.8)));
});

test('standard easeInOutCubic has exact quarter points, zero endpoint speed and an analytic inverse', () => {
	expect([0, 0.25, 0.5, 0.75, 1].map(storyEase)).toEqual([0, 0.0625, 0.5, 0.9375, 1]);
	expect(storyEaseSpeed(0)).toBe(0); expect(storyEaseSpeed(1)).toBe(0); expect(storyEaseSpeed(0.5)).toBe(3);
	for (let i = 0; i <= 100; i++) expect(inverseStoryEase(storyEase(i / 100))).toBeCloseTo(i / 100, 10);
});

test('a manually adjusted terminal framing never snaps back on later document scrolling', () => {
	const motion = new DetailStoryMotion(); const partial = motion.advance(frame(1800), 0, 0.016, false);
	motion.takeManual();
	run(motion, frame(1800));
	const resumed = run(motion, frame(2200, 2), 3032, 6048);
	expect(resumed.modelFrame).toEqual(partial.modelFrame);
	expect(resumed.story!.position).toBe(3);
});

test('manual framing in a mobile document slot travels with the page before and after the last station', () => {
	const source = (y: number, intent: number): DetailSectionFrame => ({ ...frame(y, intent), documentStage: true,
		anchors: frame(y).anchors.map(anchor => ({ ...anchor,
			modelFrame: { ...anchor.modelFrame!, top: anchor.scrollY + 100 - y } })) });
	for (const start of [1200, 2000]) {
		const motion = new DetailStoryMotion();
		const initial = motion.advance(source(start, 0), 0, 0.016, false);
		motion.takeManual();
		for (const [time, y] of [[16, start + 40], [32, start + 100], [48, start + 60]]) {
			const result = motion.advance(source(y, time), time, 0.016, false);
			const origin = initial.modelFrame!.top + start - y;
			const blend = start === 2000 ? 0 : storyEase((y - start) / 800);
			const expected = origin + (2100 - y - origin) * blend;
			expect(result.modelFrame!.top).toBeCloseTo(expected, 10);
		}
	}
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

test('pausing never pulls an offscreen destination into the story', () => {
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

test('pixel rounding near an endpoint finishes exactly so idle frames need no transition pass', () => {
	for (const start of [0, 1200]) for (const end of [399.6, 400.4]) {
		const motion = new DetailStoryMotion(); motion.advance(frame(start, 0), 0, 0.016, false);
		const rest = run(motion, frame(end));
		expect(rest.story!.position).toBe(1);
		expect(rest.assemblyPresentation!.progress).toBe(1);
		expect(motion.animating).toBe(false);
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
	expect(rest.story!.position).toBe(storyPosition(frame(850)));
	expect(rest.assemblyPresentation?.progress ?? 0).toBe(0);
	expect(rest.modelFrame!.top).toBe(100);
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

test('resuming through a destination always uses its exact document framing', () => {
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
