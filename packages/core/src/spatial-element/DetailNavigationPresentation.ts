import { detailSectionFocusLine } from './activeDetailSection.js';

export const DETAIL_NAVIGATION_PRESENTATION = Symbol('detail-navigation-presentation');

export interface DetailNavigationFrame {
	/** H2 sections in document order, using stable document coordinates. */
	sections: readonly { id: string; top: number; bottom: number }[];
	scrollY: number;
	maxScrollY: number;
	readingTop: number;
	readingBottom: number;
	navigation?: { token: number; fromY: number; toY: number; targetId: string };
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Fractional tab index: overview is zero. No time-based animation is involved. */
export function detailNavigationPosition(frame: DetailNavigationFrame) {
	const { sections, scrollY, maxScrollY, readingTop, readingBottom } = frame;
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

/** Shares the document's exact visual scroll frame with portaled tab content.
 * Subscribers write their indicator immediately, before the stage renders.
 */
export class DetailNavigationPresentation {
	private position = 0;
	private navigation?: { token: number; from: number; to: number };
	private listeners = new Set<(position: number) => void>();

	subscribe(listener: (position: number) => void) {
		this.listeners.add(listener);
		listener(this.position);
		return () => { this.listeners.delete(listener); };
	}

	update(frame: DetailNavigationFrame) {
		const navigation = frame.navigation;
		if (navigation && navigation.token !== this.navigation?.token) {
			const target = navigation.targetId === 'overview' ? 0 :
				frame.sections.findIndex(section => section.id === navigation.targetId) + 1;
			this.navigation = { token: navigation.token, from: this.position, to: target };
		} else if (!navigation) this.navigation = undefined;
		const journey = this.navigation;
		let position = detailNavigationPosition(frame);
		if (navigation && journey) {
			const distance = navigation.toY - navigation.fromY;
			const progress = Math.abs(distance) < 1 ? 1 : clamp((frame.scrollY - navigation.fromY) / distance);
			position = journey.from + (journey.to - journey.from) * progress;
		}
		if (position === this.position) return;
		this.position = position;
		for (const listener of this.listeners) listener(position);
	}
}
