<script lang="ts">
	import { getContext, onDestroy, untrack } from 'svelte';
	import { SECTION_SURFACES, type SectionSurfaceRegistry } from '@page-sections/core';
	import SectionSurfaceGroup from './SectionSurfaceGroup.svelte';
	import SpatialElementViewToggle from './SpatialElementViewToggle.svelte';
	import { SPATIAL_SPLIT_CONTEXT, type SpatialSplitContext } from '@spatial-elements/core/spatial-element/spatialSplitSection';
	import { SPATIAL_ELEMENT_SECTION_REGISTRY_KEY, type SpatialElementSectionRegistry } from '@spatial-elements/core/spatial-element/spatialElementSectionRegistry';
	import { STAGE_CONTEXT_KEY, STAGE_PANEL_LAYOUT_EVENT, type StageContext } from '@spatial-elements/core/stage/panelContext';
	import { getPanelFocusOpacity, getPanelFocusProgress, getPanelFocusBlur } from '@spatial-elements/core/stage/panelFocusMath';
	import { sectionFullscreenLayout, interactiveSectionFit, resolveDetailLayout } from '@spatial-elements/core/spatial-element/responsiveLayout';
	import { subscribeStageScrollFrame } from '@spatial-elements/core/stage/scrollFrame';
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
	$effect(() => {
		const session = inspection ?? assembly?.parts;
		if (!active || !session) return;
		const escape = (event: KeyboardEvent) => {
			if (event.key !== 'Escape' || event.defaultPrevented || !session.state.selectedItemId) return;
			event.preventDefault();
			event.stopImmediatePropagation();
			session.selectItem();
		};
		window.addEventListener('keydown', escape, true);
		return () => window.removeEventListener('keydown', escape, true);
	});
	let element = $state<HTMLElement>();
	let modelArea = $state<HTMLDivElement>();
	let controlsElement = $state<HTMLDivElement>();
	let panelBody = $state<HTMLDivElement>();
	const standalone = $derived(stage?.sectionFullscreenId?.() === id);
	const split = $derived(context.composition() === 'split');
	$effect(() => surface?.update({ color: split ? 'standard' : 'transparent', size: 'standard' }));
	const active = $derived(inspection ? context.inspectionActiveId() === id : assembly ? context.assemblyActiveId() === id : context.activeId() === id);
	const emphasis = $derived(context.presentationOpacity?.(id) ?? (active ? 1 : 0));
	const focus = $derived(split ? 0 : stage?.getZoomUiFocus?.() ?? 0);
	const progress = $derived(getPanelFocusProgress(focus));
	// Measure once on zoom entry, before perspective changes the panel bounds.
	// Keep the edge fixed while zooming back out.
	let content: HTMLDivElement;
	let exit = $state({ x: 0, y: 0 });
	const zooming = $derived(progress > 0);
	$effect.pre(() => {
		if (!zooming || !content) return;
		const r = content.getBoundingClientRect();
		const left = r.left, right = innerWidth - r.right;
		const top = r.top, bottom = innerHeight - r.bottom;
		exit = Math.min(top, bottom) <= Math.min(left, right) || r.width > innerWidth * 0.75
			? { x: 0, y: top < bottom ? -1 : 1 }
			: { x: left < right ? -1 : 1, y: 0 };
	});
	const opacity = $derived(getPanelFocusOpacity(focus));
	$effect(() => {
		// Re-register metadata updates; stale cleanup cannot remove another section.
		id; inspection; JSON.stringify(view); JSON.stringify(callout);
		if (view.zoom !== undefined && (!Number.isFinite(view.zoom) || view.zoom <= 0)) throw new Error('SpatialSectionView.zoom must be finite and positive.');
		if (callout && (callout.anchor.length !== 3 || callout.anchor.some(value => !Number.isFinite(value) || value < 0 || value > 1))) throw new Error('SpatialSectionCallout.anchor must contain three finite bounding-box fractions from 0 to 1.');
		if (element && modelArea) return context.register(() => ({ id, view, callout, assembly, inspection, element: element!, modelArea: modelArea! }));
	});
	$effect(() => { assembly?.selectedStep; assembly?.overview; assembly?.parts; assembly?.stepFocus; context.refresh(); });
	$effect(() => {
		if (!standalone || !panelBody || !element) return;
		// Move the existing content out of the inert document, keeping its
		// original slot measured so closing fullscreen restores the reading position.
		const node = panelBody, host = node.parentElement!;
		const placeholder = document.createElement('div');
		placeholder.style.height = node.offsetHeight + 'px';
		node.before(placeholder);
		const theme = getComputedStyle(host);
		for (const name of ['--spatial-pane-tint','--spatial-pane-tint-opacity','--spatial-pane-blur','--spatial-element-accent']) {
			node.style.setProperty(name, theme.getPropertyValue(name));
		}
		(element.closest('.stage') ?? document.body).append(node);
		const update = () => {
			const { panel, stacked } = sectionFullscreenLayout(innerWidth, innerHeight, contentSide, !!inspection);
			Object.assign(node.style, {
				left: panel.x + 'px', top: (stacked ? panel.y : panel.y + panel.height / 2) + 'px',
				width: panel.width + 'px', maxHeight: panel.height + 'px',
				height: inspection && innerWidth < 840 ? panel.height + 'px' : 'auto',
				translate: stacked ? 'none' : '0 -50%'
			});
		};
		update();
		window.addEventListener('resize', update);
		return () => {
			window.removeEventListener('resize', update);
			placeholder.replaceWith(node);
			node.removeAttribute('style');
		};
	});
	$effect(() => {
		const node = controlsElement;
		if (!node || !stage?.isEnhanced?.()) return;
		stage.isFullscreen?.();
		const detached = standalone;
		// The stage owns material/zoom projection; the document section bounds the
		// sticky track. Both control rows stay visible together whenever space allows.
		const marker = document.createComment('spatial-section-controls');
		// Read the section's layout while the controls inherit the live stage theme.
		const theme = getComputedStyle(element ?? node);
		const content = element?.querySelector<HTMLElement>('[data-spatial-split-content]');
		node.before(marker);
		// Keep the panel material in its stage while escaping the zoom-cleared document layer.
		(element?.closest('.stage') ?? document.body).append(node);
		let previousLayout = '';
		let previousMeasurement = '';
		const update = () => {
			const metrics = stage?.getLayoutMetrics?.('stable');
			const fit = metrics ? interactiveSectionFit(resolveDetailLayout(metrics)) : undefined;
			const full = detached ? sectionFullscreenLayout(innerWidth, innerHeight, contentSide, !!inspection).controls : undefined;
			const region = modelArea?.getBoundingClientRect();
			const section = context.sectionBounds?.(id) ?? element?.getBoundingClientRect();
			const left = full ? full.x + full.width / 2 : split ? (fit ? fit.x + fit.width / 2 : innerWidth / 4) : (region ? region.left + region.width / 2 : innerWidth / 2);
			const width = full?.width ?? Math.max(0, split ? fit?.width ?? innerWidth / 2 - 32 : region?.width ?? innerWidth - 32);
			const fullscreen = element?.closest('.stage')?.hasAttribute('data-stage-fullscreen');
			node.setAttribute('data-stage-fixed-region', '');
			const footer = !fullscreen && element?.closest('.brand-stage-shell')?.querySelector('.spatial-footer')?.getBoundingClientRect();
			const footerInset = footer && footer.height > 0 ? Math.max(0, innerHeight - footer.top + 16) : 0;
			const readingTop = split && fit ? fit.y : Number.parseFloat(theme.getPropertyValue('--spatial-element-section-scroll-offset')) || 24;
			const stacked = content && modelArea?.parentElement && content.offsetTop >= modelArea.parentElement.offsetTop + modelArea.parentElement.offsetHeight;
			// Beside the model, long copy extends the sticky track. On phones the
			// controls stay in the model slot and never slide over the text below it.
			// 3XL has a separate, persistent model pane. Its controls frame that
			// stage, not the shorter reading row; section ownership still gates them.
			const bounds = split && fit ? { top: fit.y, bottom: fit.y + fit.height } : !stacked ? section : region;
			// The grid centres short panels in the model track. Use the actual panel edge.
			const beside = inspection && content && !stacked && !split && !fullscreen;
			const start = beside ? content.getBoundingClientRect().top : (bounds?.top ?? readingTop) + 8;
			const end = (bounds?.bottom ?? innerHeight) - 8;
			const viewportBottom = innerHeight - Math.max(footerInset, 20);
			const top = full ? full.y : fullscreen ? 16 : Math.max(start, Math.min(readingTop + (beside ? 0 : 8), end - 100));
			const bottom = full ? full.y + full.height : fullscreen ? viewportBottom : Math.min(end, Math.max(viewportBottom, start + 100));
			const height = Math.max(0, bottom - top);
			const layout = `position:fixed;left:${left - width / 2}px;top:${top}px;right:auto;bottom:auto;width:${width}px;height:${height}px;translate:none;--stage-dom-opacity:1;z-index:${detached ? 2147483003 : 10}`;
			if (layout !== previousLayout) {
				node.style.cssText = previousLayout = layout;
			}
			const measurement = [left, width, height, top].map(value => value.toFixed(3)).join(',') + fullscreen;
			if (measurement !== previousMeasurement) {
				previousMeasurement = measurement;
				window.dispatchEvent(new CustomEvent(STAGE_PANEL_LAYOUT_EVENT, { detail: { root: node } }));
			}
		};
		update();
		window.addEventListener('resize', update);
		const observer = inspection && content ? new ResizeObserver(update) : undefined;
		if (content) observer?.observe(content);
		const unsubscribe = subscribeStageScrollFrame(update);
		return () => {
			unsubscribe();
			observer?.disconnect();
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
	data-spatial-feature-section={!assembly && !inspection ? '' : undefined}
	data-content-side={contentSide} data-callout={callout ? '' : undefined} data-active={active || undefined} data-composition={split ? 'split' : 'flow'} style:--spatial-section-emphasis={emphasis}>
	<div class="spatial-split-model-region">
	<div bind:this={modelArea} class="spatial-split-model" aria-hidden="true">
		{#if !stage?.isEnhanced?.() && context.fallback()}<img class="spatial-split-poster" src={context.fallback()} alt="" loading="lazy" />{/if}
	</div>
	{#if controls || (inspection && stage?.isEnhanced?.() && (!split || standalone))}
		<div bind:this={controlsElement} class="spatial-section-controls" inert={stage?.isFullscreen?.() && !standalone} data-section-controls={id} data-stage-dom-content>
			{#if controls}
				{@render controls()}
			{/if}
			{#if standalone || (!split && active && stage?.isEnhanced?.() && opacity > 0.12 && !stage.isFullscreen?.())}
				<div class="section-view" class:standalone data-spatial-inspection-controls={inspection ? '' : undefined}>
					<SpatialElementViewToggle section enabled />
				</div>
			{/if}
		</div>
	{/if}
	</div>
	<div bind:this={content} class="spatial-split-content" data-stage-dom-content data-spatial-split-content
		style:opacity={opacity} style:filter={progress ? 'blur(' + getPanelFocusBlur(focus, { width: 440, height: 500 }) + 'px)' : undefined}
		style:transform-origin={progress ? (exit.y ? 'center ' + (exit.y > 0 ? 'top' : 'bottom') : (exit.x > 0 ? 'left' : 'right') + ' center') : undefined}
		style:transform={progress ? `perspective(1000px) translate3d(${exit.x * 100 * progress}px, ${exit.y * 140 * progress}px, ${360 * progress}px)` : undefined}
		style:visibility={opacity < 0.01 ? 'hidden' : 'visible'}>
		<div bind:this={panelBody} class="spatial-split-panel-body"
			data-assembly-fullscreen-panel={standalone && assembly ? '' : undefined}
			data-inspection-fullscreen-panel={standalone && inspection ? '' : undefined}>
			<SectionSurfaceGroup>{@render children()}</SectionSurfaceGroup>
		</div>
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
	[data-composition='flow']:not([data-spatial-feature-section]) .spatial-split-content { max-height: var(--spatial-split-panel-max-height, calc(100svh - 160px)); }
	.spatial-split-panel-body { min-height: 0; }
	.section-view { position: absolute; top: 0; right: 0; width: 80px; height: 40px; pointer-events: auto; }
	/* The portal has no transform, so this stays relative to the fullscreen viewport. */
	.section-view.standalone { position: fixed; top: 24px; right: 24px; }
	@media (width < 840px) { .section-view.standalone { top: 12px; right: 12px; } }
	[data-assembly-fullscreen-panel], [data-inspection-fullscreen-panel] {
		position: fixed; box-sizing: border-box; z-index: 2147483002; pointer-events: auto;
		padding: clamp(16px, 2vw, 28px); overflow: auto; overscroll-behavior: contain;
		border-radius: var(--ps-radius, 16px); border: 1px solid var(--ps-border);
		background: color-mix(in srgb, var(--spatial-pane-tint, #fff) var(--spatial-pane-tint-opacity, 85%), transparent);
		backdrop-filter: blur(var(--spatial-pane-blur, 8px)); color: var(--ps-body);
		box-shadow: 0 6px 24px #0001; touch-action: pan-y;
	}
	[data-composition='flow']:not([data-spatial-feature-section]) .spatial-split-panel-body { max-height: calc(var(--spatial-split-panel-max-height, 100svh - 160px) - 48px); overflow: auto; }
	[data-composition='flow'][data-spatial-inspection-section] .spatial-split-panel-body { overflow: visible; }
	/* Inspection scrolling stays inside its table; the model slot remains stable. */
	[data-spatial-inspection-section] { align-content: start; }
	[data-spatial-inspection-section] .spatial-split-model-region { align-self: start; }
	@media (width < 840px) {
		[data-spatial-inspection-section] {
			--spatial-split-model-height: var(--spatial-inspection-half-height, calc(50svh - 90px));
			--spatial-split-panel-max-height: var(--spatial-split-model-height);
		}
		[data-spatial-inspection-section] .spatial-split-content {
			height: var(--spatial-split-panel-max-height);
			overflow: auto;
		}
	}
	.spatial-split-content::after,
	[data-composition='split']::after { content: ''; position: absolute; inset: 0; border: 2px solid var(--spatial-element-accent, var(--ps-primary)); border-radius: inherit; pointer-events: none; opacity: 0; }
	.spatial-split-content::after, [data-composition='split']::after { opacity: var(--spatial-section-emphasis, 0); }
	.spatial-split-content :global(img), .spatial-split-content :global(video) { max-width: 100%; height: auto; }
	@container ps-content (min-width: 720px) {
		[data-spatial-inspection-section] { --panel-limit: 52%; --spatial-split-panel-width: var(--spatial-inspection-width); }
		[data-composition='flow'] { width: var(--spatial-split-width, 100%); margin-inline-start: var(--spatial-split-offset, 0px); padding-inline: var(--spatial-split-padding, 16px); }
		[data-composition='flow'] { grid-template-columns: minmax(0, 1fr) minmax(260px, min(var(--panel-limit, 44%), var(--spatial-split-panel-width, 440px))); align-items: center; min-height: var(--spatial-split-model-height, 400px); }
		[data-composition='flow'][data-content-side='left'] { grid-template-columns: minmax(260px, min(var(--panel-limit, 44%), var(--spatial-split-panel-width, 440px))) minmax(0, 1fr); }
		[data-composition='flow'][data-content-side='left'] .spatial-split-content { grid-column: 1; grid-row: 1; }
		[data-composition='flow'][data-content-side='left'] .spatial-split-model-region { grid-column: 2; grid-row: 1; }
	}
	[data-composition='split'] { position: relative; display: grid; align-content: center; min-height: var(--spatial-split-pane-height, 360px); padding: 16px 0; margin-block: 0; border-radius: 0; background: color-mix(in srgb, var(--ps-section-standard) var(--spatial-pane-tint-opacity, 85%), transparent); }
	[data-composition='split'] .spatial-split-model { display: none; }
	[data-composition='split'] .spatial-split-model-region { position: static; }
	[data-composition='split'] .spatial-split-content { padding: 16px var(--ps-grid-gap, 24px); border-radius: 0; background: transparent; backdrop-filter: none; }
	[data-composition='split'] .spatial-split-content::after { content: none; }
	[data-composition='split'] .spatial-split-panel-body { max-height: none; overflow: visible; }
	[data-composition='split']::after { border-width: 0 0 0 3px; }
	[data-spatial-inspection-section][data-composition] { align-content: start; }
	:global([data-spatial-split-compact]) [data-composition='flow'] { grid-template-columns: minmax(0, 1fr); gap: 16px; align-items: start; padding-inline: 8px; min-height: 0; }
	:global([data-spatial-split-compact]) [data-composition='flow'] .spatial-split-model-region { grid-column: 1; grid-row: 1; }
	:global([data-spatial-split-compact]) [data-composition='flow'] .spatial-split-content { grid-column: 1; grid-row: 2; padding: 16px; }
	:global([data-spatial-split-compact]) [data-composition='flow']:not([data-spatial-feature-section]) .spatial-split-panel-body { max-height: calc(var(--spatial-split-panel-max-height) - 32px); }
</style>
