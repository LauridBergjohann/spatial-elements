<script lang="ts">
	import { getContext, onMount, setContext } from 'svelte';
	import { SPATIAL_SPLIT_CONTEXT, type SpatialSplitRegistration, type DetailSectionFrame } from '@spatial-elements/core/spatial-element/spatialSplitSection';
	import type { StageScrollFrame } from '@spatial-elements/core/stage/scrollFrame';
	import ShoppingCart from '@lucide/svelte/icons/shopping-cart';
	import { SpatialElementPaneController } from '@spatial-elements/core/spatial-element/SpatialElementPaneController';
	import { SpatialElementHeaderFields } from '@spatial-elements/core/spatial-element/SpatialElementHeaderFields';
	import './headerFields.css';
	import { resolveActiveDetailSection } from '@spatial-elements/core/spatial-element/activeDetailSection';
	import { DETAIL_NAVIGATION_PRESENTATION, DetailNavigationPresentation, detailNavigationParentId, type DetailNavigationFrame } from '@spatial-elements/core/spatial-element/DetailNavigationPresentation';
	import { resolveDetailSectionFocus } from '@spatial-elements/core/spatial-element/detailSectionFocus';
	import { resolveActiveAssemblySection } from '@spatial-elements/core/spatial-element/activeAssemblySection';
	import { interactiveSectionFit, resolveDetailLayout, resolveDetailSectionLayout } from '@spatial-elements/core/spatial-element/responsiveLayout';
	import {
		CATALOG_ENDPOINTS,
		type CatalogEndpointRegistry
	} from '@spatial-elements/core/catalog/CatalogEndpointRegistry';
	import type { Snippet } from 'svelte';
	import StageViewport from '../stage/StageViewport.svelte';
	import {
		STAGE_ANCHOR_NAVIGATION_END_EVENT,
		STAGE_ANCHOR_NAVIGATION_EVENT,
		type StageAnchorNavigationDetail
	} from '@spatial-elements/core/stage/scrollAnimation';
	import { getStageVisualScrollPosition, STAGE_SCROLL_PRIORITY, subscribeStageScrollFrame } from '@spatial-elements/core/stage/scrollFrame';
	import SpatialElementBreadcrumbs from './SpatialElementBreadcrumbs.svelte';
	import { useSpatialTheme } from './brandContext.js';
	import SpatialElementMediaRail from './SpatialElementMediaRail.svelte';
	import SpatialElementNativeMedia from './SpatialElementNativeMedia.svelte';
	import { resolveSpatialElementMedia } from '@spatial-elements/core/spatial-element/spatialElementMedia';
	import SpatialElementSummaryPanel from './SpatialElementSummaryPanel.svelte';
	import SpatialElementHelp from './SpatialElementHelp.svelte';
	import SpatialElementStickyHeader from './SpatialElementStickyHeader.svelte';
	import SpatialElementTabs from './SpatialElementTabs.svelte';
	import SectionSurfaceGroup from './SectionSurfaceGroup.svelte';
	import './layout.generated.css';
	import { SpatialElementDockController } from '@spatial-elements/core/spatial-element/SpatialElementDockController';
	import { SPATIAL_ELEMENT_SECTION_REGISTRY_KEY, SpatialElementSectionRegistry } from '@spatial-elements/core/spatial-element/spatialElementSectionRegistry';
	import type { SpatialElementData, SpatialElementMediaItem, SpatialElementSectionNavigationItem } from '@spatial-elements/core/spatial-element/types';
	import { resolveSpatialElementData } from '@spatial-elements/core/spatial-element/spatialElement';
	import { registerSpatialPage } from './spatialPageContext.js';
	import { STAGE_CONTEXT_KEY, type StageContext } from '@spatial-elements/core/stage/panelContext';
	import { getPanelFocusProgress } from '@spatial-elements/core/stage/panelFocusMath';

	import { useSpatialMessages } from './messagesContext.js';
	const readMessages = useSpatialMessages();
	const SPATIAL_ELEMENT_OVERVIEW_SECTION = {
		id: 'overview',
		get title() { return readMessages().navigation.overview; }
	} satisfies SpatialElementSectionNavigationItem;

	interface Props {
		/** Language of this page, including the unhydrated main element. */
		lang?: string;
		/** Accessible name of the breadcrumb navigation. Inherits Page Sections messages. */
		breadcrumbLabel?: string;
		breadcrumbHomeHref?: string;
		breadcrumbHomeLabel?: string;
		/** Complete element document from this page's load function. Registers assets with the enclosing shell. */
		spatialElement: SpatialElementData;
		/** Optional compact controls beside the action in both scroll and 3XL pane headers. */
		headerDetails?: Snippet;
		/** Shared header action icon. Use the same snippet as the summary actionIcon. */
		actionIcon?: Snippet;
		/** Detail sections; sections with headingLevel 2 populate the tab navigation. */
		children?: Snippet;
	}
	let { spatialElement: element, lang, breadcrumbLabel, breadcrumbHomeHref, breadcrumbHomeLabel, children, headerDetails, actionIcon }: Props = $props();
	const readTheme = useSpatialTheme();
	const brand = $derived(readTheme());
	const spatialElement = $derived.by(() => {
		const resolved = resolveSpatialElementData(element, brand.id);
		return { ...resolved, media: resolveSpatialElementMedia(resolved.media) };
	});
	let mediaSelection = $state<{ elementId: string; mediaId: string }>();
	const selectedMedia = $derived(spatialElement.media.find(media =>
		mediaSelection?.elementId === spatialElement.id && media.id === mediaSelection.mediaId) ?? spatialElement.media[0]);
	function selectMedia(media: SpatialElementMediaItem) {
		mediaSelection = { elementId: spatialElement.id, mediaId: media.id };
		// Photo/video mode suspends the stage's story callbacks. Release its
		// display ownership now, without waiting for another scroll event.
		if (media.kind !== 'minimap') {
			contentPresentation = assemblyPresentation = undefined;
			activeSpatialId = activeAssemblyId = activeInspectionId = undefined;
			if (navigationFrame) activeSectionId = navigationPresentation.update(navigationFrame).activeId;
		}
	}
	$effect(() => { if (mediaSelection?.elementId !== element?.id) mediaSelection = undefined; });
	// During route teardown Kit can clear the outgoing page's data before unmount.
	// Read raw assets here, so the parent stage never evaluates outgoing DOM-derived content.
	registerSpatialPage(() => element ? { kind: 'detail', element } : { kind: 'content', hdr: '' });
	const endpoints = getContext<CatalogEndpointRegistry | undefined>(CATALOG_ENDPOINTS);
	const stageContext = getContext<StageContext | undefined>(STAGE_CONTEXT_KEY);
	let sections = $state<SpatialElementSectionNavigationItem[]>([]);
	let activeSectionId = $state<string | undefined>(SPATIAL_ELEMENT_OVERVIEW_SECTION.id);
	let activeSpatialId = $state<string>();
	let activeAssemblyId = $state<string>();
	let activeInspectionId = $state<string>();
	let mainElement: HTMLElement;
	let sectionWidth = $state<number>();
	let tabList = $state<HTMLElement>();
	let splitPane = $state(false);
	let pastOverview = $state(false);
	const contentFocus = $derived(splitPane ? 0 : getPanelFocusProgress(stageContext?.getZoomUiFocus?.() ?? 0));
	// Once the submenu has docked it no longer describes the position of
	// the reading panels. Pick their exit edges before applying zoom travel.
	const zoomingContent = $derived(contentFocus > 0);
	$effect.pre(() => {
		if (!zoomingContent || !mainElement || getStageVisualScrollPosition().scrollY < 1) return;
		const root = mainElement;
		const panels = [...root.querySelectorAll<HTMLElement>('.spatial-element-section-list .content-section')]
			.filter(el => !el.parentElement?.closest('.content-section, [data-spatial-split-section]'));
		const directions = panels.map(el => {
			const box = el.getBoundingClientRect();
			return box.top + box.bottom < innerHeight ? '-1' : '1';
		});
		root.toggleAttribute('data-spatial-independent-panels', true);
		panels.forEach((el, i) => el.dataset.spatialPanelDirection = directions[i]);
		return () => {
			root.removeAttribute('data-spatial-independent-panels');
			panels.forEach(el => delete el.dataset.spatialPanelDirection);
		};
	});
	let dockController = $state.raw<SpatialElementDockController>();
	let paneController = $state.raw<SpatialElementPaneController>();
	const paneTint = $derived(typeof brand.panelTheme.tint === 'number'
		? `#${brand.panelTheme.tint.toString(16).padStart(6, '0')}`
		: typeof brand.panelTheme.tint === 'object' ? brand.panelTheme.tint.getStyle()
			: brand.panelTheme.tint ?? '#ffffff');
	// Theme changes replace the brand object. Depend on its stable identity
	// so the assembly and inspection sessions survive an appearance change.
	const elementIdentity = $derived(`${brand.id}:${spatialElement.id}`);
	const spatialSections = new Set<() => SpatialSplitRegistration>();
	let detailFrame: DetailSectionFrame | undefined;
	let contentPresentation = $state<DetailSectionFrame['contentPresentation']>();
	let assemblyPresentation = $state<DetailSectionFrame['assemblyPresentation']>();
	let sectionGeometry: { id: string; top: number; bottom: number; contentTop: number; contentBottom: number }[] | undefined;
	const modelGeometry = new Map<string, { left: number; top: number; width: number; height: number }>();
	let scrollIntent = 0;
	let lastNativeScrollY = 0;
	setContext(SPATIAL_SPLIT_CONTEXT, {
		register(read: () => SpatialSplitRegistration) {
			spatialSections.add(read); scheduleScrollSpy();
			const resize = new ResizeObserver(scheduleScrollSpy);
			resize.observe(read().element);
			resize.observe(read().modelArea);
			return () => { resize.disconnect(); spatialSections.delete(read); scheduleScrollSpy(); };
		},
		activeId: () => activeSpatialId,
		assemblyActiveId: () => activeAssemblyId,
		inspectionActiveId: () => activeInspectionId,
		presentationOpacity: (id: string) => stageContext?.isEnhanced?.() && contentPresentation?.ownerId === id ? contentPresentation.opacity : 0,
		assemblyOpacity: (id: string) => assemblyPresentation?.id === id ? assemblyPresentation.progress : 0,
		sectionBounds: (id: string) => {
			const bound = sectionGeometry?.find(section => section.id === id);
			const y = getStageVisualScrollPosition().scrollY;
			return bound ? { top: bound.top - y, bottom: bound.bottom - y } : undefined;
		},
		elementKey: () => elementIdentity,
		sequence: () => {
			const definition = spatialElement.modelSequence;
			if (!definition) return undefined;
			const key = elementIdentity;
			return { key, steps: definition.steps, ready: stageContext?.getModelSequence?.(key)?.ready ?? false };
		},
		refresh: scheduleScrollSpy,
		fallback: () => spatialElement.fallbackImage,
		composition: () => splitPane ? 'split' : 'flow'
	});
	let navigationTargetId: string | undefined;
	let navigation: DetailSectionFrame['navigation'];
	let navigationToken = 0;
	let navigationFinished = false;
	let scrollSpyFrame = 0;
	const navigationSections = $derived([SPATIAL_ELEMENT_OVERVIEW_SECTION, ...sections.filter(section => section.headingLevel === 2)]);
	const navigationPresentation = new DetailNavigationPresentation();
	let navigationFrame: DetailNavigationFrame | undefined;
	setContext(DETAIL_NAVIGATION_PRESENTATION, navigationPresentation);

	function navigationParentId(id: string | undefined) {
		return detailNavigationParentId(sections, id);
	}
	const activeNavigationId = $derived(navigationParentId(activeSectionId));
	const sectionRegistry = new SpatialElementSectionRegistry((nextSections) => {
		// Page Sections registers nested images even when they have no heading.
		// They belong to the surrounding section and have no tab of their own.
		sections = nextSections.filter(section => section.headingLevel !== undefined);
	});
	setContext(SPATIAL_ELEMENT_SECTION_REGISTRY_KEY, sectionRegistry);

	$effect(() => {
		if (activeSectionId !== 'overview' && !sections.some(({ id }) => id === activeSectionId)) {
			activeSectionId = SPATIAL_ELEMENT_OVERVIEW_SECTION.id;
		}
	});
	$effect(() => {
		paneController?.setFocus(stageContext?.getZoomUiFocus?.() ?? stageContext?.getZoomFocus?.() ?? 0,
			Boolean(stageContext?.isFullscreen?.()));
	});
	function invokePaneAction() {
		mainElement.querySelector<HTMLElement>('[data-spatial-detail-pane-body] [data-catalog-rich-shared="primary-action"]')?.click();
	}

	function updateActiveSection(frame?: StageScrollFrame) {
		if (!mainElement?.isConnected) return;
		const nativeY = frame?.targetScrollY ?? window.scrollY;
		// Anchor navigation is intentional scrolling; layout restoration uses the
		// same source marker but has no active navigation target.
		if (frame && nativeY !== lastNativeScrollY && (frame.inputSource !== 'navigation' || navigationTargetId)) scrollIntent++;
		lastNativeScrollY = nativeY;
		const metrics = stageContext?.getLayoutMetrics?.('stable');
		const layout = metrics ? resolveDetailLayout(metrics) : undefined;
		const pane = layout?.pane;
		if (layout) {
			mainElement.style.setProperty('--spatial-split-panel-width', layout.summary.width + 'px');
		}
		if (layout?.summary.placement === 'floating') {
			const available = layout.base.available;
			const inset = available.x + available.width - layout.summary.x - layout.summary.width;
			mainElement.style.setProperty('--spatial-split-width', (available.width - 2 * inset) + 'px');
			mainElement.style.setProperty('--spatial-split-offset', (available.x + inset - layout.content.x) + 'px');
			mainElement.style.setProperty('--spatial-split-padding', '0px');
		} else {
			for (const name of ['width', 'offset', 'padding']) mainElement.style.removeProperty('--spatial-split-' + name);
		}
		const offset = pane?.body.y ?? (
			Number.parseFloat(
				getComputedStyle(mainElement).getPropertyValue('--spatial-element-section-scroll-offset')
			) || 24);
		// Android commits browser-bar height changes at the end of a drag.
		// Keep stacked slots, camera anchors and their reading line on the same
		// small viewport throughout. The canvas can resize independently.
		const stacked = window.innerHeight > window.innerWidth || layout?.layout === 'xs' || layout?.layout === 's';
		const readingBottom = pane ? pane.body.y + pane.body.height
			: stacked && metrics ? metrics.height : window.innerHeight;
		const readingHeight = Math.max(1, readingBottom - offset);
		const sectionLayout = layout && resolveDetailSectionLayout(layout, offset, readingBottom);
		if (sectionLayout) {
			mainElement.style.setProperty('--spatial-inspection-width', sectionLayout.inspectionWidth + 'px');
			mainElement.style.setProperty('--spatial-split-model-height', sectionLayout.modelHeight + 'px');
			mainElement.style.setProperty('--spatial-split-panel-max-height', sectionLayout.panelMaxHeight + 'px');
			if (sectionLayout.inspectionHalfHeight !== undefined)
				mainElement.style.setProperty('--spatial-inspection-half-height', sectionLayout.inspectionHalfHeight + 'px');
			else mainElement.style.removeProperty('--spatial-inspection-half-height');
			mainElement.toggleAttribute('data-spatial-split-compact', sectionLayout.compact);
		}
		mainElement.style.setProperty('--spatial-split-reading-height', readingHeight + 'px');
		const paneSectionHeight = sectionLayout?.paneSectionHeight ?? 360;
		mainElement.style.setProperty('--spatial-split-pane-height', paneSectionHeight + 'px');
		const y = getStageVisualScrollPosition().scrollY;
		if (!sectionGeometry) {
			sectionGeometry = sections.flatMap(section => {
				const element = document.getElementById(section.id);
				if (!element) return [];
				const rect = element.getBoundingClientRect();
				const top = (paneController?.neutralY(rect.top) ?? rect.top) + y;
				const bottom = (paneController?.neutralY(rect.bottom) ?? rect.bottom) + y;
				const content = element.querySelector<HTMLElement>('[data-spatial-split-content]');
				const model = element.querySelector<HTMLElement>('.spatial-split-model-region');
				// Offset metrics ignore zoom transforms. On stacked mobile layouts the
				// model slot is the first reading viewport; beside it, use the actual copy.
				const stacked = content && model && content.offsetTop >= model.offsetTop + model.offsetHeight;
				const reading = stacked ? model : content;
				return [{ id: section.id, top, bottom, contentTop: reading ? top + reading.offsetTop : top,
					contentBottom: reading && !stacked ? top + reading.offsetTop + reading.offsetHeight : bottom }];
			});
			modelGeometry.clear();
			for (const read of spatialSections) {
				const section = read(), rect = section.modelArea.getBoundingClientRect();
				modelGeometry.set(section.id, { left: rect.left, top: rect.top + y, width: rect.width, height: rect.height });
			}
		}
		const bounds = sectionGeometry.map(bound => ({ ...bound, top: bound.top - y, bottom: bound.bottom - y }));
		const scrollOwner = document.scrollingElement ?? document.documentElement;
		const nextActiveId = resolveActiveDetailSection(bounds, offset, readingBottom,
			getStageVisualScrollPosition().scrollY,
			Math.max(0, scrollOwner.scrollHeight - scrollOwner.clientHeight),
			SPATIAL_ELEMENT_OVERVIEW_SECTION.id);
		const registrations = [...spatialSections].map(read => read());
		const views = new Map(registrations.map(item => [item.id, item]));
		const maxY = Math.max(0, scrollOwner.scrollHeight - scrollOwner.clientHeight);
		if (navigationFinished && navigation && Math.abs(y - navigation.toY) < 1) {
			navigation = undefined; navigationFinished = false;
		}
		navigationFrame = {
			sections: sectionGeometry.map(bound => ({ ...bound, headingLevel: sections.find(section => section.id === bound.id)?.headingLevel })),
			scrollY: y, maxScrollY: maxY, readingTop: offset, readingBottom,
			navigation: navigation && { ...navigation, targetId: navigationParentId(navigation.targetId) }
		};
		const spatialBounds = bounds.filter(bound => views.has(bound.id));
		// The model and bounded panel form one station on phones. A tall 3XL
		// inventory starts its station near the heading rather than halfway down the list.
		const initialCentre = (bound: typeof spatialBounds[number]) => pane && views.get(bound.id)?.inspection
			? bound.top + Math.min(paneSectionHeight, bound.bottom - bound.top) / 2 : (bound.top + bound.bottom) / 2;
		const first = spatialBounds[0];
		const overview = pane && first ? resolveDetailSectionFocus(offset, readingBottom, initialCentre(first) + y) : undefined;
		const focusLine = overview?.focus ?? (offset + readingBottom) / 2;
		// Match explicit tab/row navigation. A tall inventory must start
		// below the fixed pane header, with its actions clear of the submenu.
		const poseCentre = (bound: typeof spatialBounds[number]) => pane && views.get(bound.id)?.inspection
			? bound.top + Math.min(focusLine - offset, (bound.bottom - bound.top) / 2)
			: (bound.top + bound.bottom) / 2;
		if (overview) mainElement.style.setProperty('--spatial-split-focus-y', focusLine + 'px');
		else mainElement.style.removeProperty('--spatial-split-focus-y');
		// Reserve camera travel without adding blank space to the reading pane.
		const overviewEnd = first ? Math.max(overview?.hold ?? 0, first.contentTop - readingBottom + Math.min(80, readingHeight * 0.1)) : 0;
		// Hide once, at the first split transition. Later gaps and ordinary
		// sections have no spatial owner but still retain the last pose.
		pastOverview = !!pane && !!first && y > overviewEnd;
		if ((pastOverview || views.has(nextActiveId)) && selectedMedia.kind !== 'minimap')
			selectMedia(spatialElement.media.find(media => media.kind === 'minimap')!);
		if (!stageContext?.isEnhanced?.()) {
			activeSpatialId = resolveActiveAssemblySection(bounds.map(bound => ({ ...bound, assembly: views.has(bound.id) })), focusLine, y, maxY, overviewEnd);
			activeAssemblyId = activeSpatialId && views.get(activeSpatialId)?.assembly ? activeSpatialId : undefined;
			activeInspectionId = activeSpatialId && views.get(activeSpatialId)?.inspection ? activeSpatialId : undefined;
		}
		// Enhanced content publishes menu and panel selection together when the
		// stage has resolved this exact story frame. Fallback remains document-led.
		if (!stageContext?.isEnhanced?.() || !registrations.length || selectedMedia.kind !== 'minimap') {
			activeSectionId = navigationPresentation.update(navigationFrame).activeId;
			contentPresentation = undefined;
			if (stageContext?.isEnhanced?.()) activeSpatialId = activeAssemblyId = activeInspectionId = undefined;
		}
		const assembly = activeAssemblyId ? views.get(activeAssemblyId)?.assembly : undefined;
		// The overview uses the same manual-zoom handoff even without spatial sections.
		detailFrame = {
			inspection: activeInspectionId ? views.get(activeInspectionId)?.inspection : undefined,
			assembly: assembly && activeAssemblyId ? { id: activeAssemblyId, selectedStep: assembly.selectedStep } : undefined,
			onPresentation: acceptPresentation,
			activeId: nextActiveId, scrollY: y, nativeScrollY: nativeY, scrollIntent,
			scrollSettled: frame?.settled ?? Math.abs(y - nativeY) < 0.1,
			readingHeight, readingTop: offset, readingBottom, fixedStage: Boolean(pane), documentStage: sectionLayout?.compact,
			// Section selection can lag behind a full-width panel crossing the fixed model.
			modelCovered: !pane && bounds.some(bound => !views.has(bound.id) &&
				bound.top <= focusLine && bound.bottom >= focusLine),
			callouts: registrations, navigation,
			anchors: [{ id: 'overview', scrollY: 0 }, ...spatialBounds.map((bound, index) => ({
				id: bound.id, scrollY: Math.min(maxY, Math.max(0, poseCentre(bound) + y - focusLine)),
				transitionStart: index === 0 ? overviewEnd :
					views.get(spatialBounds[index - 1].id)?.inspection ? spatialBounds[index - 1].bottom + y - readingBottom : undefined, view: views.get(bound.id)?.view,
				top: bound.contentTop, bottom: bound.contentBottom
			}))],
			modelArea: pane ? undefined : views.get(nextActiveId)?.modelArea
		};
		// Without spatial sections the existing hero viewport still owns culling.
		if (layout && spatialBounds.length) {
			const { x: left, y: top, width, height } = layout.mediaFit;
			for (const anchor of detailFrame.anchors) {
				const section = views.get(anchor.id);
				if (pane && (section?.assembly || section?.inspection)) {
					const fit = interactiveSectionFit(layout);
					anchor.modelFrame = { left: fit.x, top: fit.y, width: fit.width, height: fit.height };
					continue;
				}
				const r = pane ? undefined : modelGeometry.get(anchor.id);
				// Compact controls occupy the last row of the in-flow model slot.
				// Keep wheels and other low parts clear of the slider at rest.
				const controlsInset = section?.assembly && sectionLayout?.compact && r ? Math.min(46, r.height * 0.18) : 0;
				const h = r ? Math.min(r.height - controlsInset, height) : height;
				const w = r ? Math.min(r.width, width) : width;
				anchor.modelFrame = r ? { left: r.left + (r.width - w) / 2,
					top: sectionLayout?.compact ? r.top - y : offset + (readingHeight - h) / 2, width: w, height: h }
					: { left, top, width, height };
			}
		}
		if (!frame) stageContext?.refreshDetailSections?.();
	}
	function acceptPresentation(frame: DetailSectionFrame) {
		if (JSON.stringify(assemblyPresentation) !== JSON.stringify(frame.assemblyPresentation)) assemblyPresentation = frame.assemblyPresentation;
		const current = navigationFrame && navigationPresentation.update({ ...navigationFrame,
			scrollY: frame.documentScrollY ?? frame.scrollY, spatial: frame });
		frame.contentPresentation = current && { ownerId: current.spatialOwnerId, opacity: current.opacity };
		if (JSON.stringify(contentPresentation) !== JSON.stringify(frame.contentPresentation)) contentPresentation = frame.contentPresentation;
		if (current) activeSectionId = current.activeId;
		activeSpatialId = current?.spatialOwnerId;
		activeAssemblyId = frame.assembly?.id;
		activeInspectionId = frame.inspection ? frame.story?.ownerId : undefined;
	}

	function handleSectionNavigation(sectionId: string, targetY?: number) {
		if (sectionId !== 'overview' && !sections.some(({ id }) => id === sectionId)) return;
		if (targetY !== undefined) {
			navigation = { token: ++navigationToken, fromY: getStageVisualScrollPosition().scrollY, toY: targetY, targetId: sectionId };
			navigationFinished = false;
		}
		navigationTargetId = sectionId;
		mainElement.toggleAttribute('data-spatial-element-tab-navigation-active', true);
		updateActiveSection();
	}

	function completeSectionNavigation(sectionId: string, cancelled = false) {
		if (navigationTargetId !== sectionId) return;
		navigationTargetId = undefined;
		navigationFinished = true;
		if (cancelled) navigation = undefined;
		mainElement.removeAttribute('data-spatial-element-tab-navigation-active');
		scheduleScrollSpy();
	}
	function scheduleScrollSpy() {
		sectionGeometry = undefined;
		cancelAnimationFrame(scrollSpyFrame);
		scrollSpyFrame = requestAnimationFrame(() => updateActiveSection());
	}

	// The persistent stage must not subscribe to a page's derived media graph.
	// Publish only the value. Otherwise a run of identical minimap selections
	// can retain every previous page and its detached split-section nodes.
	$effect.pre(() => {
		const kind = element ? selectedMedia.kind : 'minimap';
		return stageContext?.registerDetailMedia?.(() => kind);
	});

	// Kit can reuse this page when following a related card to another detail.
	$effect(() => {
		const dock = dockController;
		if (dock) return endpoints?.registerPresentation(
			{ brandId: brand.id, spatialElementId: spatialElement.id },
			() => dock.getPresentation().composition
		);
	});

	onMount(() => {
		lastNativeScrollY = window.scrollY;
		const unregisterSections = stageContext?.registerDetailSections?.(() => detailFrame);
		const sectionResize = new ResizeObserver(scheduleScrollSpy);
		sectionResize.observe(mainElement);
		const headerFields = new SpatialElementHeaderFields(mainElement);
		headerFields.start();
        const orderSections = () => sectionRegistry.order([...mainElement.querySelectorAll<HTMLElement>('[data-ps-section]')].map(node => node.id));
        const sectionOrder = new MutationObserver(orderSections);
        sectionOrder.observe(mainElement, { childList: true, subtree: true });
        orderSections();
		paneController = new SpatialElementPaneController(mainElement,
			() => stageContext?.getLayoutMetrics?.('stable'), (split) => { splitPane = split; });
		paneController.start();
		const dock = new SpatialElementDockController(mainElement, () => stageContext?.getLayoutMetrics?.('stable'), () => tabList);
		dock.start();
		dockController = dock;
		const handleAnchorNavigation = (event: Event) => {
			const detail = (event as CustomEvent<StageAnchorNavigationDetail>).detail;
			handleSectionNavigation(detail.targetId, detail.targetY);
		};
		const handleAnchorNavigationEnd = (event: Event) => {
			completeSectionNavigation(
				(event as CustomEvent<StageAnchorNavigationDetail>).detail.targetId,
				(event as CustomEvent<StageAnchorNavigationDetail>).detail.cancelled
			);
		};
		window.addEventListener(STAGE_ANCHOR_NAVIGATION_EVENT, handleAnchorNavigation);
		window.addEventListener(STAGE_ANCHOR_NAVIGATION_END_EVENT, handleAnchorNavigationEnd);

		const stopScrollSpy = subscribeStageScrollFrame(
			updateActiveSection,
			STAGE_SCROLL_PRIORITY.dock + 1
		);
		const updateAfterResize = scheduleScrollSpy;
		window.addEventListener('resize', updateAfterResize, { passive: true });
		scheduleScrollSpy();

		return () => {
			headerFields.destroy();
			sectionOrder.disconnect();
			sectionResize.disconnect(); unregisterSections?.(); spatialSections.clear();
			detailFrame = undefined;
			paneController?.destroy();
			cancelAnimationFrame(scrollSpyFrame);
			window.removeEventListener(STAGE_ANCHOR_NAVIGATION_EVENT, handleAnchorNavigation);
			window.removeEventListener(STAGE_ANCHOR_NAVIGATION_END_EVENT, handleAnchorNavigationEnd);
			stopScrollSpy();
			window.removeEventListener('resize', updateAfterResize);
			dock.destroy();
		};
	});
</script>

<svelte:head>
	<title>{spatialElement.pageTitle}</title>
</svelte:head>

<main
	{lang}
	bind:this={mainElement}
	id={SPATIAL_ELEMENT_OVERVIEW_SECTION.id}
	data-stage-scroll-top
	class="spatial-element-main"
	data-spatial-element-root
	data-spatial-element-id={spatialElement.id}
	data-brand-id={spatialElement.brandId}
	data-spatial-split-context={spatialSections.size > 0 || undefined}
	data-spatial-selected-media={selectedMedia.kind}
	data-spatial-content-zooming={contentFocus > 0 || undefined}
	style:--spatial-pane-tint={paneTint}
	style:--spatial-pane-tint-opacity={`${Math.min(1, Math.max(0.8, brand.panelTheme.tintOpacity ?? 0.28)) * 100}%`}
	style:--spatial-pane-blur={`${Math.min(100, Math.max(0, brand.panelTheme.backdropBlur ?? 5))}px`}
	style:--spatial-detail-content-fallback-travel={`${contentFocus * 60}svh`}
	style:--spatial-detail-content-blur={contentFocus > 0 ? `blur(${contentFocus * 4}px)` : 'none'}
>
	<div class="spatial-element-pane-heading" data-spatial-detail-pane-header data-spatial-detail-fixed data-spatial-element-handoff-header>
		<SpatialElementBreadcrumbs homeHref={breadcrumbHomeHref} homeLabel={breadcrumbHomeLabel} label={breadcrumbLabel} items={spatialElement.breadcrumbs} focusReactive={!splitPane} />
		<div class="spatial-element-pane-title-row">
			<div class="spatial-element-pane-copy">
			<p class="spatial-element-pane-title">{spatialElement.title}</p>
			{#if spatialElement.eyebrow}<p class="spatial-element-pane-eyebrow">{spatialElement.eyebrow}</p>{/if}
			</div>
			{#if headerDetails}<div class="spatial-element-pane-order">{@render headerDetails()}</div>{/if}
			{#if spatialElement.action}
				<button type="button" class="spatial-element-pane-action" data-spatial-element-dock-action onclick={invokePaneAction}
					aria-label={spatialElement.action.ariaLabel ?? spatialElement.action.label}>
					{#if actionIcon}{@render actionIcon()}{:else}<ShoppingCart size={24} aria-hidden="true" />{/if}
				</button>
			{/if}
		</div>
	</div>
	<SpatialElementStickyHeader {headerDetails} {actionIcon} {activeSectionId} {spatialElement} sections={navigationSections} />
	<div class="spatial-element-pane-surface" data-spatial-detail-pane-surface data-spatial-detail-fixed aria-hidden="true"></div>
	<div class="spatial-element-pane-cover spatial-element-pane-cover-top" data-spatial-detail-fixed aria-hidden="true"></div>
	<div class="spatial-element-pane-cover spatial-element-pane-cover-bottom" data-spatial-detail-fixed aria-hidden="true"></div>
	<div class="spatial-element-presentation">
	<section
		class="spatial-element-hero"
		data-spatial-element-tab-target
		aria-labelledby="spatial-element-title"
		data-spatial-detail-media-region
		data-spatial-detail-fixed
	>
		<SpatialElementMediaRail
			{spatialElement}
			selectedId={selectedMedia.id}
			onselect={selectMedia}
			overview={activeSectionId === 'overview'}
			sectionMode={splitPane && pastOverview}
		/>

		<StageViewport
			catalogEndpoint={{
				brandId: brand.id,
				spatialElementId: spatialElement.id,
				slot: 'detail.hero',
				role: 'geometry'
			}}
			class="spatial-element-visual"
			data-catalog-geometry
			data-spatial-element-id={spatialElement.id}
			data-catalog-slot="detail.hero"
			fallbackSrc={selectedMedia.kind === 'minimap' ? spatialElement.fallbackImage : undefined}
			fallbackAlt={`${brand.name} ${spatialElement.title}`}
			aria-hidden={selectedMedia.kind === 'minimap' && !spatialElement.fallbackImage ? 'true' : undefined}
		>
			{#if selectedMedia.kind !== 'minimap'}
				{#key `${spatialElement.id}:${selectedMedia.id}`}<SpatialElementNativeMedia media={selectedMedia} />{/key}
			{/if}
		</StageViewport>

		{#key spatialElement.id}<SpatialElementHelp active={selectedMedia.kind === 'minimap'} />{/key}
	</section>
	<div class="spatial-element-pane-body" data-spatial-detail-pane-body data-stage-scroll-viewport>
		{#key spatialElement.id}<SpatialElementSummaryPanel {spatialElement} nativeContent={splitPane} />{/key}
	<div class="spatial-element-content">
		<div class="spatial-element-section-viewport" bind:clientWidth={sectionWidth}
			style:--spatial-section-viewport-width={sectionWidth ? sectionWidth + 'px' : undefined}>
		<div class="spatial-element-section-list spatial-content-width spatial-content-container" data-catalog-transition-dom="enter"
			style:--spatial-panel-travel={`${contentFocus * 60}svh`}>
			<SectionSurfaceGroup>{@render children?.()}</SectionSurfaceGroup>
		</div>
		</div>
		<!-- Read after the section snippet has registered its metadata during SSR. -->
		<SpatialElementTabs bind:tabList activeSectionId={activeNavigationId}
			sections={[SPATIAL_ELEMENT_OVERVIEW_SECTION, ...sections.filter(section => section.headingLevel === 2)]} />
	</div>
	</div>
	</div>
	<div class="spatial-element-pane-submenu-shell" data-spatial-detail-pane-submenu-shell data-spatial-detail-fixed>
		<div class="spatial-element-pane-submenu" data-spatial-detail-pane-submenu aria-hidden="true" inert></div>
	</div>
</main>

<style>
	/* Forward only through the layout boxes that position the reading column.
	 * The hero, media rail, panel text and product images need no inherited
	 * travel updates when the camera moves. */
	@property --spatial-detail-content-travel { syntax: '*'; inherits: false; }
	@property --spatial-detail-content-fallback-travel { syntax: '*'; inherits: false; }
	@property --spatial-detail-content-blur { syntax: '*'; inherits: false; }
	.spatial-element-presentation, .spatial-element-pane-body, .spatial-element-content,
	.spatial-element-section-viewport, .spatial-element-section-list {
		--spatial-detail-content-travel: inherit;
		--spatial-detail-content-fallback-travel: inherit;
		--spatial-detail-content-blur: inherit;
	}
	.spatial-element-section-list {
		--spatial-section-blur: var(--spatial-detail-content-blur, none);
	}
	.spatial-element-main:has(:global([data-spatial-split-section])) { --spatial-detail-content-travel: 0px !important; --spatial-detail-content-fallback-travel: 0px !important; }
	.spatial-element-main {
		--spatial-element-section-scroll-offset: calc(var(--spatial-detail-dock-height) + var(--spatial-detail-submenu-height) + var(--spatial-detail-submenu-after-gap));
		/* Resolve here, where the controller writes the actual dock height.
		 * At the outer theme root the variable still has its 150px fallback. */
		--ps-scroll-offset: var(--spatial-element-section-scroll-offset);
		scroll-margin-top: var(--spatial-element-section-scroll-offset);
		width: 100%;
		margin: 0;
	}
	.spatial-element-presentation { position: relative; }
	.spatial-element-pane-heading { display: contents; }
	.spatial-element-pane-title-row, .spatial-element-pane-surface,
	.spatial-element-pane-cover, .spatial-element-pane-submenu-shell { display: none; }

	.spatial-element-hero {
		position: relative;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		width: 100%;
	}

	.spatial-element-content {
		display: flex;
		flex-direction: column;
		width: 100%;
	}

	.spatial-element-section-list {
		order: 2;
		margin-top: var(--spatial-detail-submenu-after-gap, 0px);
		translate: 0 var(--spatial-detail-content-travel, var(--spatial-detail-content-fallback-travel, 0px));
	}
	.spatial-element-section-viewport { order: 2; display: flow-root; }
	/* Account for classic scrollbars. Page Sections centres the surface
	 * independently of its content and owns the joined corners. */
	.spatial-element-section-list :global(.ps-section[data-background-size='full'] > .ps-section-surface) {
		width: var(--spatial-section-viewport-width, 100vw);
	}
	/* Paint a bottom extension without changing scrollHeight. The virtual
	 * document measures overflow, so an enlarged absolute surface would simply
	 * move the footer farther away. Match the final stop of a gradient. */
	@media (width < 2300px) {
		.spatial-element-section-list > :global([data-ps-section-group] > [data-background-size='full']:nth-last-child(1 of [data-ps-section]) > .ps-section-surface)::after {
			content: '';
			position: absolute;
			inset: auto 0 0;
			height: var(--spatial-footer-overlap, 0px);
			box-shadow: 0 var(--spatial-footer-overlap, 0px) var(--spatial-footer-color, transparent);
		}
		.spatial-element-section-list :global([data-background-color='standard' i] > .ps-section-surface),
		.spatial-element-section-list :global([data-background-color$='ToStandard'] > .ps-section-surface) {
			--spatial-footer-color: var(--ps-section-standard);
		}
		.spatial-element-section-list :global([data-background-color='muted' i] > .ps-section-surface),
		.spatial-element-section-list :global([data-background-color$='ToMuted'] > .ps-section-surface) {
			--spatial-footer-color: var(--ps-section-muted);
		}
	}
	@media (min-width: 2300px) {
		.spatial-element-section-list :global(.ps-section[data-background-size='full'] > .ps-section-surface) {
			width: 100%;
		}
	}
	:global([data-spatial-independent-panels]) .spatial-element-section-list { translate: none; }
	:global([data-spatial-independent-panels]) .spatial-element-section-list :global(.content-section[data-spatial-panel-direction]) {
		translate: 0 var(--spatial-panel-travel);
	}
	:global([data-spatial-independent-panels]) .spatial-element-section-list :global(.content-section[data-spatial-panel-direction="-1"]) {
		translate: 0 calc(-1 * var(--spatial-panel-travel));
	}
	/* Keep translated sections from extending the document's scroll range. */
	[data-spatial-content-zooming] .spatial-element-section-viewport { overflow: clip; }
	/* Filter only nearby sections, not the full document-sized layer. Offscreen
	 * sections retain backdrop culling; text is crisp at rest. */
	.spatial-element-section-list :global(.content-section[data-spatial-element-section-near-viewport]) {
		filter: var(--spatial-section-blur, none);
	}

	.spatial-element-content :global(.spatial-element-tabs-anchor) {
		order: 1;
	}

	.spatial-element-section-list :global(.content-section:first-child) {
		margin-top: 0;
	}

	.spatial-element-hero :global(.spatial-element-visual) {
		order: -1;
		flex: none;
		margin-left: var(--spatial-detail-fit-left);
		width: calc(100% - var(--spatial-detail-fit-left) - var(--spatial-detail-fit-right));
		height: var(--spatial-detail-fit-height);
		min-height: 0;
		background: transparent;
		pointer-events: none;
	}
	@media (width < 840px) { .spatial-element-content { padding-top: 0; } }
	@media (min-width: 840px) {
		.spatial-element-hero { height: var(--spatial-detail-fit-height); }
		.spatial-element-content { padding-top: 8px; }
		.spatial-element-content :global(.spatial-element-tabs-anchor) { margin-left: 8px; max-width: calc(100% - 16px); }
	}
	@media (min-width: 1200px) {
		.spatial-element-content :global(.spatial-element-tabs-anchor) { max-width: calc(100% - 32px); }
	}
	@media (min-width: 1600px) {
		.spatial-element-content { padding-top: 12px; }
	}
	@media (min-width: 1537px) {
		.spatial-element-content :global(.spatial-element-tabs-anchor) { margin-left: max(12px, calc((100% - var(--spatial-detail-content-width)) / 2)); max-width: min(var(--spatial-detail-content-width), calc(100% - 24px)); }
	}
</style>
