import { MathUtils, Quaternion, Vector3 } from 'three';
import type { DetailSectionFrame } from '../spatial-element/spatialSplitSection.js';
import { getPanelFocusProgress } from './panelFocusMath.js';
import { storyEase } from './detailStoryCurve.js';

/** Internal pose uses the existing camera target and FOV-independent distance. */
export interface DetailCameraPose { target: Vector3; direction: Vector3; distance: number }
export function interpolateDetailPose(a: DetailCameraPose, b: DetailCameraPose, t: number): DetailCameraPose {
	const rotation = new Quaternion().setFromUnitVectors(a.direction, b.direction);
	const direction = a.direction.clone().applyQuaternion(new Quaternion().slerp(rotation, t));
	return { target: a.target.clone().lerp(b.target, t), direction,
		distance: Math.exp(MathUtils.lerp(Math.log(a.distance), Math.log(b.distance), t)) };
}
type Anchor = { id?: string; scrollY: number; transitionStart?: number; pose: DetailCameraPose };
/** Slow near each pose without introducing a stationary scroll interval. */
function easeDetailSectionProgress(progress: number) {
	return storyEase(progress);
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
/** Scroll-driven timeline. No clock, tween queue, DOM focus or camera writes. */
export class DetailSectionTimeline {
	private manual = false;
	private intent = -1;
	private pivot?: { scrollY: number; pose: DetailCameraPose; owner?: string };
	private zoomRelease?: { ratio: number; ui: number; travel: number; lastY: number; span: number };
	private navigation?: { token: number; toY: number; pose: DetailCameraPose; ui: number };
	get isManual() { return this.manual; }
	takeManual(intent: number) { this.manual = true; this.intent = intent; this.pivot = undefined; this.navigation = undefined; this.zoomRelease = undefined; }
	reset() { this.manual = false; this.pivot = undefined; this.navigation = undefined; this.intent = -1; this.lastScrollY = undefined; this.zoomRelease = undefined; this.documentY = this.previousDocumentY = undefined; }
	holdManualPose(frame: DetailSectionFrame) {
		if (!this.manual || frame.navigation || frame.scrollIntent !== this.intent) return false;
		this.previousDocumentY = this.documentY;
		this.documentY = frame.documentScrollY ?? frame.scrollY;
		this.lastScrollY = frame.scrollY;
		return true;
	}
	sample(frame: DetailSectionFrame, anchors: Anchor[], visible: DetailCameraPose, ui: number, zoomReference = visible.distance * Math.pow(2, ui)) {
		this.previousDocumentY = this.documentY;
		this.documentY = frame.documentScrollY ?? frame.scrollY;
		if (frame.navigation) {
			const nav = frame.navigation;
			if (this.navigation?.token !== nav.token) this.navigation = { token: nav.token, toY: nav.toY, pose: visible, ui };
			this.manual = false;
			this.zoomRelease = undefined;
			this.pivot = undefined;
			this.lastScrollY = frame.scrollY;
			const segment = detailSectionSegment(anchors, nav.toY);
			const target = interpolateDetailPose(anchors[segment.from].pose, anchors[segment.to].pose, segment.progress);
			const progress = nav.progress ?? (Math.abs(nav.toY - nav.fromY) < 1 ? 1 : MathUtils.clamp((frame.scrollY - nav.fromY) / (nav.toY - nav.fromY), 0, 1));
			return { pose: interpolateDetailPose(this.navigation.pose, target, progress), uiFocus: this.navigation.ui * (1 - progress), resumed: true };
		}
		if (this.navigation) {
			// Interruptions continue from the visible pose, never an intermediate waypoint.
			if (Math.abs(frame.scrollY - this.navigation.toY) >= 1) {
				this.beginScroll(frame, visible, ui, zoomReference);
			}
			this.navigation = undefined;
		}
		if (this.manual) {
			if (frame.scrollIntent === this.intent) { this.lastScrollY = frame.scrollY; return; }
			// Capture exactly once, at the visual position preceding the first real scroll.
			this.beginScroll(frame, visible, ui, zoomReference);
			this.manual = false;
		}
		this.lastScrollY = frame.scrollY;
		const y = frame.scrollY;
		if (this.pivot) {
			const pivot = this.pivot;
			const upcoming = anchors.find(a => a.scrollY > pivot.scrollY + 1 && (!pivot.owner || a.id !== pivot.owner));

			// The introduction is a hold, not a waypoint back to the authored hero pose.
			// Keep the manual origin even when reversing within this region.
			if (upcoming?.transitionStart !== undefined && pivot.scrollY <= upcoming.transitionStart && y <= upcoming.transitionStart && y < upcoming.scrollY) {
				return this.releaseZoom(frame, pivot.pose, true);
			}
			const forward = y >= pivot.scrollY;
			const target = forward ? upcoming
				: [...anchors].reverse().find(a => a.scrollY < pivot.scrollY - 1 && (!pivot.owner || a.id !== pivot.owner));
			if (target) {
				const start = forward ? Math.max(pivot.scrollY, Math.min(target.scrollY, target.transitionStart ?? pivot.scrollY)) : pivot.scrollY;
				const t = target.scrollY === start ? 1 : easeDetailSectionProgress((y - start) / (target.scrollY - start));
				const pose = interpolateDetailPose(pivot.pose, target.pose, t);
				if (t < 1) return this.releaseZoom(frame, pose, true);
				this.pivot = undefined;
			}
			// Beyond the final spatial anchor the user owns the last pose.
			if (!target) return this.releaseZoom(frame, pivot.pose, true);
			this.pivot = undefined;
		}
		const segment = detailSectionSegment(anchors, y);
		return this.releaseZoom(frame, interpolateDetailPose(anchors[segment.from].pose, anchors[segment.to].pose, segment.progress), false);
	}
	private beginScroll(frame: DetailSectionFrame, visible: DetailCameraPose, ui: number, reference: number) {
		const y = this.lastScrollY ?? frame.scrollY;
		// Small inspection adjustments remain part of the manual pose. A close-up
		// that substantially clears the UI yields its extra zoom to document travel.
		const distance = getPanelFocusProgress(ui) >= 0.25 ? Math.max(visible.distance, reference) : visible.distance;
		this.pivot = { scrollY: y, pose: { ...visible, distance }, owner: frame.activeId };
		this.zoomRelease = ui > 0 ? { ratio: visible.distance / distance, ui, travel: 0, lastY: this.previousDocumentY ?? y,
			span: MathUtils.clamp(frame.readingHeight * 0.4, 160, 360) } : undefined;
	}
	private releaseZoom(frame: DetailSectionFrame, pose: DetailCameraPose, resumed: boolean) {
		const release = this.zoomRelease;
		if (!release) return { pose, uiFocus: 0, resumed };
		// Consume actual scroll travel monotonically. Reversing never resurrects
		// an inspection zoom, even before the handoff has fully completed.
		const documentY = frame.documentScrollY ?? frame.scrollY;
		release.travel += Math.abs(documentY - release.lastY);
		release.lastY = documentY;
		const t = MathUtils.clamp(release.travel / release.span, 0, 1);
		const remaining = 1 - t * t * (3 - 2 * t);
		if (t === 1) this.zoomRelease = undefined;
		return { pose: { ...pose, distance: pose.distance * Math.pow(release.ratio, remaining) }, uiFocus: release.ui * remaining, resumed: true };
	}
	private lastScrollY?: number;
	private documentY?: number;
	private previousDocumentY?: number;
}
