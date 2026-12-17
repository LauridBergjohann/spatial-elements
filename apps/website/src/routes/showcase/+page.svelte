<script lang="ts">
	import {
		ContentPage,
		SpatialCarouselSection,
		SpatialCardGridSection
	} from '@spatial-elements/sveltekit';
	import { HeadingSection } from '@page-sections/svelte';
	import { showcaseSegments } from '#lib/showcase/segments.ts';
	import { featuredItems } from '#lib/showcase/collection.ts';
	import { showcaseHdr } from '#lib/showcase/optimized.ts';
	import { segmentScenes } from '#lib/showcase/segmentHeroes.ts';
	import { playgroundScene } from '#lib/showcase/playgroundHero.ts';
	const areas = [
		...showcaseSegments.map((segment) => segmentScenes[segment.id]),
		playgroundScene
	].map((scene) => ({
		...scene,
		eyebrow: undefined,
		overlayShift: scene.id === 'exclusive' ? 0.225 : 0.16,
		fallbackImage: `/assets/showcase/previews/${scene.id}-overlay.webp`,
		darkFallbackImage: `/assets/showcase/previews/${scene.id}-overlay-dark.webp`
	}));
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
	<SpatialCardGridSection
		section={{ id: 'areas', title: 'Explore the collections', headline: 'Explore the collections' }}
		list={areas}
		cardSize="l"
		cardTone="standard"
		contentPlacement="overlay"
		textTone="light"
		mediaAspect="4/3"
		mediaFit="cover"
	/>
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

<style>
	/* Keep the title and description together on narrow cards. */
	:global(#areas .spatial-scene-card[data-content-placement='overlay'] [data-ps-card-part='copy']) {
		padding-top: min(9%, 44px);
		max-height: 70%;
	}
</style>
