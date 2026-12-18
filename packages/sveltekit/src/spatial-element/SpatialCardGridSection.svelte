<script lang="ts">
	import {
		resolveSpatialCollection,
		type SpatialCollectionEntry
	} from '@spatial-elements/core/spatial-element/spatialContent';
	import { retainListDeviceOrientation } from '@spatial-elements/core/catalog/listDeviceOrientation';
	import Section from './Section.svelte';
	import SpatialSceneMedia from './SpatialSceneMedia.svelte';
	import { useCatalogNavigation } from '../catalog/catalogNavigation.js';
	import { Card, ContentGrid, ContentBlock } from '@page-sections/svelte';
	import type { SpatialCardGridOptions } from './spatialCardGrid.js';
	import SpatialElementCard from './SpatialElementCard.svelte';
	import type { SpatialElementSectionDefinition } from '@spatial-elements/core/spatial-element/types';
	interface Props extends SpatialCardGridOptions {
		/** Unique page-local anchor, heading and optional CSS appearance overrides. */
		section: SpatialElementSectionDefinition;
		/** Project element documents with getSpatialListItems; assets register automatically. */
		list: readonly SpatialCollectionEntry[];
	}
	let {
		section,
		list: entries,
		cardSize = 'm',
		cardShadow = false,
		itemSpan,
		textAlign = 'start',
		contentPlacement = 'below',
		textTone = 'light',
		mediaAspect = '1/1',
		mediaFit = 'contain',
		cardTone = 'standard'
	}: Props = $props();
	const list = $derived(resolveSpatialCollection(entries));
	const { href } = useCatalogNavigation();
	const reserveEyebrow = $derived(
		cardSize !== 's' && list.some((item) => Boolean(item.eyebrow?.trim()))
	);
	let catalog: HTMLDivElement;
	$effect(() => {
		if (catalog)
			return retainListDeviceOrientation(catalog.querySelector<HTMLElement>('.catalog')!, () => {});
	});
</script>

<Section {section} presentation="list">
	<div bind:this={catalog} style="display: contents">
		<ContentGrid
			class="catalog"
			data-device-orientation=""
			data-card-size={cardSize}
			data-card-text-align={textAlign}
		>
			{#each list as spatialElement, index (spatialElement.itemKey ?? spatialElement.id)}
				{@const occurrence = JSON.stringify([
					section.id,
					spatialElement.itemKey ?? spatialElement.id
				])}
				{#snippet card()}
					{#if spatialElement.scene}
						{@const scene = spatialElement.scene}
						<div class="scene-placement" data-ps-card-size={cardSize}>
							<Card
								item={{
									...spatialElement,
									href: spatialElement.href ? href(spatialElement.href) : undefined
								}}
								{cardSize}
								{textAlign}
								{mediaAspect}
								{mediaFit}
								{contentPlacement}
								{textTone}
								{reserveEyebrow}
								tone={cardTone}
								shadow={cardShadow}
								mediaHoverZoom={false}
								class="spatial-scene-card"
								headingLevel={3}
								onready={({ root }) => {
									for (const link of root.querySelectorAll<HTMLAnchorElement>(
										'.primary-link, .media-link, .copy-link'
									)) {
										link.dataset.sceneSource = occurrence;
										link.dataset.catalogFocusKey =
											(link.classList.contains('media-link') ? 'scene-media:' : 'scene:') +
											occurrence;
									}
								}}
								onclick={(event) => {
									const selection = window.getSelection();
									if (
										event.detail &&
										selection &&
										!selection.isCollapsed &&
										event.currentTarget.contains(selection.anchorNode)
									)
										event.preventDefault();
								}}
							>
								{#snippet media()}<SpatialSceneMedia {scene} {occurrence} />{/snippet}
							</Card>
						</div>
					{:else}
						<SpatialElementCard
							{spatialElement}
							{cardSize}
							{cardShadow}
							{textAlign}
							{contentPlacement}
							{textTone}
							{mediaAspect}
							{mediaFit}
							{reserveEyebrow}
							{cardTone}
							order={index}
							{occurrence}
						/>
					{/if}
				{/snippet}
				{#if itemSpan !== undefined}<ContentBlock span={itemSpan}>{@render card()}</ContentBlock>
				{:else}{@render card()}{/if}
			{/each}
		</ContentGrid>
	</div>
</Section>

<style>
	:global(.catalog .ps-card[data-spatial-rotatable]) {
		touch-action: pan-y pinch-zoom;
	}
	:global(.catalog .ps-card[data-spatial-dragging]),
	:global(.catalog .ps-card[data-spatial-dragging] *) {
		cursor: grabbing !important;
		user-select: none;
		-webkit-user-select: none;
	}
	.scene-placement {
		/* Give the border and the canvas a common, stable compositing origin.
		 * WebKit otherwise rounds fractional grid rows again on hover. */
		transform: translateZ(0);
		isolation: isolate;
		min-height: 0;
		grid-column: span var(--ps-card-span, 1);
		min-width: 0;
		align-self: stretch;
		display: grid;
	}
	/* Both the surface and the outline above the media have their own border. */
	:global(.catalog .ps-card[data-linked='true']) {
		--spatial-emphasis: var(--spatial-card-proximity, 0%);
		--spatial-outline: color-mix(
			in srgb,
			var(--ps-accent) var(--spatial-emphasis),
			var(--ps-border)
		);
	}
	/* A changing shadow extent makes WebKit reposition the backing layer of
	 * neighbouring grid cells. Keep the shadow bounds fixed and fade the glow. */
	:global(.catalog .ps-card[data-linked='true'] > [data-ps-card-part='surface']) {
		box-shadow: none !important;
		transition-property: border-color;
	}
	:global(
		.catalog .ps-card[data-linked='true'][data-shadow='true'] > [data-ps-card-part='surface']
	) {
		box-shadow: var(--ps-surface-shadow, var(--ps-default-surface-shadow)) !important;
	}
	:global(
		.catalog
			.ps-card[data-linked='true']:is(
				[data-mouse-hover],
				:has(:focus-visible:not([data-spatial-quiet-focus]))
			)
	) {
		--spatial-emphasis: 100%;
	}
	@media (hover: hover) {
		:global(.catalog .ps-card[data-linked='true']:hover) {
			--spatial-emphasis: 100%;
		}
	}
	:global(.catalog .ps-card[data-linked='true']::after),
	:global(.catalog .ps-card[data-linked='true'] > [data-ps-card-part='surface']) {
		border-color: var(--spatial-outline);
	}
	:global(.catalog .ps-card[data-linked='true'] > [data-ps-card-part='surface']::after) {
		content: '';
		position: absolute;
		inset: -1px;
		border-radius: inherit;
		box-shadow:
			inset 0 0 0 1px color-mix(in srgb, var(--ps-accent) 25%, transparent),
			0 0 18px color-mix(in srgb, var(--ps-accent) 18%, transparent);
		opacity: var(--spatial-emphasis);
		transition: opacity 120ms ease-out;
	}
	@media (prefers-reduced-motion: reduce) {
		:global(.catalog .ps-card[data-linked='true'] > [data-ps-card-part='surface']::after) {
			transition: none;
		}
	}
	:global(
		.catalog .ps-card[data-linked='true']:has([data-spatial-quiet-focus]:focus):not(:hover)::after
	),
	:global(
		.catalog
			.ps-card[data-linked='true']:has([data-spatial-quiet-focus]:focus):not(:hover)
			> [data-ps-card-part='surface']
	) {
		border-color: var(--spatial-outline);
	}
	:global(
		.catalog
			.ps-card[data-shadow='false']:has([data-spatial-quiet-focus]:focus):not(:hover)
			> [data-ps-card-part='surface']
	) {
		box-shadow: none;
	}
	:global(.catalog .spatial-scene-card) {
		height: auto;
		align-self: stretch;
		pointer-events: auto;
	}
	:global(
		.catalog .spatial-scene-card[data-content-placement='overlay'] [data-ps-card-part='copy']
	) {
		max-height: 60%;
	}
	/* Leave room for contrast before the eyebrow, including very light photos. */
	:global(.catalog .ps-card[data-content-placement='overlay'] [data-ps-card-part='copy']) {
		/* Hand vertical swipes to the page at either end of a scrollable caption. */
		overscroll-behavior-y: auto;
		padding-top: min(16%, 64px);
		background: linear-gradient(
			to bottom,
			transparent,
			rgba(var(--ps-card-overlay-rgb), 0.65) min(30%, 64px),
			rgba(var(--ps-card-overlay-rgb), 0.78)
		);
	}
	:global(
		.catalog
			.ps-card[data-content-placement='overlay'][data-text-tone='dark']
			[data-ps-card-part='copy']
	) {
		background: linear-gradient(
			to bottom,
			transparent,
			rgba(255, 255, 255, 0.8) min(30%, 64px),
			rgba(255, 255, 255, 0.92)
		);
	}
	:global(.catalog:has([data-content-placement='overlay'])) {
		grid-auto-rows: auto;
		align-items: start;
	}
	:global(.catalog > .ps-content-block) {
		align-self: stretch;
		display: grid;
	}
	:global(.catalog) {
		align-items: stretch;
		grid-auto-rows: 1fr;
		pointer-events: auto;
	}
</style>
