import type { StageContext } from '@spatial-elements/core/stage/panelContext';
import { STAGE_PANEL_LAYOUT_EVENT } from '@spatial-elements/core/stage/panelContext';
import { resolveDetailLayout } from '@spatial-elements/core/spatial-element/responsiveLayout';

const rowsByLayout = { xs: 3, s: 4, m: 5, l: 7, xl: 9, '2xl': 12, '3xl': 20 };

/** Fit a compact preview to its panel; opening it changes content, never its height. */
export function inspectionListSize(
	layout: keyof typeof rowsByLayout,
	available: number,
	header: number,
	heights: readonly (number | undefined)[]
) {
	const limit = Math.min(rowsByLayout[layout], heights.length);
	const measured = heights.filter((height): height is number => height !== undefined);
	const estimate = measured.length
		? measured.reduce((sum, height) => sum + height, 0) / measured.length
		: 56;
	let rows = 0,
		height = header;
	for (let index = 0; index < limit; index++) {
		const next = heights[index] ?? estimate;
		if (rows && height + next > available) break;
		height += next;
		rows++;
	}
	return { rows, height: Math.max(0, Math.min(available, height)) };
}

/** The panel supplies a height budget; the browser owns scrolling inside it.
 * No document scroll subscription, sticky simulation or page scrollTo is needed. */
export class InspectionListLayout {
	private observer: ResizeObserver;
	private frame = 0;
	private revealFrame = 0;
	private panel: HTMLElement;
	private values = '';
	private destroyed = false;
	private measuredWidth = 0;
	private rowHeights = new Map<string, number>();
	constructor(
		private root: HTMLElement,
		private list: HTMLElement,
		private table: HTMLTableElement,
		private head: HTMLElement,
		private items: () => readonly string[],
		private changed: (count: number) => void,
		private stage?: StageContext
	) {
		this.panel = root.closest<HTMLElement>('[data-spatial-split-content]') ?? root;
		this.observer = new ResizeObserver(this.schedule);
		for (const node of new Set([root, table, this.panel])) this.observer.observe(node);
		window.addEventListener('resize', this.schedule);
		window.addEventListener(STAGE_PANEL_LAYOUT_EVENT, this.schedule);
		void document.fonts?.ready.then(this.schedule);
		this.update();
	}
	private schedule = () => {
		if (!this.destroyed && !this.frame)
			this.frame = requestAnimationFrame(() => {
				this.frame = 0;
				this.update();
			});
	};
	update = () => {
		const metrics = this.stage?.getLayoutMetrics?.('stable') ?? {
			width: innerWidth,
			height: innerHeight
		};
		const layout = resolveDetailLayout(metrics);
		// In fullscreen the live table is moved out of the document panel.
		const detached = this.root.closest<HTMLElement>('[data-inspection-fullscreen-panel]');
		const panel = detached ?? this.panel;
		const style = getComputedStyle(panel);
		const supplied = parseFloat(style.getPropertyValue('--spatial-split-panel-max-height'));
		// The panel starts after the section padding and model slot. Reserve
		// the overlapping half of the docked submenu at the bottom of 3XL.
		const viewportBudget = layout.pane
			? (layout.submenu?.y ?? layout.pane.body.y + layout.pane.body.height) -
				layout.pane.body.y -
				this.panel.offsetTop -
				4
			: innerHeight -
				(parseFloat(style.getPropertyValue('--spatial-element-section-scroll-offset')) || 100) -
				24;
		const maximum = detached
			? parseFloat(style.maxHeight) - 2
			: Number.isFinite(supplied)
				? Math.min(supplied, viewportBudget)
				: viewportBudget;
		// scrollHeight preserves the intrinsic chrome when an ancestor already caps
		// its border box. Reading offset sizes avoids zoom transforms changing the budget.
		const compact = layout.layout === 'xs' || layout.layout === 's';
		const overhead = compact
			? this.root.offsetHeight -
				this.list.offsetHeight +
				parseFloat(style.paddingTop) +
				parseFloat(style.paddingBottom)
			: Math.max(0, panel.scrollHeight - this.list.offsetHeight);
		const available = Math.max(48, maximum - overhead);
		// Remember measured rows when the preview contracts. Otherwise a taller
		// newly exposed row can oscillate between fitting and being removed.
		if (this.measuredWidth !== this.table.offsetWidth) {
			this.measuredWidth = this.table.offsetWidth;
			this.rowHeights.clear();
		}
		for (const row of this.table.tBodies[0]?.rows ?? []) {
			const id = row.dataset.inspectionItem;
			if (id) this.rowHeights.set(id, row.offsetHeight);
		}
		const ids = this.items();
		const heights = ids.length
			? ids.map((id) => this.rowHeights.get(id))
			: [this.table.tBodies[0]?.rows[0]?.offsetHeight ?? 56];
		const fitted = inspectionListSize(layout.layout, available, this.head.offsetHeight, heights);
		// In the fixed half-screen slot the list can use every remaining pixel.
		// Keep the next row reachable even when only part of it fits.
		if (compact) {
			fitted.height = available;
			fitted.rows = Math.max(1, Math.ceil((available - this.head.offsetHeight) / 52));
		}
		const value = `${fitted.rows}:${fitted.height}`;
		if (value === this.values) return;
		this.values = value;
		this.root.style.setProperty('--inspection-list-height', `${fitted.height}px`);
		this.changed(fitted.rows);
	};
	afterLayout(action: () => void) {
		cancelAnimationFrame(this.revealFrame);
		this.revealFrame = requestAnimationFrame(() => {
			this.revealFrame = 0;
			this.update();
			action();
		});
	}
	reveal(row: HTMLElement) {
		const rect = row.getBoundingClientRect(),
			bounds = this.list.getBoundingClientRect();
		const top = bounds.top + this.head.offsetHeight + 4,
			bottom = bounds.bottom - 4;
		if (rect.top >= top && rect.bottom <= bottom) return;
		this.list.scrollTo({
			top: this.list.scrollTop + rect.top - top - Math.max(0, bottom - top - rect.height) / 2,
			behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
		});
	}
	destroy() {
		this.destroyed = true;
		this.observer.disconnect();
		cancelAnimationFrame(this.frame);
		cancelAnimationFrame(this.revealFrame);
		window.removeEventListener('resize', this.schedule);
		window.removeEventListener(STAGE_PANEL_LAYOUT_EVENT, this.schedule);
	}
}
