<script lang="ts">
	import { SpatialCardGridSection } from '@spatial-elements/sveltekit';
	import { showcaseSegments } from './segments';
	import { segmentScenes } from './segmentHeroes';
	import { playgroundScene } from './playgroundHero';

	let { featured = false }: { featured?: boolean } = $props();

	const scenes = $derived(
		featured
			? [segmentScenes.industrial, segmentScenes.workbench, playgroundScene]
			: [...showcaseSegments.map((segment) => segmentScenes[segment.id]), playgroundScene]
	);
	const areas = $derived(
		scenes.map((scene) => ({
			...scene,
			eyebrow: undefined,
			overlayShift: scene.id === 'exclusive' ? 0.225 : 0.16,
			fallbackImage: `/assets/showcase/previews/${scene.id}-overlay.webp`,
			darkFallbackImage: `/assets/showcase/previews/${scene.id}-overlay-dark.webp`
		}))
	);
</script>

<SpatialCardGridSection
	section={featured
		? {
				id: 'try-it-yourself',
				title: 'Try it yourself',
				headline: 'Try it yourself',
				headingAlign: 'center',
				introduction:
					'Drag to look around a scene, then open a collection to explore its products.',
				spacing: 'loose'
			}
		: { id: 'areas', title: 'Explore the collections', headline: 'Explore the collections' }}
	list={areas}
	cardSize="l"
	cardTone="standard"
	contentPlacement="overlay"
	textTone="light"
	mediaAspect="4/3"
	mediaFit="cover"
/>

<style>
	/* Keep the title and description together on narrow cards. */
	:global(
		:is(#areas, #try-it-yourself)
			.spatial-scene-card[data-content-placement='overlay']
			[data-ps-card-part='copy']
	) {
		padding-top: min(9%, 44px);
		max-height: 70%;
	}
</style>
