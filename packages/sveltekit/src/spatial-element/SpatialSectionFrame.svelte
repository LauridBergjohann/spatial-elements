<script lang="ts">
	import { getContext, onDestroy, untrack } from 'svelte';
	import { SECTION_SURFACES, type SectionSurfaceRegistry } from '@page-sections/core';
	import SectionSurfaceGroup from './SectionSurfaceGroup.svelte';
	import { SPATIAL_SPLIT_CONTEXT, type SpatialSplitContext } from '@spatial-elements/core/spatial-element/spatialSplitSection';
	import { SPATIAL_ELEMENT_SECTION_REGISTRY_KEY, type SpatialElementSectionRegistry } from '@spatial-elements/core/spatial-element/spatialElementSectionRegistry';
	import { STAGE_CONTEXT_KEY, STAGE_PANEL_LAYOUT_EVENT, type StageContext } from '@spatial-elements/core/stage/panelContext';
	import { getPanelFocusOpacity, getPanelFocusProgress, getPanelFocusBlur } from '@spatial-elements/core/stage/panelFocusMath';
	import { resolveDetailLayout } from '@spatial-elements/core/spatial-element/responsiveLayout';
	import { getStageVisualScrollPosition, subscribeStageScrollFrame } from '@spatial-elements/core/stage/scrollFrame';
	import type { SpatialSectionFrameProps } from './sectionProps.js';
	let { id, title, contentSide = 'right', headingLevel = 2, view, callout, assembly, inspection, controls, children }: SpatialSectionFrameProps = $props();
	const context = getContext<SpatialSplitContext | undefined>(SPATIAL_SPLIT_CONTEXT);
	if (!context) throw new Error('Spatial sections require a SpatialElementPage parent.');
	const registry = getContext<SpatialElementSectionRegistry>(SPATIAL_ELEMENT_SECTION_REGISTRY_KEY);
	const stage = getContext<StageContext | undefined>(STAGE_CONTEXT_KEY);
	const registration = untrack(() => registry.register({ id, title, headingLevel }));
	// Flow interrupts the surface run; the 3XL document joins adjacent sections.
	// Page-sections continues to own the surrounding corners, borders and shadows.
	const surfaces = getContext<SectionSurfaceRegistry | undefined>(SECTION_SURFACES);
	const surface = surfaces?.register({ color: 'transparent', size: 'standard' });
	$effect(() => registration.update({ id, title, headingLevel }));
	onDestroy(() => { registration.unregister(); surface?.unregister(); });
	let element = $state<HTMLElement>();
	let modelArea = $state<HTMLDivElement>();
	let controlsElement = $state<HTMLDivElement>();
	const split = $derived(context.composition() === 'split');
	$effect(() => surface?.update({ color: split ? 'standard' : 'transparent', size: 'standard' }));
	const active = $derived(inspection ? context.inspectionActiveId() === id : assembly ? context.assemblyActiveId() === id : context.activeId() === id);
	const emphasis = $derived(context.presentationOpacity?.(id) ?? (active ? 1 : 0));
	const focus = $derived(split ? 0 : stage?.getZoomUiFocus?.() ?? 0);
	const progress = $derived(getPanelFocusProgress(focus));
	const opacity = $derived(getPanelFocusOpacity(focus));
	$effect(() => {
		// Re-register metadata updates; stale cleanup cannot remove another section.
		id; inspection; JSON.stringify(view); JSON.stringify(callout);
		if (view.zoom !== undefined && (!Number.isFinite(view.zoom) || view.zoom <= 0)) throw new Error('SpatialSectionView.zoom must be finite and positive.');
		if (callout && (callout.anchor.length !== 3 || callout.anchor.some(value => !Number.isFinite(value) || value < 0 || value > 1))) throw new Error('SpatialSectionCallout.anchor must contain three finite bounding-box fractions from 0 to 1.');
		if (element && modelArea) return context.register(() => ({ id, view, callout, assembly, inspection, element: element!, modelArea: modelArea! }));
	});
	$effect(() => { assembly?.selectedStep; context.refresh(); });
	$effect(() => {
		const node = controlsElement;
		if (!node || !stage?.isEnhanced?.()) return;
		stage.isFullscreen?.();
		// Project document-anchored controls into the stage so their panel material
		// still owns zoom travel/blur. They must never escape their section vertically.
		const marker = document.createComment('spatial-section-controls');
		// Read the section's layout while the controls inherit the live stage theme.
		const theme = getComputedStyle(element ?? node);
		node.before(marker);
		// Keep the panel material in its stage while escaping the zoom-cleared document layer.
		(element?.closest('.stage') ?? document.body).append(node);
		let previousLayout = '';
		let previousMeasurement = '';
		const update = () => {
			const metrics = stage?.getLayoutMetrics?.('stable');
			const fit = metrics ? resolveDetailLayout(metrics).mediaFit : undefined;
			const region = modelArea?.getBoundingClientRect();
			const section = context.sectionBounds?.(id) ?? element?.getBoundingClientRect();
			const left = split ? (fit ? fit.x + fit.width / 2 : innerWidth / 4) : (region ? region.left + region.width / 2 : innerWidth / 2);
			const width = Math.max(0, split ? fit?.width ?? innerWidth / 2 - 32 : region?.width ?? innerWidth - 32);
			const fullscreen = element?.closest('.stage')?.hasAttribute('data-stage-fullscreen');
			// Normal controls are cached in document coordinates by the panel renderer.
			// Their portal moves on the same scroll clock, so no per-frame remeasurement is needed.
			node.toggleAttribute('data-stage-fixed-region', Boolean(fullscreen));
			const footer = !fullscreen && element?.closest('.brand-stage-shell')?.querySelector('.spatial-footer')?.getBoundingClientRect();
			const footerInset = footer && footer.height > 0 ? Math.max(0, innerHeight - footer.top + 16) : 0;
			const readingTop = Number.parseFloat(theme.getPropertyValue('--spatial-element-section-scroll-offset')) || 24;
			const bounds = split ? section : region;
			const top = fullscreen ? 16 : (bounds?.top ?? readingTop) + 8;
			const bottom = fullscreen ? innerHeight - Math.max(footerInset, 20) : (bounds?.bottom ?? innerHeight) - 8;
			const height = Math.max(0, bottom - top);
			const layout = `position:fixed;left:${left}px;top:${top}px;right:auto;bottom:auto;width:${width}px;height:${height}px;translate:-50% 0;--stage-dom-opacity:1;z-index:${fullscreen ? 2147483001 : 10}`;
			if (layout !== previousLayout) {
				node.style.cssText = previousLayout = layout;
			}
			const documentTop = top + (fullscreen ? 0 : getStageVisualScrollPosition().scrollY);
			const measurement = [left, width, height, documentTop].map(value => value.toFixed(3)).join(',') + fullscreen;
			if (measurement !== previousMeasurement) {
				previousMeasurement = measurement;
				window.dispatchEvent(new Event(STAGE_PANEL_LAYOUT_EVENT));
			}
		};
		update();
		window.addEventListener('resize', update);
		const unsubscribe = subscribeStageScrollFrame(update);
		return () => {
			unsubscribe();
			window.removeEventListener('resize', update);
			marker.replaceWith(node);
			node.removeAttribute('style'); node.removeAttribute('data-stage-fixed-region');
		};
	});

</script>

<section bind:this={element} {id} aria-label={title} class="spatial-split-section"
	data-ps-section data-ps-section-surface={surface?.id} data-spatial-element-tab-target data-spatial-split-section
	data-spatial-assembly-section={assembly ? '' : undefined}
	data-spatial-inspection-section={inspection ? '' : undefined}
	data-content-side={contentSide} data-callout={callout ? '' : undefined} data-active={active || undefined} data-composition={split ? 'split' : 'flow'} style:--spatial-section-emphasis={emphasis}>
	<div class="spatial-split-model-region">
	<div bind:this={modelArea} class="spatial-split-model" aria-hidden="true">
		{#if !stage?.isEnhanced?.() && context.fallback()}<img class="spatial-split-poster" src={context.fallback()} alt="" loading="lazy" />{/if}
	</div>
	{#if controls}<div bind:this={controlsElement} class="spatial-section-controls" data-stage-dom-content>{@render controls()}</div>{/if}
	</div>
	<div class="spatial-split-content" data-stage-dom-content data-spatial-split-content
		style:opacity={opacity} style:filter={progress ? 'blur(' + getPanelFocusBlur(focus, { width: 440, height: 500 }) + 'px)' : undefined}
		style:transform={progress ? 'perspective(1000px) translateX(' + (contentSide === 'left' ? -1 : 1) * 100 * progress + 'px) translateZ(' + 360 * progress + 'px)' : undefined}
		style:visibility={opacity < 0.01 ? 'hidden' : 'visible'}>
		<SectionSurfaceGroup>{@render children()}</SectionSurfaceGroup>
	</div>
</section>

<style>
	.spatial-split-section { position: relative; }
	.spatial-split-section { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; box-sizing: border-box; padding-inline: 16px; width: 100%; min-width: 0; margin-block: 24px; scroll-margin-top: var(--spatial-element-section-scroll-offset, 150px); pointer-events: none; }
	.spatial-split-model { min-width: 0; height: var(--spatial-split-model-height, calc(100svh - 140px)); pointer-events: none; }
	.spatial-split-model-region { min-width: 0; position: relative; }
	.spatial-section-controls { position: absolute; inset: 8px 0; width: 100%; pointer-events: none; }
	.spatial-split-model-region:has(.spatial-split-poster) .spatial-section-controls { position: relative; inset: auto; translate: none; margin: 12px auto 0; }
	.spatial-split-poster { width: 100%; height: 100%; object-fit: contain; }
	.spatial-split-content { box-sizing: border-box; min-width: 0; padding: 24px; border-radius: var(--ps-radius, 16px); background: color-mix(in srgb, var(--spatial-pane-tint, #fff) var(--spatial-pane-tint-opacity, 85%), transparent); backdrop-filter: blur(var(--spatial-pane-blur, 8px)); color: var(--ps-body); pointer-events: auto; overflow-wrap: anywhere; outline: 2px solid transparent; outline-offset: -2px; }
	.spatial-split-content { position: relative; }
	/* An expanded inventory grows downward without recentering its model slot. */
	[data-spatial-inspection-section] { min-height: var(--spatial-split-reading-height, calc(100svh - 140px)); align-content: start; }
	[data-spatial-inspection-section] .spatial-split-model-region { align-self: start; }
	.spatial-split-content::after,
	[data-composition='split']::after { content: ''; position: absolute; inset: 0; border: 2px solid var(--spatial-element-accent, var(--ps-primary)); border-radius: inherit; pointer-events: none; opacity: 0; }
	.spatial-split-content::after, [data-composition='split']::after { opacity: var(--spatial-section-emphasis, 0); }
	.spatial-split-content :global(img), .spatial-split-content :global(video) { max-width: 100%; height: auto; }
	@container ps-content (min-width: 720px) {
		[data-composition='flow'] { width: var(--spatial-split-width, 100%); margin-inline-start: var(--spatial-split-offset, 0px); padding-inline: var(--spatial-split-padding, 16px); }
		[data-composition='flow'] { grid-template-columns: minmax(0, 1fr) minmax(260px, min(44%, var(--spatial-split-panel-width, 440px))); align-items: center; min-height: max(560px, calc(100svh - 140px)); }
		[data-composition='flow'][data-content-side='left'] { grid-template-columns: minmax(260px, min(44%, var(--spatial-split-panel-width, 440px))) minmax(0, 1fr); }
		[data-composition='flow'][data-content-side='left'] .spatial-split-content { grid-column: 1; grid-row: 1; }
		[data-composition='flow'][data-content-side='left'] .spatial-split-model-region { grid-column: 2; grid-row: 1; }
	}
	[data-composition='split'] { position: relative; display: grid; align-content: center; min-height: max(480px, calc(85svh - 100px)); padding: 16px 0; margin-block: 0; border-radius: 0; background: color-mix(in srgb, var(--ps-section-standard) var(--spatial-pane-tint-opacity, 85%), transparent); }
	[data-composition='split'] .spatial-split-model { display: none; }
	[data-composition='split'] .spatial-split-model-region { position: static; }
	[data-composition='split'] .spatial-split-content { padding: 16px var(--ps-grid-gap, 24px); border-radius: 0; background: transparent; backdrop-filter: none; }
	[data-composition='split'] .spatial-split-content::after { content: none; }
	[data-composition='split']::after { border-width: 0 0 0 3px; }
	[data-spatial-inspection-section][data-composition] { min-height: var(--spatial-split-reading-height, calc(100svh - 140px)); align-content: start; }
</style>
