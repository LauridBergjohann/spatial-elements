import type { StageContext } from '@spatial-elements/core/stage/panelContext';
import { STAGE_PANEL_LAYOUT_EVENT } from '@spatial-elements/core/stage/panelContext';
import { resolveDetailLayout } from '@spatial-elements/core/spatial-element/responsiveLayout';
import {
	getStageVisualScrollPosition,
	markStageScrollInput,
	subscribeStageScrollFrame,
	syncStageScrollToNative
} from '@spatial-elements/core/stage/scrollFrame';

/** Sticky table chrome on the same visual clock as the transformed document.
 * Native CSS sticky cannot follow the stage's virtual scroll container. */
export class InspectionListLayout {
	private stop: () => void;
	private observer: ResizeObserver;
	private frame = 0;
	private revealFrame = 0;
	private values = '';
	constructor(
		private root: HTMLElement,
		private table: HTMLElement,
		private head: HTMLElement,
		private actions: HTMLElement,
		private stage?: StageContext
	) {
		this.stop = subscribeStageScrollFrame(this.update, 10);
		this.observer = new ResizeObserver(this.schedule);
		this.observer.observe(root);
		window.addEventListener('resize', this.schedule);
		window.addEventListener(STAGE_PANEL_LAYOUT_EVENT, this.schedule);
		this.update();
	}
	private bounds() {
		const metrics = this.stage?.getLayoutMetrics?.('stable');
		const layout = metrics && resolveDetailLayout(metrics);
		const pane = layout?.pane;
		const page = this.root.closest('[data-spatial-element-root]') ?? this.root;
		return {
			top:
				pane?.body.y ??
				(parseFloat(
					getComputedStyle(page).getPropertyValue('--spatial-element-section-scroll-offset')
				) ||
					16),
			bottom: pane
				? Math.min(pane.body.y + pane.body.height, (layout?.submenu?.y ?? innerHeight) - 8)
				: innerHeight - 12
		};
	}
	private schedule = () => {
		if (!this.frame)
			this.frame = requestAnimationFrame(() => {
				this.frame = 0;
				this.update();
			});
	};
	update = () => {
		const { top, bottom } = this.bounds();
		const rect = this.table.getBoundingClientRect();
		const headHeight = this.head.offsetHeight,
			actionHeight = this.actions.offsetHeight;
		const zooming = (this.stage?.getZoomUiFocus?.() ?? 0) > 0.01;
		const header = zooming ? 0 : Math.max(0, Math.min(top - rect.top, rect.height - headHeight));
		// Actions immediately follow the table; their natural top is its bottom.
		const footer = zooming
			? 0
			: Math.min(
					0,
					Math.max(bottom - actionHeight - rect.bottom, rect.top + headHeight - rect.bottom)
				);
		const values = `${header}:${footer}`;
		if (this.values === values) return;
		this.values = values;
		this.root.style.setProperty('--inspection-head-offset', header + 'px');
		this.root.style.setProperty('--inspection-head-cover', Math.min(header, top) + 'px');
		this.root.style.setProperty('--inspection-actions-offset', footer + 'px');
	};
	/** Let the document-height observer commit before a reveal can be clamped. */
	afterLayout(action: () => void) {
		cancelAnimationFrame(this.revealFrame);
		this.revealFrame = requestAnimationFrame(() => {
			this.revealFrame = requestAnimationFrame(() => {
				this.revealFrame = 0;
				this.update();
				action();
			});
		});
	}
	reveal(row: HTMLElement) {
		const rect = row.getBoundingClientRect(),
			bounds = this.bounds();
		const top = bounds.top + this.head.offsetHeight + 8;
		const bottom = bounds.bottom - this.actions.offsetHeight - 8;
		if (rect.top >= top && rect.bottom <= bottom) return;
		markStageScrollInput('programmatic');
		window.scrollTo({
			top: Math.max(
				0,
				getStageVisualScrollPosition().scrollY +
					rect.top -
					top -
					Math.max(0, bottom - top - rect.height) / 2
			),
			behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
		});
	}
	/** Collapse back to this table, without falling into following/previous sections. */
	captureCollapse() {
		const top = this.table.getBoundingClientRect().top,
			inset = this.bounds().top;
		const target = getStageVisualScrollPosition().scrollY + top - inset;
		return () => {
			if (top >= inset) return;
			window.scrollTo({ top: Math.max(0, target), behavior: 'instant' });
			syncStageScrollToNative();
		};
	}
	destroy() {
		this.stop();
		this.observer.disconnect();
		cancelAnimationFrame(this.frame);
		cancelAnimationFrame(this.revealFrame);
		window.removeEventListener('resize', this.schedule);
		window.removeEventListener(STAGE_PANEL_LAYOUT_EVENT, this.schedule);
	}
}
