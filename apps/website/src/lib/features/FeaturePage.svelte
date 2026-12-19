<script lang="ts">
	import WebsitePage from '../WebsitePage.svelte';
	import { HeadingSection, Section } from '@page-sections/svelte';
	import FeatureRow from './FeatureRow.svelte';
	import { pages, chapters, order, highlights, pagePath, type FeaturePageId } from './catalog';
	let { chapter }: { chapter: FeaturePageId } = $props();
	const info = $derived(pages[chapter]);
</script>

<svelte:head><meta name="description" content={info.introduction} /></svelte:head>
<WebsitePage
	page={{
		title: info.title,
		pageTitle: info.title + (chapter === 'overview' ? '' : ' · Features') + ' · Spatial Elements'
	}}
	showContentMenu
>
	<HeadingSection
		section={{
			id: chapter === 'overview' ? 'principles' : 'page-heading',
			title: info.title,
			introduction: info.introduction,
			headingLevel: 1,
			headingSize: 'l',
			background: { color: 'standard' }
		}}
	/>
	{#if chapter === 'content-pages'}
		<Section
			section={{
				id: 'composition',
				title: 'Page Sections',
				background: { color: 'standard' },
				spacing: 'tight'
			}}
		>
			<a href="https://page-sections.bergjohann.com/docs/components/#organisms">
				Browse the Page Sections overview
			</a>
		</Section>
	{/if}
	{#if chapter === 'overview'}
		{#each order.overview as id (id)}<FeatureRow {id} highlight={highlights[id]} />{/each}
		<Section
			section={{
				id: 'explore',
				title: 'Explore all features',
				background: { color: 'standard' },
				divider: 'top'
			}}
		>
			<nav aria-label="Explore all features">
				{#each chapters as key}<a id={key} href={pagePath(key)}>
						<img
							src={'/assets/features/' + key + '.webp'}
							loading="lazy"
							alt=""
							width="72"
							height="48"
						/>{pages[key].title} →
					</a>{/each}
			</nav>
		</Section>
	{:else}
		{#each order[chapter] as id (id)}<FeatureRow {id} />{/each}
	{/if}
</WebsitePage>

<style>
	nav {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem 1.75rem;
		font-weight: 600;
	}
	img {
		border-radius: 0.35rem;
	}
	a {
		display: inline-flex;
		align-items: center;
		gap: 0.7rem;
		scroll-margin-top: var(--ps-scroll-offset);
	}
</style>
