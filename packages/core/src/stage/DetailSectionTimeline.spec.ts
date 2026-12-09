import { expect, test } from 'vitest';
import { Vector3 } from 'three';
import { DetailSectionTimeline, detailSectionSegment, interpolateDetailPose } from './DetailSectionTimeline.js';
import type { DetailSectionFrame } from '../spatial-element/spatialSplitSection.js';
import { storyEase } from './detailStoryCurve.js';

const pose = (distance: number) => ({ target: new Vector3(distance, 0, 0), direction: new Vector3(0, 0, 1), distance });
const anchors = [0, 1000, 3000, 3200].map((scrollY, i) => ({ scrollY, pose: pose(i + 1) }));
const frame = (scrollY: number, scrollIntent = 0): DetailSectionFrame => ({ scrollY, nativeScrollY: scrollY, scrollIntent, activeId: 'test', readingHeight: 800, anchors: [] });

test('zoom handoff consumes document travel even while the story holds the final anchor', () => {
	const timeline = new DetailSectionTimeline();
	timeline.sample({ ...frame(3200), documentScrollY: 4000 }, anchors, pose(4), 0);
	timeline.takeManual(0);
	timeline.sample({ ...frame(3200), documentScrollY: 4000 }, anchors, pose(2), 1);
	const start = timeline.sample({ ...frame(3200, 1), documentScrollY: 4160 }, anchors, pose(2), 1)!;
	expect(start.uiFocus).toBeLessThan(1);
	const end = timeline.sample({ ...frame(3200, 2), documentScrollY: 4320 }, anchors, start.pose, start.uiFocus)!;
	expect(end.uiFocus).toBe(0);
	expect(timeline.sample({ ...frame(3200, 3), documentScrollY: 4000 }, anchors, end.pose, 0)!.uiFocus).toBe(0);
});

test('scroll position determines reversible transitions with continuous centre-to-centre travel and an exact last pose', () => {
	const timeline = new DetailSectionTimeline();
	const at = (y: number) => timeline.sample(frame(y), anchors, pose(1), 0)!.pose;
	expect(at(1500).distance).toBeGreaterThan(2);
	expect(at(1500).distance).toBeLessThan(3);
	expect(at(1000).distance).toBe(2);
	expect(at(1001).distance).toBeGreaterThan(2);
	const midpoint = at(900);
	expect(midpoint.distance).toBeGreaterThan(1);
	expect(midpoint.distance).toBeLessThan(2);
	expect(at(900)).toEqual(midpoint);
	at(3000); expect(at(900)).toEqual(midpoint);
	expect(at(5000).distance).toBe(4);
	expect(at(0).distance).toBe(1);
});

test('manual takeover survives unchanged scroll, layout and render frames; resumes once from the visible pose', () => {
	const timeline = new DetailSectionTimeline();
	timeline.sample(frame(1500), anchors, pose(2), 0);
	timeline.takeManual(0);
	expect(timeline.sample(frame(1500), anchors, pose(0.5), 1)).toBeUndefined();
	expect(timeline.sample({ ...frame(1500), readingHeight: 600 }, anchors, pose(0.5), 1)).toBeUndefined();
	const first = timeline.sample(frame(1501, 1), anchors, pose(0.5), 1)!;
	expect(first.pose.distance).toBeCloseTo(0.5, 2);
	const middle = timeline.sample(frame(2000, 2), anchors, first.pose, first.uiFocus)!;
	expect(middle.uiFocus).toBe(0); // Context returns before a distant next anchor.
	const returned = { ...pose(0.5), distance: 1 };
	expect(middle.pose).toEqual(interpolateDetailPose(returned, pose(3), storyEase(1 / 3)));
	expect(timeline.sample(frame(1500, 3), anchors, middle.pose, 0)!.pose).toEqual(returned);
	expect(timeline.sample(frame(1000, 4), anchors, middle.pose, 0)!.pose).toEqual(pose(2));
});

test('frame rate and event count cannot move the manual origin; a new manipulation replaces it', () => {
	const run = (steps: number[]) => {
		const t = new DetailSectionTimeline(); t.sample(frame(1200), anchors, pose(2), 0); t.takeManual(0);
		let visible = pose(0.3);
		for (const y of steps) visible = t.sample(frame(y, 1), anchors, visible, 0)!.pose;
		return { t, visible };
	};
	expect(run([1300, 1700, 2300]).visible).toEqual(run([2300]).visible);
	const { t } = run([2300]); t.takeManual(1);
	expect(t.sample(frame(2300, 1), anchors, pose(0.8), 0)).toBeUndefined();
	expect(t.sample(frame(2301, 2), anchors, pose(0.8), 0)!.pose.distance).toBeCloseTo(0.8, 2);
	expect(t.sample(frame(3200, 3), anchors, pose(0.8), 0)!.pose.distance).toBe(4);
	expect(t.sample(frame(3200, 3), anchors, pose(0.8), 0)!.pose.distance).toBe(4);
});


test('anchor navigation skips intermediate poses and starts at the visible manual pose', () => {
	const timeline = new DetailSectionTimeline();
	const visible = pose(0.5);
	timeline.takeManual(0);
	const navigation = { token: 1, fromY: 0, toY: 3200 };
	const at = (y: number) => timeline.sample({ ...frame(y, 1), navigation }, anchors, visible, 1)!;
	expect(at(0).pose).toEqual(visible);
	expect(at(1600).pose).toEqual(interpolateDetailPose(visible, pose(4), 0.5));
	expect(at(3200).pose.distance).toBe(4);
	expect(at(3200).uiFocus).toBe(0);
	expect(timeline.isManual).toBe(false);
	expect(timeline.sample(frame(3200, 1), anchors, pose(4), 0)!.pose.distance).toBe(4);
});

test('interrupting an anchor leg preserves its visible pose and resumes with the next scroll', () => {
	const timeline = new DetailSectionTimeline();
	const halfway = timeline.sample({ ...frame(1600, 1), navigation: { token: 1, fromY: 0, toY: 3200 } }, anchors, pose(1), 0)!;
	const cancelled = timeline.sample(frame(1600, 1), anchors, halfway.pose, 0)!;
	expect(cancelled.pose).toEqual(halfway.pose);
	expect(timeline.sample(frame(3000, 2), anchors, halfway.pose, 0)!.pose.distance).toBeCloseTo(3);
});

test('camera and framing use standard easeInOutCubic across the whole interval between section centres', () => {
	const expected = [0, 0.0625, 0.5, 0.9375, 1];
	const timeline = new DetailSectionTimeline();
	for (const [i, progress] of expected.entries()) {
		const y = 1000 + i * 500;
		const segment = detailSectionSegment(anchors, y);
		const framed = interpolateDetailPose(anchors[segment.from].pose, anchors[segment.to].pose, segment.progress);
		const camera = timeline.sample(frame(y), anchors, pose(1), 0)!.pose;
		expect(camera.distance).toBeCloseTo(interpolateDetailPose(pose(2), pose(3), progress).distance);
		expect(camera).toEqual(framed);
	}
	// Slow near the centre, with no plateau on either side of it.
	expect(detailSectionSegment(anchors, 1001).progress).toBeGreaterThan(0);
	expect(detailSectionSegment(anchors, 1001).progress).toBeLessThan(0.0005);
	expect(detailSectionSegment(anchors, 2999).progress).toBeLessThan(1);
});

const introAnchors = [
	{ scrollY: 0, pose: pose(1) },
	{ scrollY: 2000, transitionStart: 1000, pose: pose(2) },
	{ scrollY: 3000, pose: pose(3) }
];

test('the first feature approaches only after entering the reading region, including responsive framing', () => {
	const timeline = new DetailSectionTimeline();
	for (const y of [0, 500, 999, 1000]) {
		expect(timeline.sample(frame(y), introAnchors, pose(1), 0)!.pose).toEqual(pose(1));
		expect(detailSectionSegment(introAnchors, y).progress).toBe(0);
	}
	expect(detailSectionSegment(introAnchors, 1250).progress).toBe(0.0625);
	expect(timeline.sample(frame(1500), introAnchors, pose(1), 0)!.pose).toEqual(interpolateDetailPose(pose(1), pose(2), 0.5));
});

test('manual hero rotation and pan survive the introduction and blend directly into the first feature', () => {
	const timeline = new DetailSectionTimeline();
	const manual = { target: new Vector3(-3, 4, 2), direction: new Vector3(1, 0, 0), distance: 0.4 };
	timeline.sample(frame(200), introAnchors, pose(1), 0);
	timeline.takeManual(0);
	expect(timeline.sample(frame(200), introAnchors, manual, 0)).toBeUndefined();
	for (const y of [201, 800, 0, 1000]) {
		const sample = timeline.sample(frame(y, 1), introAnchors, manual, 0)!;
		expect(sample.pose).toEqual(manual);
		if (y >= 360) expect(sample.uiFocus).toBe(0);
	}
	const quarter = timeline.sample(frame(1250, 2), introAnchors, manual, 0)!;
	expect(quarter.pose).toEqual(interpolateDetailPose(manual, pose(2), 0.0625));
	expect(timeline.sample(frame(800, 3), introAnchors, quarter.pose, 0)!.pose).toEqual(manual);
	expect(timeline.sample(frame(1500, 4), introAnchors, manual, 0)!.pose).toEqual(interpolateDetailPose(manual, pose(2), 0.5));
	expect(timeline.sample(frame(2000, 5), introAnchors, manual, 0)!.pose).toEqual(pose(2));
	expect(timeline.sample(frame(2500, 6), introAnchors, pose(2), 0)!.pose).toEqual(interpolateDetailPose(pose(2), pose(3), 0.5));
});

test('manual input during the first approach resumes at that position, and short pages reach their clamped endpoint', () => {
	const timeline = new DetailSectionTimeline();
	timeline.sample(frame(1250), introAnchors, pose(1), 0);
	timeline.takeManual(0);
	expect(timeline.sample(frame(1625, 1), introAnchors, pose(0.5), 0)!.pose).toEqual(interpolateDetailPose(pose(0.5), pose(2), 0.5));
	const short = [introAnchors[0], { ...introAnchors[1], scrollY: 800 }];
	timeline.reset(); timeline.sample(frame(0), short, pose(1), 0); timeline.takeManual(0);
	expect(timeline.sample(frame(800, 1), short, pose(0.5), 0)!.pose).toEqual(pose(2));
});

test.each([0, 3200])('scroll consumes a close-up smoothly without restoring it on reverse at %i', y => {
	const timeline = new DetailSectionTimeline();
	const points = y === 0 ? [{ scrollY: 0, pose: pose(1) }] : anchors;
	const reference = y === 0 ? 1 : 4;
	const manual = { ...pose(0.1), distance: reference / 8 };
	timeline.sample(frame(y), points, pose(reference), 0);
	timeline.takeManual(0);
	timeline.sample(frame(y), points, manual, 1, reference);
	const sample = (scroll: number) => timeline.sample(frame(scroll, 1), points, manual, 1, reference)!;
	const first = sample(y + 1);
	expect(first.pose.distance).toBeCloseTo(manual.distance, 3);
	expect(first.uiFocus).toBeGreaterThan(0.99);
	const middle = sample(y + 160);
	expect(middle.pose.distance).toBeGreaterThan(first.pose.distance);
	expect(middle.pose.distance).toBeLessThan(reference);
	expect(middle.uiFocus).toBeCloseTo(0.5);
	const reverse = sample(y + 80);
	expect(reverse.pose.distance).toBeGreaterThan(middle.pose.distance);
	expect(reverse.uiFocus).toBeLessThan(middle.uiFocus);
	const returned = sample(y + 400);
	expect(returned.pose.distance).toBe(reference);
	expect(returned.uiFocus).toBe(0);
	expect(sample(y).pose).toEqual(returned.pose);
	expect(sample(y).uiFocus).toBe(0);
});

test('the final manual pan, rotation and slight zoom persist through following ordinary content', () => {
	const timeline = new DetailSectionTimeline();
	const manual = { target: new Vector3(3, 5, -2), direction: new Vector3(1, 0, 0), distance: 3.8 };
	timeline.sample(frame(3200), anchors, pose(4), 0); timeline.takeManual(0);
	timeline.sample(frame(3200), anchors, manual, 0.1, 4);
	for (const y of [3201, 3400, 5000, 3300, 3200]) {
		expect(timeline.sample(frame(y, 1), anchors, manual, 0.1, 4)!.pose).toEqual(manual);
	}
});

test('a manual final section does not return to its own centre before holding', () => {
	const timeline = new DetailSectionTimeline();
	const points = anchors.map((a, i) => ({ ...a, id: String(i) }));
	const at = (y: number, intent = 0) => ({ ...frame(y, intent), activeId: '3' });
	timeline.sample(at(3100), points, pose(4), 0); timeline.takeManual(0);
	for (const y of [3101, 3200, 3600, 3100]) {
		expect(timeline.sample(at(y, 1), points, pose(3.9), 0.1, 4)!.pose).toEqual(pose(3.9));
	}
});

test('the close-up handoff is independent of frame count and can be replaced by a new gesture', () => {
	const run = (positions: number[]) => {
		const t = new DetailSectionTimeline(); t.sample(frame(1500), anchors, pose(2), 0); t.takeManual(0);
		let result = { pose: pose(0.2), uiFocus: 1 };
		for (const y of positions) result = t.sample(frame(y, 1), anchors, result.pose, result.uiFocus, 2)!;
		return { t, result };
	};
	expect(run([1501, 1600, 1700]).result).toEqual(run([1700]).result);
	const { t } = run([1700]); t.takeManual(1);
	expect(t.sample(frame(1700, 1), anchors, pose(0.3), 1, 2)).toBeUndefined();
	expect(t.sample(frame(1701, 2), anchors, pose(0.3), 1, 2)!.pose.distance).toBeCloseTo(0.3, 3);
});
