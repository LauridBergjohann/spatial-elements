import spatialTokens from './layoutTokens.json' with { type: 'json' };
import { layoutTokens, resolveContentGrid, contentSpanWidth, resolvePageLayout,
  resolveCardLayout as resolveSharedCardLayout, type CardLayoutOptions, type ResponsiveLayoutInput,
  type LayoutRect, type LayoutInsets } from '@page-sections/core';
export { contentGridSizes, viewportLayoutSizes, resolveContentGrid, resolveContentSpan,
  contentSpanWidth, resolveViewportLayout } from '@page-sections/core';
export type { ContentGridSize, ViewportLayoutSize, ContentSpan, LayoutRect, LayoutInsets,
  ResponsiveLayoutInput, CardLayoutOptions, CardMediaAspect, CardMediaFit, SurfaceTone } from '@page-sections/core';
export type { LayoutCardSize as SpatialCardSize } from '@page-sections/core';
import type { LayoutCardSize as SpatialCardSize } from '@page-sections/core';

/** Shared layout tokens plus spatial-only detail, docking and carousel settings. */
const tokens = { ...layoutTokens, ...spatialTokens, menu: { ...layoutTokens.menu, scrollThreshold: 32 } };
/** Keep native navigation and projected surfaces on the same short sticky track. */
export function resolveMenuOffset(scrollY: number, fixed = false) {
 const delta = (Number.isFinite(scrollY) ? scrollY : 0) - tokens.menu.scrollThreshold;
 return fixed || delta <= 0 ? 0 : -delta;
}
export const spatialLayoutTokens = tokens;

/** A natural-height panel has a known width and anchor, never an invented rectangle. */
export interface SummaryLayoutConstraint {
	x: number;
	width: number;
	anchor: { y: number; alignment: 'start' | 'center' };
	height: { kind: 'natural'; maxHeight?: number } | { kind: 'fixed'; value: number };
	placement: 'flow' | 'floating' | 'pane' | 'compact';
}
export interface SubmenuLayoutConstraint {
	x: number;
	y: number;
	maxWidth: number;
	height: number;
	inlineAlignment: 'start' | 'center';
	position: 'document' | 'fixed';
}
export interface CarouselLayoutInput extends ResponsiveLayoutInput {
	/** Document coordinate. Omitted means immediately after the normal breadcrumb. */
	sectionTop?: number;
	hasHeadline?: boolean;
	hasEyebrow?: boolean;
}

const size = (value: number | undefined) => Number.isFinite(value) ? Math.max(0, value!) : 0;
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Spatial objects default to square media; text has independent height. */
export function resolveCardLayout(containerWidth: number, cardSize: SpatialCardSize = 'm', options: CardLayoutOptions = {}) {
  return resolveSharedCardLayout(containerWidth, cardSize, { mediaAspect: '1/1', mediaFit: 'contain', ...options });
}

export function resolveResponsiveLayout(input: ResponsiveLayoutInput) {
	const width = size(input.width);
	const layoutWidth = Math.max(0, width - size(input.scrollbarWidth));
	const height = size(input.height);
	const safeArea: LayoutInsets = {
		top: Math.min(height, size(input.safeArea?.top)),
		right: Math.min(layoutWidth, size(input.safeArea?.right)),
		bottom: Math.min(height, size(input.safeArea?.bottom)),
		left: Math.min(layoutWidth, size(input.safeArea?.left))
	};
	const available = {
		x: safeArea.left, y: safeArea.top,
		width: Math.max(0, layoutWidth - safeArea.left - safeArea.right),
		height: Math.max(0, height - safeArea.top - safeArea.bottom)
	};
	const { layout, content, menu } = resolvePageLayout(input);
	const grid = resolveContentGrid(content.width);
	const wide = tokens.layoutMinWidths[layout] >= tokens.layoutMinWidths.xl;
	const breadcrumb = {
		x: content.x, y: menu.y + menu.height, width: content.width,
		height: tokens.breadcrumb[layout].height,
		fontSize: tokens.breadcrumb[layout].fontSize
	};
	const paneLeft = Math.min(layoutWidth, layoutWidth / 2 + tokens.pane.centerGap);
	const pane = {
		x: paneLeft, y: available.y + tokens.pane.top,
		width: Math.min(tokens.contentMax, Math.max(0, layoutWidth - safeArea.right - tokens.pane.rightInset - paneLeft)),
		height: Math.max(0, available.height - tokens.pane.top - tokens.pane.bottom - tokens.pane.submenuHeight / 2)
	};
	const paneGrid = resolveContentGrid(pane.width);
	const paneSubmenu: LayoutRect = {
		x: pane.x, y: pane.y + Math.max(0, pane.height - tokens.pane.submenuHeight / 2),
		width: pane.width, height: Math.min(tokens.pane.submenuHeight,
			Math.max(0, available.height - tokens.pane.top - tokens.pane.bottom))
	};
	const paneHeader = { ...pane, height: Math.min(pane.height, tokens.pane.headerHeight) };
	const paneBody = { ...pane, y: pane.y + paneHeader.height, height: Math.max(0, pane.height - paneHeader.height) };
	const satellites = wide ? {
		left: { x: available.x + tokens.satellite.inset, y: available.y + tokens.satellite.top,
			width: tokens.satellite.width, height: tokens.satellite.height },
		right: { x: available.x + available.width - tokens.satellite.inset - tokens.satellite.width,
			y: available.y + tokens.satellite.top, width: tokens.satellite.width, height: tokens.satellite.height }
	} : undefined;
	return { layout, viewport: { width, height }, layoutWidth, safeArea, available, content, grid, menu, breadcrumb,
		satellites, pane, paneGrid, paneHeader, paneBody, paneSubmenu };
}

function stageControls(right: number, top: number) {
	const { buttonSize, groupButtons, gap } = tokens.stageControls;
	const groupWidth = buttonSize * groupButtons;
	return {
		help: { x: right - groupWidth - gap - buttonSize, y: top, width: buttonSize, height: buttonSize },
		viewSelector: { x: right - groupWidth, y: top, width: groupWidth, height: buttonSize }
	};
}

/** Fitted detail anchors and overflow policies. Natural summary height stays unresolved. */
export function resolveDetailLayout(input: ResponsiveLayoutInput) {
	const base = resolveResponsiveLayout(input);
	const { available, content } = base;
	const split = base.layout === '3xl' && input.width >= input.height && available.height >= tokens.pane.minUsableHeight;
	const layout = base.layout === '3xl' && !split ? '2xl' : base.layout;
	const hero = tokens.hero[layout];
	const horizontal = layout === 'xs' || layout === 's';
	const wide = layout === 'xl' || layout === '2xl';
	const insetL = layout === 'l' && base.viewport.width > 1536;
	const right = available.x + available.width;
	const contentLeft = content.x - available.x;
	const railSize = layout === '2xl'
		? Math.min(available.width * tokens.hero['2xl'].railWidthRatio, hero.railSize,
			Math.max(0, contentLeft - hero.railStageGap - tokens.hero['2xl'].railMinInset)) : hero.railSize;
	const railInset = layout === '2xl' ? contentLeft - hero.railStageGap - railSize : hero.railInset;
	const top = split ? base.pane.y : base.breadcrumb.y + base.breadcrumb.height;
	const fitHeight = split ? Math.max(0, available.height - hero.heightOffset)
		: clamp(available.height - hero.heightOffset, hero.minHeight, hero.maxHeight);
	const summaryWidth = split ? base.pane.width : horizontal
		? Math.max(0, available.width - hero.summaryInset * 2)
		: contentSpanWidth(content.width, hero.summaryColumns);
	const summaryRight = right - (layout === '2xl' ? railInset : hero.summaryInset);
	const stageLeft = available.x + (horizontal ? hero.railInset : railInset + railSize + hero.railStageGap);
	const stageRight = split ? base.pane.x - tokens.pane.centerGap * 2 : horizontal
		? right - hero.railInset : summaryRight - summaryWidth - hero.summaryGap;
	const mediaFit: LayoutRect = { x: stageLeft, y: top, width: Math.max(0, stageRight - stageLeft), height: fitHeight };
	const rail = {
		rect: horizontal
			? { x: available.x + railInset, y: top + fitHeight + hero.railStageGap,
				width: Math.max(0, available.width - hero.railInset * 2), height: railSize }
			: { x: available.x + railInset, y: top, width: railSize, height: fitHeight },
		axis: horizontal ? 'horizontal' as const : 'vertical' as const,
		itemSize: railSize, gap: hero.railGap, overflow: 'local-scroll' as const
	};
	const summary: SummaryLayoutConstraint = {
		x: split ? base.pane.x : summaryRight - summaryWidth,
		width: summaryWidth,
		anchor: { y: split ? base.paneBody.y : horizontal
			? rail.rect.y + rail.rect.height + hero.summaryGap : top, alignment: 'start' },
		height: horizontal || split ? { kind: 'natural' } : { kind: 'natural', maxHeight: fitHeight },
		placement: split ? 'pane' : horizontal ? 'flow' : 'floating'
	};
	const submenu: SubmenuLayoutConstraint = split ? {
		x: base.paneSubmenu.x, y: base.paneSubmenu.y, maxWidth: base.paneSubmenu.width,
		height: base.paneSubmenu.height, inlineAlignment: 'center', position: 'fixed'
	} : {
		x: wide ? content.x : insetL ? Math.max(available.x + 12, content.x) : available.x + hero.submenuLeft,
		// In flow the natural height of the summary is added by the document.
		y: (horizontal ? summary.anchor.y : top + fitHeight) + hero.submenuGap,
		maxWidth: wide ? content.width : insetL ? Math.min(content.width, Math.max(0, available.width - 24))
			: Math.max(0, available.width - hero.submenuLeft - hero.submenuRight),
		height: hero.submenuHeight, inlineAlignment: 'start', position: 'document'
	};
	const dock = split ? undefined : {
		surface: { x: available.x + (wide ? railInset : 0), y: available.y,
			width: Math.max(0, available.width - (wide ? railInset * 2 : 0)), height: hero.dockHeight },
		minimap: { x: available.x + railInset, y: available.y + (hero.dockHeight - railSize) / 2,
			width: railSize, height: railSize },
		titleLeft: available.x + railInset + railSize + hero.railStageGap
	};
	const contentStart = horizontal ? { kind: 'after-summary' as const, gap: hero.submenuGap + hero.submenuHeight + hero.submenuAfterGap }
		: split ? { kind: 'pane-body' as const, y: base.paneBody.y }
			: { kind: 'fixed' as const, y: submenu.y + submenu.height + hero.submenuAfterGap };
	return {
		base, layout, composition: split ? 'split' as const : 'flow' as const,
		shortHeightFallback: base.layout === '3xl' && !split,
		mediaFit, rail, summary, submenu, dock, contentStart,
		controls: stageControls(mediaFit.x + mediaFit.width, mediaFit.y),
		content: split ? { x: base.pane.x, width: base.pane.width } : base.content,
		grid: split ? base.paneGrid : base.grid,
		pane: split ? { surface: base.pane, header: base.paneHeader, body: base.paneBody } : undefined,
		scrollOwner: 'document' as const,
		menuFixed: split
	};
}

/** The product and the assembly controls use the same pane edges. The
 * overview keeps its media rail, while the story interpolates to this fit. */
export function interactiveSectionFit(layout: ReturnType<typeof resolveDetailLayout>): LayoutRect {
	const { mediaFit, pane, rail } = layout;
	if (!pane) return mediaFit;
	return { ...mediaFit, x: rail.rect.x, width: mediaFit.x + mediaFit.width - rail.rect.x };
}

function inspectionExtraWidth(layout: ReturnType<typeof resolveResponsiveLayout>) {
	return tokens.layoutMinWidths[layout.layout] >= tokens.layoutMinWidths.m
		? layout.grid.columnWidth + layout.grid.gap : 0;
}

/** One geometry contract for the camera, controls and detached reading panel. */
export function sectionFullscreenLayout(width: number, height: number, side: 'left' | 'right', inspection = false) {
	const stacked = width < 840 || height > width;
	const pad = stacked ? 12 : 24;
	const gap = stacked ? 12 : 24;
	const w = Math.max(1, width - pad * 2), h = Math.max(1, height - pad * 2);
	const extra = inspection && !stacked ? inspectionExtraWidth(resolveResponsiveLayout({ width, height })) : 0;
	const panelWidth = stacked ? w : Math.min(480, Math.round(w * 0.38)) + extra;
	// Leave space for the 40px view switch and its gutter above a right-hand panel.
	const clearance = !stacked && side === 'right' ? 56 : 0;
	const panelHeight = inspection && width < 840 ? Math.max(1, (h - gap) / 2)
		: stacked ? Math.min(width < 840 ? 290 : 520, Math.round(h * 0.39)) : Math.max(1, h - clearance);
	const panelLeft = !stacked && side === 'left';
	const panel = { x: panelLeft ? pad : width - pad - panelWidth,
		y: stacked ? height - pad - panelHeight : pad + clearance, width: panelWidth, height: panelHeight };
	const controls = { x: panelLeft ? pad + panelWidth + gap : pad, y: pad,
		width: stacked ? w : Math.max(1, w - panelWidth - gap),
		height: stacked ? Math.max(1, h - panelHeight - gap) : h };
	const inset = Math.min(52, controls.height * 0.2);
	const model = { ...controls, y: pad + inset, height: controls.height - 2 * inset };
	return { panel, controls, model, stacked };
}

/** A compact split shares one reading viewport between model and bounded panel. */
export function resolveDetailSectionLayout(layout: ReturnType<typeof resolveDetailLayout>, readingTop: number, readingBottom: number) {
	const readingHeight = Math.max(1, readingBottom - readingTop);
	const {width, height} = layout.base.viewport;
	const compact = height > width || layout.layout === 'xs' || layout.layout === 's';
	const availableHeight = Math.max(1, readingHeight - 24);
	const modelHeight = compact ? Math.min(width < 840 ? 300 : 640, availableHeight * (width < 840 ? 0.4 : 0.51)) : layout.mediaFit.height;
	const summaryMax = layout.summary.height.kind === 'natural' ? layout.summary.height.maxHeight : layout.summary.height.value;
	return {
		compact, modelHeight,
		inspectionWidth: layout.summary.width + (layout.pane || compact ? 0 : inspectionExtraWidth(layout.base)),
		inspectionHalfHeight: layout.layout === 'xs' || layout.layout === 's' ? Math.max(1, (availableHeight - 16) / 2) : undefined,
		panelMaxHeight: compact ? Math.max(1, availableHeight - modelHeight - 16)
			: layout.pane ? readingHeight : Math.min(summaryMax ?? availableHeight, availableHeight),
		paneSectionHeight: Math.max(240, Math.min(480, readingHeight * 0.45))
	};
}

/** Ordinary-section carousel geometry; its title strip does not change when the eyebrow changes. */
export function resolveCarouselLayout(input: CarouselLayoutInput) {
	const base = resolveResponsiveLayout(input);
	const layout = base.layout === '3xl' ? '2xl' : base.layout;
	const settings = tokens.carousel.layouts[layout];
	const compact = layout === 'xs' || layout === 's';
	const { content, grid, available } = base;
	const padding = grid.gap;
	const headlineHeight = input.hasHeadline ? grid.headlineLineHeight : 0;
	const headlineGap = input.hasHeadline ? grid.headlineGap : 0;
	const panelReserve = compact ? tokens.carousel.compactEyebrowHeight - tokens.carousel.compactOverlap : 0;
	const sectionTop = input.sectionTop === undefined ? base.breadcrumb.y + base.breadcrumb.height : size(input.sectionTop);
	const shellBudget = base.breadcrumb.y + base.breadcrumb.height - available.y;
	// Reserve a typical page title without measuring any neighbouring sections.
	const pageHeadingReserve = grid.headlineLineHeight + padding * 2;
	const heightOffset = shellBudget + pageHeadingReserve + padding * 2 + headlineHeight + headlineGap + panelReserve
		+ settings.dotsGap + tokens.carousel.dotsHeight + tokens.carousel.nextPreviewHeight
		- (compact ? 0 : tokens.carousel.fullPanelHeightAllowance);
	const fitHeight = clamp(available.height - heightOffset, settings.minHeight, settings.maxHeight);
	const columnX = (column: number) => content.x + padding + (column - 1) * (grid.columnWidth + grid.gap);
	const fitX = compact ? content.x + padding : columnX(settings.fitStartColumn);
	const fitWidth = compact ? Math.max(0, content.width - padding * 2)
		: contentSpanWidth(content.width, settings.fitColumns);
	const fitTop = sectionTop + padding + headlineHeight + headlineGap;
	const mediaFit: LayoutRect = { x: fitX, y: fitTop, width: fitWidth, height: fitHeight };
	const compactHeight = tokens.carousel.compactEyebrowHeight;
	const summary: SummaryLayoutConstraint = {
		x: compact ? fitX + tokens.carousel.compactControlInset : columnX(settings.summaryStartColumn),
		width: compact ? Math.max(0, fitWidth - tokens.carousel.compactControlInset * 2) : contentSpanWidth(content.width, settings.summaryColumns),
		anchor: { y: compact ? fitTop + fitHeight - tokens.carousel.compactOverlap : fitTop + fitHeight / 2, alignment: compact ? 'start' : 'center' },
		height: compact ? { kind: 'fixed', value: compactHeight } : { kind: 'natural', maxHeight: fitHeight },
		placement: compact ? 'compact' : 'floating'
	};
	const dots: SubmenuLayoutConstraint = {
		x: content.x + padding, y: fitTop + fitHeight + panelReserve + settings.dotsGap,
		maxWidth: Math.max(0, content.width - padding * 2), height: tokens.carousel.dotsHeight,
		inlineAlignment: 'center', position: 'document'
	};
	const sectionEnd = dots.y + dots.height + padding;
	return {
		base, layout, content, grid, mediaFit, summary, dots, heightOffset,
		section: { x: content.x, y: sectionTop, width: content.width, height: Math.max(0, sectionEnd - sectionTop) },
		headline: input.hasHeadline ? { x: content.x + padding, y: sectionTop + padding,
			width: Math.max(0, content.width - padding * 2), height: headlineHeight } : undefined,
		sectionEnd, scrollOwner: 'document' as const
	};
}

/** Fullscreen presentation uses the actual viewport layout, independent of the short-detail fallback. */
export function resolveZoomLayout(input: ResponsiveLayoutInput) {
	const base = resolveResponsiveLayout(input);
	const settings = tokens.hero[base.layout];
	const bottom = base.layout === 'xs' || base.layout === 's';
	const { available } = base;
	const inset = settings.zoomInset;
	const minimap: LayoutRect = {
		x: available.x + inset,
		y: bottom ? available.y + available.height - inset - settings.zoomMinimap : available.y + inset,
		width: settings.zoomMinimap, height: settings.zoomMinimap
	};
	return {
		base, interactionArea: available,
		canvas: { x: 0, y: 0, width: base.viewport.width, height: base.viewport.height },
		minimap, minimapAnchor: bottom ? 'bottom-left' as const : 'top-left' as const,
		controls: stageControls(available.x + available.width - inset, available.y + inset)
	};
}

/** Requested source height is used during handoff; intrinsic destination height remains unknown. */
export function resolvePanelHeight(sourceHeight: number, maxHeight?: number) {
	return maxHeight === undefined ? size(sourceHeight) : clamp(size(sourceHeight), 0, size(maxHeight));
}
