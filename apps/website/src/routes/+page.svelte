<script lang="ts">
	import { FeatureSection, Image, PrimaryButton, Section } from '@page-sections/svelte';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Orbit from '@lucide/svelte/icons/orbit';
	import Devices from '@lucide/svelte/icons/monitor-smartphone';
	import Scan from '@lucide/svelte/icons/scan-search';
	import Blocks from '@lucide/svelte/icons/blocks';
	import Eclipse from '@lucide/svelte/icons/eclipse';
	import Accessibility from '@lucide/svelte/icons/accessibility';
	import WebsitePage from '#lib/WebsitePage.svelte';
	import HomeHero from '#lib/HomeHero.svelte';
	import GettingStarted from '#lib/GettingStarted.svelte';
	import SceneCards from '#lib/showcase/SceneCards.svelte';
	import { showcaseHdr } from '#lib/showcase/optimized.ts';
	import { technologies } from '#lib/technologies.ts';

	const highlights = [
		{
			icon: Orbit,
			title: 'Continuous 3D experiences',
			description:
				'Follow a product from the collection to its smallest detail without leaving the scene.',
			href: '/features/foundations/#one-journey-across-multiple-pages'
		},
		{
			icon: Devices,
			title: 'Responsive by design',
			description: 'Explore the same model with a pinch on a phone or a SpaceMouse at your desk.',
			href: '/features/foundations/#made-for-every-screen'
		},
		{
			icon: Scan,
			title: 'Interactive product discovery',
			description:
				'Reveal the products in a scene and open their detail pages with a click or tap.',
			href: '/features/content-pages/#discover-interactive-products'
		},
		{
			icon: Blocks,
			title: 'Guided assembly and inspection',
			description: 'Build a model step by step and select a part to find out where it fits.',
			href: '/features/detail-pages/#spatial-assembly-section'
		},
		{
			icon: Eclipse,
			title: 'Customisable environments',
			description:
				'Match lighting, materials and surroundings to the light and dark themes of your site.',
			href: '/features/foundations/#light-and-dark-right-into-the-scene'
		},
		{
			icon: Accessibility,
			title: 'Progressive enhancement',
			description:
				'Keep images, links and product information available even without WebGPU or JavaScript.',
			href: '/features/foundations/#progressive-enhancement'
		}
	];
</script>

<WebsitePage
	hdr={showcaseHdr}
	page={{ title: 'Spatial Elements — content with another dimension' }}
>
	<HomeHero />
	<SceneCards featured />
	<Section
		section={{
			id: 'features',
			title: 'What makes it different?',
			headline: 'What makes it different?',
			headingAlign: 'center',
			spacing: 'loose'
		}}
	>
		<ul class="highlights">
			{#each highlights as item (item.href)}
				<li>
					<a href={item.href}>
						<item.icon size={32} strokeWidth={1.6} aria-hidden="true" />
						<h3>{item.title} <ArrowRight size={17} aria-hidden="true" /></h3>
						<p>{item.description}</p>
					</a>
				</li>
			{/each}
		</ul>
		<div class="more">
			<PrimaryButton href="/features/">
				Explore all features <ArrowRight size={19} aria-hidden="true" />
			</PrimaryButton>
		</div>
	</Section>
	<GettingStarted />
	<FeatureSection
		section={{
			id: 'techstack',
			title: 'Techstack',
			headline: 'Techstack',
			headingAlign: 'center',
			spacing: 'loose'
		}}
		list={technologies}
		featureSize="m"
		iconTone="muted"
	>
		{#snippet icon(item)}<span class="technology-icon"><Image image={item.image} /></span>{/snippet}
	</FeatureSection>
</WebsitePage>

<style>
	.highlights {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: var(--ps-grid-gap);
		list-style: none;
		padding: 0;
		margin: 0;
	}
	.highlights a {
		display: block;
		box-sizing: border-box;
		height: 100%;
		padding: clamp(1.25rem, 2cqw, 2rem);
		text-decoration: none;
		color: var(--ps-accent);
		background: var(--ps-section-muted);
		border: 1px solid transparent;
		border-radius: var(--ps-radius);
	}
	.highlights a:is(:hover, :focus-visible) {
		border-color: currentColor;
	}
	h3 {
		color: var(--ps-ink);
		font-size: clamp(1.125rem, 1.5cqw, 1.375rem);
		line-height: 1.25;
		margin: 0.75rem 0 0.5rem;
	}
	h3 :global(svg) {
		color: var(--ps-accent);
		vertical-align: middle;
	}
	p {
		margin: 0;
		color: var(--ps-body);
		line-height: 1.55;
	}
	.more {
		margin-top: var(--ps-grid-headline-gap);
		text-align: center;
	}
	.technology-icon {
		display: block;
		width: 50%;
		height: 50%;
	}
	.technology-icon :global(picture),
	.technology-icon :global(img) {
		width: 100%;
		height: 100%;
		object-fit: contain;
		border-radius: 0;
	}
	@container ps-content (max-width: 62rem) {
		.highlights {
			grid-template-columns: repeat(2, 1fr);
		}
	}
	@container ps-content (max-width: 40rem) {
		.highlights {
			grid-template-columns: 1fr;
		}
	}
</style>
