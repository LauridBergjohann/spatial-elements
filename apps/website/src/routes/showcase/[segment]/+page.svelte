<script lang="ts">
	import { untrack } from 'svelte';
	import {
		ContentPage,
		SpatialCardGridSection,
		SpatialHeroSection,
		SpatialCarouselSection
	} from '@spatial-elements/sveltekit';
	import { HeadingSection, ImageSection, Section } from '@page-sections/svelte';
	import SquareArrowRightExit from '@lucide/svelte/icons/square-arrow-right-exit';
	import { industrialHdr, showcaseHdr } from '#lib/showcase/environments.ts';
	import { segmentHero } from '#lib/showcase/segmentHeroes.ts';
	import DeskDisplay from '#lib/showcase/DeskDisplay.svelte';
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
	const hero = $derived(segmentHero(data.segment.id));
	const stories = [
		{
			id: 'chronograph',
			label: 'Chronograph',
			title: 'A closer look at the dial',
			text: 'Three gold rings stand out against the black dial. Tilt the watch and follow the light from the engraved bezel to the polished centre links of the bracelet.',
			alt: 'A close-up of the black dial, three gold subdials and engraved bezel',
			link: 'Explore the watch'
		},
		{
			id: 'nocturne',
			label: 'Nocturne Reserve',
			title: 'The colour of amber',
			text: 'A quiet evening, a heavy glass and a measure of whisky. As you turn the decanter, the flutes at its shoulder divide the amber glow into fine ribbons of light.',
			alt: 'Faceted amber glass above the gold lettering on the green Nocturne label',
			link: 'Explore the decanter'
		}
	] as const;
</script>

{#key data.segment.id}
	<!-- The outgoing stage still reads its light during teardown, after SvelteKit
	     has replaced the route data. Keep it fixed for this keyed segment. -->
	{@const hdr = untrack(() => (data.segment.id === 'industrial' ? industrialHdr : showcaseHdr))}
	<ContentPage
		{hdr}
		page={{
			title: data.segment.title,
			breadcrumbs: [{ label: 'Showcase', href: '/showcase/' }, { label: data.segment.title }]
		}}
	>
		{#if hero}
			<SpatialHeroSection
				section={{ id: 'page-heading', title: data.segment.title, headingLevel: 1 }}
				{...hero}
				highlight
				showBreadcrumbs
				overlayTone={data.segment.id === 'workbench' ? 'dark' : 'auto'}
			>
				{#snippet surfaces()}
					{#if data.segment.id === 'consumer'}<DeskDisplay items={data.items} />{/if}
				{/snippet}
			</SpatialHeroSection>
		{:else}
			<HeadingSection
				section={{
					id: 'page-heading',
					title: data.segment.title,
					headingLevel: 1,
					introduction: data.segment.id === 'industrial' ? undefined : data.segment.description
				}}
			/>
		{/if}
		{#if data.segment.id === 'exclusive'}
			{#each stories as story, i (story.id)}
				<Section
					section={{
						id: story.id + '-story',
						title: story.label,
						background: { color: i ? 'muted' : 'standard', size: 'full' }
					}}
					renderHeader={false}
				>
					<div class="story" class:reverse={i === 1}>
						<img
							src={'/assets/showcase/' + story.id + '/' + story.id + '-story.webp'}
							alt={story.alt}
							width="1500"
							height="960"
							loading="lazy"
							decoding="async"
						/>
						<div class="story-copy">
							<span>{story.label}</span>
							<h2>{story.title}</h2>
							<p>{story.text}</p>
							<a href={'/showcase/exclusive/' + story.id + '/'}>
								{story.link}<SquareArrowRightExit size={17} aria-hidden="true" />
							</a>
						</div>
					</div>
				</Section>
			{/each}
		{/if}
		{#if data.segment.id === 'industrial'}
			{#each data.brands as brand (brand.id)}
				<ImageSection
					section={{
						id: brand.id + '-introduction',
						title: brand.name,
						headline: brand.headline,
						imageSide: 'right',
						description: brand.description,
						image: {
							src: brand.image,
							alt: brand.alt,
							aspect: 'none',
							width: brand.width,
							height: brand.height
						},
						background: { color: 'standard', size: 'full' }
					}}
				>
					<a class="company-link" href={brand.href} rel="external">
						Discover {brand.name}<SquareArrowRightExit size={20} aria-hidden="true" />
					</a>
				</ImageSection>
				<SpatialCardGridSection
					section={{
						id: brand.id + '-products',
						title: brand.name + ' products'
					}}
					list={brand.items}
					cardSize="m"
					cardTone="standard"
					mediaAspect="3/2"
				/>
				<SpatialCarouselSection
					section={{
						id: brand.id === 'item' ? 'example-products' : 'top-wurm-products',
						title: brand.heading,
						headline: brand.heading,
						background: { color: 'transparent', size: 'full' }
					}}
					list={brand.solutions}
					initialIndex={1}
				/>
			{/each}
		{:else}
			<SpatialCardGridSection
				section={{ id: 'collection', title: 'The collection', headline: 'The collection' }}
				list={data.items}
				cardSize={data.segment.cardSize}
				cardTone="standard"
				mediaAspect="3/2"
			/>
		{/if}
		{#if data.segment.id !== 'exclusive' && data.segment.id !== 'industrial'}
			<SpatialCarouselSection
				section={{
					id: 'new-products',
					title: 'New products',
					headline: 'New products',
					background: { color: 'transparent', size: 'full' }
				}}
				list={data.highlights}
			/>
		{/if}
	</ContentPage>
{/key}

<style>
	.story {
		display: grid;
		align-items: center;
		gap: clamp(24px, 5vw, 88px);
		padding-block: clamp(18px, 3vw, 48px);
	}
	.story img {
		width: 100%;
		height: auto;
		border-radius: var(--ps-radius);
	}
	.story-copy {
		max-width: 46ch;
		margin-inline: auto;
	}
	.story-copy span {
		color: var(--ps-accent);
		text-transform: uppercase;
		font-size: 0.75rem;
		letter-spacing: 0.17em;
		font-weight: 600;
	}
	.story-copy h2 {
		font:
			normal clamp(2rem, 3.2vw, 3.5rem)/1.08 Georgia,
			serif;
		letter-spacing: -0.035em;
		margin: 0.32em 0;
		text-wrap: balance;
	}
	.story-copy p {
		line-height: 1.65;
	}
	.story-copy a {
		display: inline-flex;
		gap: 0.6em;
		align-items: center;
		margin-top: 1.15rem;
	}
	@media (min-width: 800px) {
		.story {
			grid-template-columns: 1.1fr 1fr;
		}
		.story.reverse {
			grid-template-columns: 1fr 1.1fr;
		}
		.story.reverse img {
			order: 1;
		}
	}
	/* Reserve the same crop before either lazy image finishes decoding. */
	:global(#item-introduction picture),
	:global(#wurm-introduction picture) {
		--image-ratio: 1440 / 686;
	}

	.company-link {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		margin-top: 1rem;
	}
</style>
