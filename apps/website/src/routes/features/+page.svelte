<script lang="ts">
	import { themeStyle } from '@page-sections/core';
	import { websitePageTheme } from '#lib/theme.ts';
	import { page } from '$app/state';
	import { CardGridSection, HeroSection, FeatureSection } from '@page-sections/svelte';
	import Layers from '@lucide/svelte/icons/layers';
	import Route from '@lucide/svelte/icons/route';
	import Users from '@lucide/svelte/icons/users';
	import { features, directories } from '#lib/features/catalog.ts';
	import { movie, actions, shot } from '#lib/features/media.ts';
	import FeatureRow from '#lib/features/FeatureRow.svelte';
	const lead = features['room-flight'];
	const cards = [
		{
			id: 'foundations',
			title: 'Foundations',
			href: '#foundations',
			image: shot('foundations', 'Two-tone watch on deep green', 810, 540)
		},
		{
			id: 'content-pages',
			title: 'Content pages',
			href: '#content-pages',
			image: shot('content-pages', 'A home office desk', 606, 404)
		},
		{
			id: 'detail-pages',
			title: 'Detail pages',
			href: '/features/detail-pages/',
			image: shot('detail-pages', 'Police Car Maxi', 828, 552)
		}
	];
	const principles = [
		{
			id: 'integrated',
			icon: 'layers',
			title: 'Part of the page',
			description: 'Read and explore in the same view.',
			href: '#foundations'
		},
		{
			id: 'journey',
			icon: 'route',
			title: 'One continuous journey',
			description: 'Follow a product and return with Back.',
			href: '#room-flight'
		},
		{
			id: 'inclusive',
			icon: 'users',
			title: 'Built for everyone',
			description: 'Keep instructions available without 3D.',
			href: '#accessible-baseline'
		}
	];
	// Same-document fragment changes do not trigger afterNavigate.
	$effect(() => {
		const target = document.getElementById(page.url.hash.slice(1));
		const group = target?.closest('details');
		if (group && !group.open) {
			group.open = true;
			group.scrollIntoView({ block: 'start' });
		}
	});
</script>

<svelte:head>
	<meta
		name="description"
		content="See Spatial Elements in real product pages, from interactive rooms to step-by-step assembly. Compare surfaces, try examples and read the technical guides."
	/>
</svelte:head>
<HeroSection
	section={{
		id: 'room-flight',
		title: lead.title,
		eyebrow: 'Features',
		introduction: lead.benefit,
		headingLevel: 1,
		textBackground: false,
		composition: 'artwork',
		video: movie('room-flight'),
		actions: actions('room-flight', 'Transition docs', true)
	}}
/>
<FeatureSection
	section={{ id: 'principles', title: 'Design principles', spacing: 'tight' }}
	list={principles}
>
	{#snippet icon(item)}
		{#if item.icon === 'layers'}<Layers />{:else if item.icon === 'route'}<Route />{:else}<Users
			/>{/if}
	{/snippet}
</FeatureSection>
<FeatureRow id="adaptive-minimap" eyebrow="Orientation" docs="Minimap docs" muted />
<div style={themeStyle(websitePageTheme('dark'))}>
	<FeatureRow id="material-surfaces" eyebrow="Materials" docs="Material docs" right />
</div>
<FeatureRow id="comparison-rail" eyebrow="Product carousel" docs="Carousel docs" muted />
<FeatureRow id="build-return" eyebrow="Assembly" docs="Assembly docs" right />
<FeatureRow id="accessible-baseline" eyebrow="Access" docs="Fallback docs" muted />
<CardGridSection
	section={{
		id: 'explore',
		title: 'Explore all features.',
		headline: 'Explore all features.',
		spacing: 'loose'
	}}
	list={cards}
	itemSpan={{ l: 4 }}
	mediaFit="cover"
/>
<div class="directory">
	{#each Object.entries(directories) as [id, ids], i}
		<details>
			<summary>{cards[i].title}</summary>
			<div class="topics" {id}>
				{#each ids as key}
					{@const f = features[key]}
					<article>
						<h3>{f.title}</h3>
						<p>{f.benefit} {f.hint}</p>
						<a href={f.demo}>{f.action}</a>
						<a href={f.docs}>Read the docs<span class="sr"> for {f.title}</span></a>
					</article>
				{/each}
			</div>
		</details>
	{/each}
</div>

<style>
	.directory {
		padding-inline: var(--ps-grid-gap);
		color: var(--ps-body);
	}
	details {
		scroll-margin-top: 7rem;
		border-top: 1px solid var(--ps-border);
	}
	summary {
		cursor: pointer;
		color: var(--ps-ink);
		padding: 1.5rem 0;
		font-size: 1.3rem;
		font-weight: 650;
	}
	.topics {
		scroll-margin-top: 10rem;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 21rem), 1fr));
		gap: 2rem;
		padding-block: 1rem 2rem;
	}
	h3 {
		margin: 0;
		color: var(--ps-ink);
	}
	p {
		line-height: 1.55;
	}
	a {
		display: inline-block;
		color: var(--ps-accent);
		margin-right: 1rem;
		padding-block: 0.4rem;
		font-weight: 600;
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
</style>
