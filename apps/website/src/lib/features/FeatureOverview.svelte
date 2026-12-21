<script lang="ts">
	import { Section, VideoChaptersSection } from '@page-sections/svelte';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import BookText from '@lucide/svelte/icons/book-text';
	import Orbit from '@lucide/svelte/icons/orbit';
	import Devices from '@lucide/svelte/icons/monitor-smartphone';
	import Eclipse from '@lucide/svelte/icons/eclipse';
	import Pointer from '@lucide/svelte/icons/pointer';
	import Layers from '@lucide/svelte/icons/layers';
	import Warehouse from '@lucide/svelte/icons/warehouse';
	import Scan from '@lucide/svelte/icons/scan-search';
	import Gallery from '@lucide/svelte/icons/gallery-horizontal';
	import Box from '@lucide/svelte/icons/box';
	import Grid from '@lucide/svelte/icons/panels-top-left';
	import Panel from '@lucide/svelte/icons/panel-right';
	import Zoom from '@lucide/svelte/icons/zoom-in';
	import Route from '@lucide/svelte/icons/route';
	import Blocks from '@lucide/svelte/icons/blocks';
	import Eye from '@lucide/svelte/icons/scan-eye';
	import { chapters, pagePath } from './catalog';
	import cues from './reels.json';

	const films = {
		foundations: {
			title: 'Foundations',
			headline: 'A seamless experience. On every device.',
			copy: 'Follow a product from the collection to the smallest detail without losing your bearings. The same 3D scene adapts to your screen, your colour scheme and the way you move.',
			icons: [Orbit, Devices, Eclipse, Pointer, Layers]
		},
		'content-pages': {
			title: 'Content Pages',
			headline: 'Turn browsing into discovery.',
			copy: 'Give visitors a feel for your collection before they open a product page. They can look around a workshop, compare workstations and turn a single part right inside its card.',
			icons: [Warehouse, Scan, Gallery, Box, Grid]
		},
		'detail-pages': {
			title: 'Detail Pages',
			headline: 'Discover every detail. Understand every part.',
			copy: 'Let people explore a product at their own pace. Bring a mechanism into view as they read, guide them through a build or help them locate a hidden part from a list.',
			icons: [Panel, Zoom, Route, Blocks, Eye]
		}
	};
</script>

<Section
	section={{
		id: 'principles',
		title: 'Features',
		headline: 'Beyond the traditional website.',
		introduction:
			'Explore three video tours. Jump to any chapter or open a guide for live examples.',
		headingLevel: 1,
		headingSize: 'xl',
		headingAlign: 'center',
		spacing: 'tight'
	}}
	class="opening"
/>
{#each chapters as key, index (key)}
	{@const film = films[key]}
	{@const src = '/assets/features/reel-' + key}
	<div class="tour">
		<VideoChaptersSection
			section={{
				id: key,
				title: film.title,
				eyebrow: '0' + (index + 1) + ' / 03   ·   ' + film.title,
				headline: film.headline,
				headingSize: 'xl',
				headingLevel: 2,
				spacing: 'normal',
				divider: index ? 'top' : 'none',
				video: {
					src: src + '.mp4',
					poster: src + '.webp',
					label: film.title + ' — ' + film.headline,
					width: 1600,
					height: 900
				},
				chapters: cues[key],
				autoplay: true,
				loop: true
			}}
		>
			{#snippet icon(_, i)}
				{@const Icon = film.icons[i]}
				<Icon size={20} aria-hidden="true" />
			{/snippet}
			<div class="summary">
				<p>{film.copy}</p>
				<a class="explore primary" href={pagePath(key)}>
					Explore {film.title}
					<ArrowRight size={19} aria-hidden="true" />
				</a>
			</div>
		</VideoChaptersSection>
	</div>
{/each}
<Section
	section={{
		id: 'explore',
		title: 'Ready to explore?',
		headline: 'Ready to explore?',
		headingAlign: 'center',
		headingLevel: 2,
		headingSize: 'xl',
		introduction:
			'Experience Spatial Elements in action or start building your own spatial website.',
		spacing: 'spacious',
		background: { color: 'muted', size: 'full' }
	}}
>
	<nav aria-label="Next steps">
		<a class="primary" href="/showcase/">
			Explore the Showcase <ArrowRight size={19} aria-hidden="true" />
		</a>
		<a href="/docs/getting-started/">
			<BookText size={19} aria-hidden="true" />Get started <ArrowRight
				size={19}
				aria-hidden="true"
			/>
		</a>
	</nav>
</Section>

<style>
	:global(.ps-section.opening [data-size='xl'] h1.headline) {
		font-size: clamp(2.15rem, 4.2cqw, 3.6rem);
		line-height: 1.04;
		letter-spacing: -0.052em;
		text-wrap: balance;
	}
	:global(.ps-section.opening .ps-heading .introduction) {
		font-size: clamp(1.05rem, 1.55cqw, 1.4rem);
		line-height: 1.45;
		text-wrap: balance;
	}
	a {
		display: inline-flex;
		min-height: 44px;
		align-items: center;
		gap: 0.6rem;
		font-weight: 650;
		text-decoration: none;
	}
	a:hover {
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.tour :global(.ps-section-content) {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-areas: 'title' 'summary' 'movie' 'chapters';
		align-items: start;
		row-gap: 0;
	}
	.tour :global(.section-heading) {
		grid-area: title;
	}
	.tour :global(video) {
		grid-area: movie;
	}
	.tour :global(.ps-video-chapters) {
		grid-area: chapters;
	}
	.summary {
		grid-area: summary;
		margin-block-end: 1.5rem;
	}
	.summary p {
		margin: 0;
		font-size: clamp(1.05rem, 1.32cqw, 1.25rem);
		line-height: 1.55;
		max-width: 62ch;
		text-wrap: pretty;
	}
	.explore {
		margin-block-start: 1.3rem;
		padding: 0.7rem 1.2rem;
		border-radius: var(--ps-radius);
		font-size: 1.04rem;
	}
	@container ps-content (min-width: 960px) {
		.tour :global(.ps-section-content) {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1.9fr);
			grid-template-areas: 'title title' 'summary movie' 'summary chapters';
			column-gap: clamp(2rem, 4cqw, 4rem);
		}
		.tour :global(.ps-video-chapters) {
			grid-template-columns: repeat(5, minmax(0, 1fr));
		}
	}
	@container ps-content (min-width: 601px) and (max-width: 1199px) {
		.tour :global(.ps-video-chapters) {
			grid-template-columns: repeat(5, minmax(0, 1fr));
		}
		.tour :global(.ps-video-chapters :is(button, a)) {
			flex-direction: column;
			align-items: flex-start;
			font-size: 0.88rem;
		}
	}
	nav {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 1rem;
	}
	nav a {
		padding: 0.65rem 1.15rem;
		border: 1px solid currentColor;
		border-radius: var(--ps-radius);
	}
	.primary {
		background: var(--ps-accent);
		border-color: var(--ps-accent);
		color: var(--ps-on-accent, white);
	}
</style>
