<script lang="ts">
	import WebsitePage from '../WebsitePage.svelte';
	import { HeadingSection, Section } from '@page-sections/svelte';
	import BookText from '@lucide/svelte/icons/book-text';
	import FeatureRow from './FeatureRow.svelte';
	import {
		groups,
		foundationTopics,
		features,
		pages,
		chapters,
		order,
		highlights,
		pagePath,
		type FeaturePageId
	} from './catalog';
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
				<BookText size={17} aria-hidden="true" /> Browse the Page Sections overview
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
	{:else if chapter === 'foundations'}
		{#each foundationTopics as id (id)}<FeatureRow {id} />{/each}
		{#each groups as group (group.id)}
			<Section
				section={{
					id: group.id,
					title: group.title,
					headline: group.title,
					headingLevel: 2,
					divider: 'top',
					background: { color: 'standard' }
				}}
				class="feature-section"
				renderHeader={false}
				tabindex={-1}
			>
				<h2 id={group.id + '-title'}>{group.title}</h2>
				<p>{group.introduction}</p>
				{#if group.id === 'input-ownership'}
					<nav class="devices" aria-label="Explore input methods">
						{#each group.items as item (item)}
							<a href={'#' + item}>
								<img
									src={'/assets/features/' + features[item].media + '.svg'}
									loading="lazy"
									alt=""
									width="320"
									height="210"
								/>{features[item].title} <span aria-hidden="true">↓</span>
							</a>
						{/each}
					</nav>
				{/if}
				{#each group.items as id (id)}<FeatureRow {id} nested />{/each}
			</Section>
		{/each}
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
	h2 {
		font-size: clamp(1.45rem, 2.1cqw, 1.8rem);
		letter-spacing: -0.02em;
		color: var(--ps-ink);
		margin: 0 0 0.75rem;
		line-height: 1.2;
	}
	p {
		max-width: 76ch;
		line-height: 1.55;
		margin: 0;
	}
	.devices {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 1rem;
		margin-top: 1.4rem;
	}
	.devices a {
		display: block;
		text-align: center;
		padding: 0 0 0.9rem;
		border: 1px solid var(--ps-border, #909ba855);
		border-radius: var(--ps-radius);
		overflow: hidden;
		text-decoration: none;
		background: var(--ps-section-muted);
	}
	.devices a:hover {
		border-color: currentColor;
		text-decoration: underline;
	}
	.devices img {
		width: 100%;
		height: auto;
		display: block;
		margin: 0 auto 0.85rem;
		border-radius: 0;
		background: #ebf2f5;
		max-height: 10rem;
		object-fit: contain;
	}
	@container ps-content (max-width:850px) {
		.devices {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0.65rem;
		}
	}
</style>
