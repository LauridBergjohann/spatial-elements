<script lang="ts">
	import { ContentPage, SpatialCarouselSection } from '@spatial-elements/sveltekit';
	import { HeadingSection, CardGridSection } from '@page-sections/svelte';
	import { showcaseSegments } from '#lib/showcase/segments.ts';
	import { featuredItems } from '#lib/showcase/collection.ts';
	import { showcaseHdr } from '#lib/showcase/optimized.ts';
	const areas = [
		...showcaseSegments.map((segment) => {
			return {
				id: segment.id,
				title: segment.title,
				eyebrow: segment.eyebrow,
				description: segment.description,
				href: '/showcase/' + segment.id + '/',
				image: {
					src: '/assets/showcase/' + segment.image,
					alt: segment.title + ' collection',
					width: 1024,
					height: 1024
				}
			};
		}),
		{
			id: 'playground',
			title: 'Playground',
			eyebrow: 'BRICK BUILDS · PLAY · DISCOVERY',
			description: 'Take original brick models apart and put them together, one step at a time.',
			href: '/showcase/playground/',
			image: {
				src: '/assets/playground/brick-police-maxi-poster.webp',
				alt: 'An original brick patrol car',
				width: 1024,
				height: 1024
			}
		}
	];
</script>

<ContentPage page={{ title: 'Showcase', breadcrumbs: [] }} hdr={showcaseHdr}>
	<HeadingSection
		section={{
			id: 'page-heading',
			title: 'Showcase',
			headingLevel: 1,
			introduction:
				'Explore spatial experiences for everyday technology, tools, industry, luxury and playful brick builds. These collections demonstrate what you can create with Spatial Elements.'
		}}
	/>
	<CardGridSection
		section={{ id: 'areas', title: 'Explore the collections', headline: 'Explore the collections' }}
		list={areas}
		cardSize="l"
		cardTone="standard"
		mediaAspect="3/2"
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
