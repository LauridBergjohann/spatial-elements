<script lang="ts">
	import { getContext, onDestroy, untrack, type Snippet } from 'svelte';
	import { SECTION_SURFACES, type SectionSurfaceRegistry } from '@page-sections/core';
	import SectionSurfaceGroup from './SectionSurfaceGroup.svelte';
	import { SPATIAL_SPLIT_CONTEXT, type SpatialSplitContext, type SpatialSectionView, type SpatialSectionCallout } from '@spatial-elements/core/spatial-element/spatialSplitSection';
	import { SPATIAL_ELEMENT_SECTION_REGISTRY_KEY, type SpatialElementSectionRegistry } from '@spatial-elements/core/spatial-element/spatialElementSectionRegistry';
	import { STAGE_CONTEXT_KEY, type StageContext } from '@spatial-elements/core/stage/panelContext';
	import { getPanelFocusOpacity, getPanelFocusProgress, getPanelFocusBlur } from '@spatial-elements/core/stage/panelFocusMath';
	interface Props {
		/** Stable lowercase anchor, unique within this SpatialElementPage. */
		id: string;
		/** Accessible section name and navigation label. */
		title: string;
		contentSide?: 'left' | 'right';
		/** Only level 2 appears in the detail submenu. Match the heading in children. */
		headingLevel?: 2 | 3 | 4 | 5 | 6;
		view: SpatialSectionView;
		/** Optional model-to-heading line and matching panel highlight. Omit to disable. */
		callout?: SpatialSectionCallout;
		/** Unrestricted HTML/Svelte content, kept in normal document flow. */
		children: Snippet;
	}
	let { id, title, contentSide = 'right', headingLevel = 2, view, callout, children }: Props = $props();
	const context = getContext<SpatialSplitContext | undefined>(SPATIAL_SPLIT_CONTEXT);
	if (!context) throw new Error('SpatialSplitSection requires a SpatialElementPage parent.');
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
	const split = $derived(context.composition() === 'split');
	$effect(() => surface?.update({ color: split ? 'standard' : 'transparent', size: 'standard' }));
	const active = $derived(context.activeId() === id);
	const focus = $derived(split ? 0 : stage?.getZoomUiFocus?.() ?? 0);
	const progress = $derived(getPanelFocusProgress(focus));
	const opacity = $derived(getPanelFocusOpacity(focus));
	$effect(() => {
		// Re-register metadata updates; stale cleanup cannot remove another section.
		id; JSON.stringify(view); JSON.stringify(callout);
		if (view.zoom !== undefined && (!Number.isFinite(view.zoom) || view.zoom <= 0)) throw new Error('SpatialSectionView.zoom must be finite and positive.');
		if (callout && (callout.anchor.length !== 3 || callout.anchor.some(value => !Number.isFinite(value) || value < 0 || value > 1))) throw new Error('SpatialSectionCallout.anchor must contain three finite bounding-box fractions from 0 to 1.');
		if (element && modelArea) return context.register(() => ({ id, view, callout, element: element!, modelArea: modelArea! }));
	});

</script>

<section bind:this={element} {id} aria-label={title} class="spatial-split-section"
	data-ps-section data-ps-section-surface={surface?.id} data-spatial-element-tab-target data-spatial-split-section
	data-content-side={contentSide} data-callout={callout ? '' : undefined} data-active={active || undefined} data-composition={split ? 'split' : 'flow'}>
	<div bind:this={modelArea} class="spatial-split-model" aria-hidden="true">
		{#if !stage?.isEnhanced?.() && context.fallback()}<img class="spatial-split-poster" src={context.fallback()} alt="" loading="lazy" />{/if}
	</div>
	<div class="spatial-split-content" data-stage-dom-content data-spatial-split-content
		style:opacity={opacity} style:filter={progress ? 'blur(' + getPanelFocusBlur(focus, { width: 440, height: 500 }) + 'px)' : undefined}
		style:transform={progress ? 'perspective(1000px) translateX(' + (contentSide === 'left' ? -1 : 1) * 100 * progress + 'px) translateZ(' + 360 * progress + 'px)' : undefined}
		style:visibility={opacity < 0.01 ? 'hidden' : 'visible'}>
		<SectionSurfaceGroup>{@render children()}</SectionSurfaceGroup>
	</div>
</section>

<style>
	.spatial-split-section { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; box-sizing: border-box; padding-inline: 16px; width: 100%; min-width: 0; margin-block: 24px; scroll-margin-top: var(--spatial-element-section-scroll-offset, 150px); pointer-events: none; }
	.spatial-split-model { min-width: 0; height: clamp(150px, calc(70svh - 120px), 500px); pointer-events: none; }
	.spatial-split-poster { width: 100%; height: 100%; object-fit: contain; }
	.spatial-split-content { box-sizing: border-box; min-width: 0; padding: 24px; border-radius: var(--ps-radius, 16px); background: color-mix(in srgb, var(--spatial-pane-tint, #fff) var(--spatial-pane-tint-opacity, 85%), transparent); backdrop-filter: blur(var(--spatial-pane-blur, 8px)); color: var(--ps-body); pointer-events: auto; overflow-wrap: anywhere; outline: 2px solid transparent; outline-offset: -2px; }
	.spatial-split-content { position: relative; }
	[data-callout] .spatial-split-content::after,
	[data-callout][data-composition='split']::after { content: ''; position: absolute; inset: 0; border: 2px solid var(--spatial-element-accent, var(--ps-primary)); border-radius: inherit; pointer-events: none; opacity: var(--spatial-callout-opacity, 0); }
	.spatial-split-content :global(img), .spatial-split-content :global(video) { max-width: 100%; height: auto; }
	@container ps-content (min-width: 720px) {
		[data-composition='flow'] { width: var(--spatial-split-width, 100%); margin-inline-start: var(--spatial-split-offset, 0px); padding-inline: var(--spatial-split-padding, 16px); }
		[data-composition='flow'] { grid-template-columns: minmax(0, 1fr) minmax(260px, min(44%, var(--spatial-split-panel-width, 440px))); align-items: center; min-height: min(660px, calc(100svh - 140px)); }
		[data-composition='flow'][data-content-side='left'] { grid-template-columns: minmax(260px, min(44%, var(--spatial-split-panel-width, 440px))) minmax(0, 1fr); }
		[data-composition='flow'][data-content-side='left'] .spatial-split-content { grid-column: 1; grid-row: 1; }
		[data-composition='flow'][data-content-side='left'] .spatial-split-model { grid-column: 2; grid-row: 1; }
	}
	[data-composition='split'] { position: relative; display: block; padding: 16px 0; margin-block: 0; border-radius: 0; background: color-mix(in srgb, var(--ps-section-standard) var(--spatial-pane-tint-opacity, 85%), transparent); }
	[data-composition='split'] .spatial-split-model { display: none; }
	[data-composition='split'] .spatial-split-content { padding: 16px var(--ps-grid-gap, 24px); border-radius: 0; background: transparent; backdrop-filter: none; }
	[data-composition='split'][data-callout] .spatial-split-content::after { content: none; }
	[data-composition='split'][data-callout]::after { border-width: 0 0 0 3px; }
</style>
