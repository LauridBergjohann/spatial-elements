<script lang="ts">
	import {
		ContentPage,
		SpatialCardGridSection,
		SpatialHeroSection,
		Section
	} from '@spatial-elements/sveltekit';
	import { brickItems, brickHdr } from '#lib/showcase/bricks.ts';
	import { playgroundHero } from '#lib/showcase/playgroundHero.ts';
</script>

<ContentPage
	hdr={brickHdr}
	page={{
		title: 'Playground',
		breadcrumbs: [{ label: 'Showcase', href: '/showcase/' }, { label: 'Playground' }]
	}}
>
	<SpatialHeroSection
		section={{ id: 'page-heading', title: 'Playground', headingLevel: 1 }}
		description="Small pieces. Big possibilities. Explore original brick builds, turn them around and discover how they come together."
		{...playgroundHero}
		showBreadcrumbs
		highlight
		overlayTone="auto"
		fallbackImage="/assets/playground/hero/desktop.webp"
		portraitFallbackImage="/assets/playground/hero/portrait.webp"
	/>
	<SpatialCardGridSection
		section={{
			id: 'brick-builds',
			title: 'Brick builds',
			headline: 'Three cars. Hundreds of possibilities.'
		}}
		list={brickItems}
		cardSize="l"
		cardTone="standard"
		mediaAspect="3/2"
	/>
	<Section
		section={{
			id: 'how-to-play',
			title: 'How to play',
			headline: 'Take it apart. Put it together.',
			background: { color: 'muted', size: 'standard' }
		}}
	>
		<p>
			Choose a car, rotate it to find your favourite angle, then open its assembly instructions to
			explore it one step at a time. Every model starts with a few bricks.
		</p>
		<p>
			These original designs were created by Laurid Bergjohann. Model geometry uses the <a
				href="https://ldraw.org/"
			>
				LDraw Parts Library
			</a>. <a href="/assets/playground/credits.txt">Asset credits and licenses</a>.
		</p>
	</Section>
</ContentPage>
