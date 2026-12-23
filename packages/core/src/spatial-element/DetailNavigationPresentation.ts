import { detailSectionFocusLine, resolveActiveDetailSection } from './activeDetailSection.js';
import type { DetailSectionFrame } from './spatialSplitSection.js';

export const DETAIL_NAVIGATION_PRESENTATION = Symbol('detail-navigation-presentation');

export interface DetailNavigationFrame {
	/** All semantic sections in document order, using stable document coordinates. */
	sections: readonly { id: string; top: number; bottom: number; headingLevel?: number }[];
	scrollY: number;
	maxScrollY: number;
	readingTop: number;
	readingBottom: number;
	navigation?: { token: number; fromY: number; toY: number; targetId: string };
	/** Already resolved by the stage on this same document frame. */
	spatial?: Pick<DetailSectionFrame, 'anchors' | 'story'>;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export function detailNavigationParentId(sections: readonly { id: string; headingLevel?: number }[], id: string | undefined) {
	let parent = 'overview';
	for (const section of sections) {
		if ((section.headingLevel ?? 2) === 2) parent = section.id;
		if (section.id === id) return parent;
	}
	return 'overview';
}

/** Fractional tab index: overview is zero. No time-based animation is involved. */
export function detailNavigationPosition(frame: DetailNavigationFrame) {
	const { scrollY, maxScrollY, readingTop, readingBottom } = frame;
	const sections = frame.sections.filter(section => (section.headingLevel ?? 2) === 2);
	if (scrollY <= 0 || !sections.length) return 0;
	const line = detailSectionFocusLine(readingTop, readingBottom);
	const span = Math.min(96, Math.max(24, (readingBottom - readingTop) * 0.12));
	let position = 0;
	for (let index = 0; index < sections.length; index++) {
		const section = sections[index];
		let threshold = section.top - line;
		// A short final section still receives a complete selection at the actual
		// document end, provided it can enter the reading viewport.
		if (index === sections.length - 1 && maxScrollY > 1 &&
			section.top - maxScrollY < readingBottom && section.bottom - maxScrollY > readingTop) {
			threshold = Math.min(threshold, maxScrollY - span / 2);
		}
		const start = Math.max(0, threshold - span / 2);
		const end = Math.max(start + 1, threshold + span / 2);
		if (scrollY < start) break;
		const t = clamp((scrollY - start) / (end - start));
		position = index + t * t * (3 - 2 * t);
		if (t < 1) break;
	}
	return position;
}

/** One selection for the reading document, spatial emphasis and tab strip. */
export function resolveDetailNavigation(frame: DetailNavigationFrame) {
	const { sections, scrollY, readingTop, readingBottom, spatial } = frame;
	// The hero owns the top of the page, including compact 3XL documents whose
	// first heading is already above the reading line before any scrolling.
	if (scrollY <= 0) return { activeId: 'overview', position: 0, spatialOwnerId: undefined as string | undefined, opacity: 0 };
	const documentId = resolveActiveDetailSection(sections.map(section => ({ ...section,
		top: section.top - scrollY, bottom: section.bottom - scrollY })), readingTop, readingBottom, scrollY, frame.maxScrollY);
	const parent = (id: string | undefined) => detailNavigationParentId(sections, id);
	const tabs = ['overview', ...sections.filter(section => (section.headingLevel ?? 2) === 2).map(section => section.id)];
	const tab = (id: string | undefined) => Math.max(0, tabs.indexOf(parent(id)));
	const documentPosition = detailNavigationPosition(frame);
	const fallback = { activeId: parent(documentId), position: documentPosition, spatialOwnerId: undefined as string | undefined, opacity: 0 };
	const story = spatial?.story;
	if (!story) return fallback;
	const from = spatial!.anchors[story.from], to = spatial!.anchors[story.to];
	if (!from || !to) return fallback;
	const owner = sections.findIndex(section => section.id === story.ownerId);
	const documentIndex = sections.findIndex(section => section.id === documentId);
	const documentSpatial = spatial!.anchors.some(anchor => anchor.id === documentId);
	// Ordinary reading content has no camera station. Its visible heading remains
	// current before/after a spatial leg, while an h2 introduction and its h3
	// features keep one shared semantic selection.
	if (owner >= 0 && documentIndex >= 0 && !documentSpatial && parent(documentId) !== parent(story.ownerId) &&
		(documentIndex > owner || sections[documentIndex].bottom - scrollY > readingTop)) return fallback;
	const toTab = tab(to.id), preceding = tabs[toTab - 1];
	const ordinaryIntro = from.id === 'overview' && preceding && !spatial!.anchors.some(anchor => anchor.id === preceding);
	const fromTab = ordinaryIntro ? toTab - 1 : tab(from.id);
	let position = fromTab + (toTab - fromTab) * story.progress;
	if (ordinaryIntro) position = Math.max(fromTab, Math.min(toTab, documentPosition));
	// An h2 introduction may have selected the common feature tab already;
	// approaching its first h3 must not send the indicator back to Overview.
	if (from.id === 'overview' && to.id !== parent(to.id)) position = Math.max(position, Math.min(toTab, documentPosition));
	if (owner < 0) return from.id === 'overview' && story.progress > 0
		? { ...fallback, activeId: position === toTab && parent(documentId) === tabs[toTab] ? tabs[toTab] : tabs[fromTab], position } : fallback;
	let opacity = story.opacity;
	if (ordinaryIntro) opacity *= clamp((position - fromTab - 0.5) * 2);
	let indicator = position;
	const ownerTab = tab(story.ownerId), nextTab = tabs[ownerTab + 1];
	// Blend towards an ordinary successor on its document threshold. It has no
	// camera station, so it cannot be represented by story.from/story.to.
	if (nextTab && !spatial!.anchors.some(anchor => anchor.id === nextTab) && documentPosition > ownerTab) {
		indicator = documentPosition;
		opacity *= 1 - clamp((documentPosition - ownerTab) * 2);
	}
	return { activeId: parent(story.ownerId), position: indicator, spatialOwnerId: story.ownerId, opacity };
}

/** Shares the document's exact visual scroll frame with portaled tab content.
 * Subscribers write their indicator immediately, before the stage renders.
 */
export class DetailNavigationPresentation {
	private position = 0;
	private navigation?: { token: number; from: number; to: number };
	private listeners = new Set<(position: number, animate: boolean) => void>();

	subscribe(listener: (position: number, animate: boolean) => void) {
		this.listeners.add(listener);
		listener(this.position, false);
		return () => { this.listeners.delete(listener); };
	}

	update(frame: DetailNavigationFrame) {
		const resolved = resolveDetailNavigation(frame);
		// A hero-only frame has no spatial section transition to drive the tabs.
		// Keep its anchor journey even when the enhanced stage publishes a story.
		const hasSpatialStory = frame.spatial?.story && frame.spatial.anchors.some(anchor => anchor.id !== 'overview');
		const navigation = hasSpatialStory ? undefined : frame.navigation;
		if (navigation && navigation.token !== this.navigation?.token) {
			const target = navigation.targetId === 'overview' ? 0 :
				frame.sections.filter(section => (section.headingLevel ?? 2) === 2).findIndex(section => section.id === detailNavigationParentId(frame.sections, navigation.targetId)) + 1;
			this.navigation = { token: navigation.token, from: this.position, to: target };
		} else if (!navigation) this.navigation = undefined;
		const journey = this.navigation;
		// Manual scrolling can stop between stations. Animate to the whole tab
		// on owner changes. Anchor journeys already supply their own clock.
		let position = frame.navigation ? resolved.position : frame.sections
			.filter(section => (section.headingLevel ?? 2) === 2)
			.findIndex(section => section.id === resolved.activeId) + 1;
		if (navigation && journey) {
			const distance = navigation.toY - navigation.fromY;
			const progress = Math.abs(distance) < 1 ? 1 : clamp((frame.scrollY - navigation.fromY) / distance);
			position = journey.from + (journey.to - journey.from) * progress;
		}
		if (position !== this.position) {
			this.position = position;
			for (const listener of this.listeners) listener(position, !frame.navigation);
		}
		return { ...resolved, position };
	}
}
