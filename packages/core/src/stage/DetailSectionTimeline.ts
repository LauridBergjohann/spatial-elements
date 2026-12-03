import { MathUtils, Quaternion, Vector3 } from 'three';
import type { DetailSectionFrame } from '../spatial-element/spatialSplitSection.js';

/** Internal pose uses the existing camera target and FOV-independent distance. */
export interface DetailCameraPose { target: Vector3; direction: Vector3; distance: number }
export function interpolateDetailPose(a: DetailCameraPose, b: DetailCameraPose, t: number): DetailCameraPose {
	const rotation = new Quaternion().setFromUnitVectors(a.direction, b.direction);
	const direction = a.direction.clone().applyQuaternion(new Quaternion().slerp(rotation, t));
	return { target: a.target.clone().lerp(b.target, t), direction,
		distance: Math.exp(MathUtils.lerp(Math.log(a.distance), Math.log(b.distance), t)) };
}
type Anchor = { scrollY: number; transitionStart?: number; pose: DetailCameraPose };
/** Slow near each pose without introducing a stationary scroll interval. */
function easeDetailSectionProgress(progress: number) {
	const t = MathUtils.clamp(progress, 0, 1);
	return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
/** Shared segment for the camera and its responsive framing rectangle. */
export function detailSectionSegment(anchors: readonly { scrollY: number; transitionStart?: number }[], y: number) {
	const next = anchors.findIndex(a => a.scrollY > y);
	if (next < 0) return { from: anchors.length - 1, to: anchors.length - 1, progress: 0 };
	if (next === 0) return { from: 0, to: 0, progress: 0 };
	const a = anchors[next - 1], b = anchors[next];
	const start = Math.min(b.scrollY, Math.max(a.scrollY, b.transitionStart ?? a.scrollY));
	return { from: next - 1, to: next, progress: easeDetailSectionProgress((y - start) / (b.scrollY - start)) };
}
/** Pure scroll-position timeline. No clock, tween queue, DOM focus or camera writes. */
export class DetailSectionTimeline {
	private manual = false;
	private intent = -1;
	private pivot?: { scrollY: number; pose: DetailCameraPose; ui: number };
	private navigation?: { token: number; toY: number; pose: DetailCameraPose; ui: number };
	get isManual() { return this.manual; }
	takeManual(intent: number) { this.manual = true; this.intent = intent; this.pivot = undefined; this.navigation = undefined; }
	reset() { this.manual = false; this.pivot = undefined; this.navigation = undefined; this.intent = -1; this.lastScrollY = undefined; }
	sample(frame: DetailSectionFrame, anchors: Anchor[], visible: DetailCameraPose, ui: number) {
		if (frame.navigation) {
			const nav = frame.navigation;
			if (this.navigation?.token !== nav.token) this.navigation = { token: nav.token, toY: nav.toY, pose: visible, ui };
			this.manual = false;
			this.pivot = undefined;
			this.lastScrollY = frame.scrollY;
			const segment = detailSectionSegment(anchors, nav.toY);
			const target = interpolateDetailPose(anchors[segment.from].pose, anchors[segment.to].pose, segment.progress);
			const progress = Math.abs(nav.toY - nav.fromY) < 1 ? 1 : MathUtils.clamp((frame.scrollY - nav.fromY) / (nav.toY - nav.fromY), 0, 1);
			return { pose: interpolateDetailPose(this.navigation.pose, target, progress), uiFocus: this.navigation.ui * (1 - progress), resumed: true };
		}
		if (this.navigation) {
			// Interruptions continue from the visible pose, never an intermediate waypoint.
			if (Math.abs(frame.scrollY - this.navigation.toY) >= 1) {
				this.pivot = { scrollY: this.lastScrollY ?? frame.scrollY, pose: visible, ui };
			}
			this.navigation = undefined;
		}
		if (this.manual) {
			if (frame.scrollIntent === this.intent) { this.lastScrollY = frame.scrollY; return; }
			// Capture exactly once, at the visual position preceding the first real scroll.
			this.pivot = { scrollY: this.lastScrollY ?? frame.scrollY, pose: visible, ui };
			this.manual = false;
		}
		this.lastScrollY = frame.scrollY;
		const y = frame.scrollY;
		if (this.pivot) {
			const pivot = this.pivot;
			const upcoming = anchors.find(a => a.scrollY > pivot.scrollY + 1);
			const uiFocus = pivot.ui * (1 - MathUtils.clamp(Math.abs(y - pivot.scrollY) / 160, 0, 1));
			// The introduction is a hold, not a waypoint back to the authored hero pose.
			// Keep the manual origin even when reversing within this region.
			if (upcoming?.transitionStart !== undefined && pivot.scrollY <= upcoming.transitionStart && y <= upcoming.transitionStart && y < upcoming.scrollY) {
				return { pose: pivot.pose, uiFocus, resumed: true };
			}
			const forward = y >= pivot.scrollY;
			const target = forward ? upcoming
				: [...anchors].reverse().find(a => a.scrollY < pivot.scrollY - 1);
			if (target) {
				const start = forward ? Math.max(pivot.scrollY, Math.min(target.scrollY, target.transitionStart ?? pivot.scrollY)) : pivot.scrollY;
				const t = target.scrollY === start ? 1 : easeDetailSectionProgress((y - start) / (target.scrollY - start));
				const pose = interpolateDetailPose(pivot.pose, target.pose, t);
				if (t < 1) return { pose, uiFocus, resumed: true };
				this.pivot = undefined;
			}
			this.pivot = undefined;
		}
		const segment = detailSectionSegment(anchors, y);
		return { pose: interpolateDetailPose(anchors[segment.from].pose, anchors[segment.to].pose, segment.progress), uiFocus: 0, resumed: false };
	}
	private lastScrollY?: number;
}
