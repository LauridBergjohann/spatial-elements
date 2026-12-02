<script lang="ts">
	import { page } from '$app/state';
	import { resolveSpatialThemeRadii } from '@spatial-elements/core/spatial-element/spatialTheme';
	import { onMount, getContext } from 'svelte';
	import { STAGE_CONTEXT_KEY, type StageContext } from '@spatial-elements/core/stage/panelContext';
	import SpatialSummarySlot from './SpatialSummarySlot.svelte';
	import Panel from '../stage/Panel.svelte';
	import { useSpatialTheme } from './brandContext.js';
	import type { ResolvedSpatialElementData as SpatialElementData } from '@spatial-elements/core/spatial-element/spatialElement';

	let { spatialElement, nativeContent = false }: { spatialElement: SpatialElementData; nativeContent?: boolean } = $props();
	const readTheme = useSpatialTheme();
	const theme = $derived(readTheme());
	const stage = getContext<StageContext | undefined>(STAGE_CONTEXT_KEY);
	const sequenceKey = $derived(`${theme.id}:${spatialElement.id}`);
	const sequenceState = $derived(stage?.getModelSequence?.(sequenceKey));
	const model = $derived.by(() => {
		if (!spatialElement.modelSequence) return undefined;
		const key = sequenceKey;
		return { sequence: {
			step: sequenceState?.step ?? spatialElement.modelSequence.steps,
			steps: spatialElement.modelSequence.steps,
			ready: Boolean(sequenceState?.ready && stage?.isEnhanced?.()),
			setStep: (step: number) => stage?.setModelSequenceStep?.(key, step) ?? false
		} };
	});
	const radii = $derived(resolveSpatialThemeRadii(theme));
	const contentInset = $derived(theme.panelShape.contentInset ?? Math.max(16, Math.round(theme.panelShape.radius * 0.7)));
	let presentation = $state<HTMLDivElement>(null!);
	let panelHeight = $state<number>();
	let viewportWidth = $state<number>();

	onMount(() => {
		// The stage reparents the rendered content. Keep its layout placeholder in
		// sync using untransformed content size, including wrapping and font loads.
		// Explicit ownership transfers finish their reflow before revealing pixels.
		// offsetHeight is untransformed, unlike the projected CSS3D bounding box.
		const measureTransfer = () => { if (!presentation.getClientRects().length) return; panelHeight = presentation.offsetHeight + contentInset * 2; };
		measureTransfer();
		presentation.addEventListener('spatial-summary-measure', measureTransfer);
		const observer = new ResizeObserver(([entry]) => {
			// CSS3D culling sets display:none; this is not a content resize.
			if (!presentation.getClientRects().length) return;
			const height = entry.borderBoxSize?.[0]?.blockSize ?? presentation.offsetHeight;
			panelHeight = Math.ceil(height + contentInset * 2);
		});
		observer.observe(presentation);
		return () => { observer.disconnect(); presentation.removeEventListener('spatial-summary-measure', measureTransfer); };
	});
</script>

<svelte:window bind:innerWidth={viewportWidth} />

<div class="spatial-element-aside" data-spatial-summary-aside style:--summary-panel-height={panelHeight === undefined ? undefined : `${panelHeight}px`}>
	<Panel
		{nativeContent}
		surface={nativeContent ? 'frosted' : undefined}
		catalogEndpoint={{
			brandId: theme.id,
			spatialElementId: spatialElement.id,
			slot: 'detail.summary',
			role: 'summary-surface'
		}}
		pointerReactive={false}
		focusReactive={!nativeContent}
		transitionGroup="shared"
		class="spatial-element-panel"
		shape={{ ...theme.panelShape, radius: radii.panel, squareBottom: viewportWidth !== undefined && viewportWidth < 840, contentInset }}
		theme={theme.panelTheme}
		contentClass="stage-panel-content spatial-element-content"
		aria-labelledby="spatial-element-title"
		data-spatial-element-hero-panel-content
		data-shared-role="summary-surface"
		data-spatial-element-id={spatialElement.id}
	>
		<SpatialSummarySlot instanceKey={`detail:${theme.id}:${spatialElement.id}`} bind:element={presentation}
			context={{ spatialElement, model, contentInset, heading: 'h1', mode: 'detail', detailHref: page.url.pathname,
				address: (role) => ({ brandId: theme.id, spatialElementId: spatialElement.id, slot: 'detail.summary', role }) }} />
	</Panel>
</div>

<style>
	.spatial-element-aside {
		position: relative;
		min-width: 0;
		width: var(--spatial-detail-summary-width);
		margin-top: var(--spatial-detail-summary-gap);
		margin-inline: auto;
	}

	:global(.spatial-element-panel) {
		position: relative;
		width: 100%;
		height: var(--summary-panel-height, auto);
		max-height: var(--spatial-detail-summary-max-height);
		min-height: 0;
		pointer-events: auto;
	}

	:global(.spatial-element-content) {
		position: relative;
		display: block;
		overflow: visible;
		color: color-mix(in srgb, var(--spatial-element-ink) 92%, transparent);
	}


	@media (min-width: 840px) {
		.spatial-element-aside { position: absolute; top: 0; right: var(--spatial-detail-summary-right); margin: 0; }
	}
	@media (width < 840px) {
		:global(.spatial-element-panel .stage-panel-surface), :global(.spatial-element-panel) {
			border-bottom-left-radius: 0; border-bottom-right-radius: 0;
		}
	}
</style>
