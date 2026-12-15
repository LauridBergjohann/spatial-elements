<script lang="ts">
	import type { CardMediaAspect, CardMediaFit, SurfaceTone } from '@page-sections/core';
	import { getContext } from 'svelte';
	import { CATALOG_ITEMS, type CatalogItems } from '@spatial-elements/core/catalog/catalogItems';
	import type { SpatialListItem } from '@spatial-elements/core/spatial-element/types';
	import { type SpatialCardSize } from '@spatial-elements/core/spatial-element/responsiveLayout';
	import { useSpatialTheme } from './brandContext.js';
	import SpatialCardSlot from './SpatialCardSlot.svelte';
	let {
		spatialElement,
		occurrence,
		order = 0,
		cardSize = 'm',
		textAlign = 'start',
		contentPlacement = 'below',
		textTone = 'light',
		mediaAspect = '1/1',
		mediaFit = 'contain',
		reserveEyebrow = false,
		cardTone = 'standard',
		cardShadow = false
	}: {
		spatialElement: SpatialListItem;
		occurrence: string;
		order?: number;
		cardSize?: SpatialCardSize;
		textAlign?: 'start' | 'center';
		contentPlacement?: import('@page-sections/core').CardContentPlacement;
		textTone?: import('@page-sections/core').CardTextTone;
		mediaAspect?: CardMediaAspect;
		mediaFit?: CardMediaFit;
		reserveEyebrow?: boolean;
		cardTone?: SurfaceTone;
		cardShadow?: boolean;
	} = $props();
	const items = getContext<CatalogItems | undefined>(CATALOG_ITEMS);
	const readTheme = useSpatialTheme();
	const brand = $derived(readTheme());
	// Asset/catalog membership follows the route; a retained visual island never adds an old page again.
	$effect(() => items?.register({ ...spatialElement, occurrence }));
</script>

<div class="spatial-card-placement" data-ps-card-size={cardSize}>
	<SpatialCardSlot
		instanceKey={`card:${brand.id}:${occurrence}`}
		context={{
			spatialElement,
			occurrence,
			order,
			cardSize,
			textAlign,
			contentPlacement, textTone, mediaAspect,
			mediaFit,
			reserveEyebrow,
			cardTone,
			cardShadow
		}}
	/>
</div>

<style>
	.spatial-card-placement {
		align-self: stretch;
		display: grid;
		grid-column: span var(--ps-card-span, 1);
		min-width: 0;
		min-height: 0;
		transform-style: preserve-3d;
	}
</style>
