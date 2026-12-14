<script lang="ts">
	import {
		ContentPage,
		SpatialCardGridSection,
		SpatialCarouselSection,
		type SpatialCollectionEntry
	} from '@spatial-elements/sveltekit';
	import { HeadingSection } from '@page-sections/svelte';
	import { segmentScenes } from '#lib/showcase/segmentHeroes.ts';
	import { showcaseHdr } from '#lib/showcase/optimized.ts';
	const { consumer, workbench, industrial, exclusive } = segmentScenes;
	const mouse = consumer.placements.find((p) => p.id === 'logitech-m750')!.object;
	const watch = exclusive.placements[0].object;
	const tools = workbench.placements[0].object;
	const tour: SpatialCollectionEntry[] = [
		consumer,
		mouse,
		workbench,
		tools,
		industrial,
		watch,
		exclusive
	];
	const featured: SpatialCollectionEntry[] = [
		{
			source: workbench,
			actions: [{ label: 'Browse all collections', href: '/showcase/', variant: 'text' }]
		},
		{
			source: mouse,
			actions: [{ label: 'Explore the desk', href: consumer.href!, variant: 'text' }]
		},
		exclusive
	];
</script>

<ContentPage
	hdr={showcaseHdr}
	page={{
		title: 'Objects and scenes',
		breadcrumbs: [{ label: 'Showcase', href: '/showcase/' }, { label: 'Objects and scenes' }]
	}}
>
	<HeadingSection
		section={{
			id: 'page-heading',
			title: 'Objects and scenes',
			headingLevel: 1,
			introduction:
				'See a product on its own or open the room around it. Each collection uses the same scene in the preview and in the full view.'
		}}
	/>
	<SpatialCardGridSection
		section={{ id: 'below', title: 'Below', headline: 'Compare objects and scenes' }}
		list={[consumer, mouse, industrial]}
		cardSize="l"
		mediaAspect="3/2"
		mediaFit="cover"
		contentPlacement="below"
	/>
	<SpatialCardGridSection
		section={{ id: 'overlay', title: 'Light text', headline: 'Light text over the scene' }}
		list={featured}
		cardSize="l"
		mediaAspect="1/1"
		contentPlacement="overlay"
		textTone="light"
	/>
	<SpatialCardGridSection
		section={{ id: 'dark-text', title: 'Dark text', headline: 'Dark text over the scene' }}
		list={[industrial, tools, consumer]}
		cardSize="l"
		mediaAspect="4/3"
		contentPlacement="overlay"
		textTone="dark"
	/>
	<SpatialCarouselSection
		section={{
			id: 'mixed-carousel',
			title: 'Carousel',
			headline: 'From the room to the product',
			background: { size: 'full', color: 'transparent' }
		}}
		list={tour}
	/>
</ContentPage>
