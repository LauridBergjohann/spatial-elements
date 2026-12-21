<script lang="ts">
	import { ContentPage, SpatialCarouselSection } from '@spatial-elements/sveltekit';
	import SceneCards from '#lib/showcase/SceneCards.svelte';
	import { HeadingSection } from '@page-sections/svelte';
	import { showcaseItems } from '#lib/showcase/collection.ts';
	import { showcaseHdr } from '#lib/showcase/optimized.ts';
	import { brickItems } from '#lib/showcase/bricks.ts';

	const products = [...showcaseItems, ...brickItems];
	const featuredItems = [
		'kraftform-kompakt',
		'brick-police-maxi',
		'logitech-ergo-k860',
		'item-impact-protector',
		'wurm-asv101'
	].map((id) => products.find((item) => item.id === id)!);
</script>

<ContentPage page={{ title: 'Showcase', breadcrumbs: [{ label: 'Showcase' }] }} hdr={showcaseHdr}>
	<HeadingSection
		section={{
			id: 'page-heading',
			title: 'Showcase',
			headingLevel: 1,
			introduction:
				'Explore spatial experiences for everyday technology, tools, industry, luxury and playful brick builds. These collections demonstrate what you can create with Spatial Elements.'
		}}
	/>
	<SceneCards />
	<SpatialCarouselSection
		section={{
			id: 'featured-products',
			title: 'Selected products',
			headline: 'Selected products',
			background: { color: 'transparent', size: 'full' }
		}}
		list={featuredItems}
	/>
</ContentPage>
