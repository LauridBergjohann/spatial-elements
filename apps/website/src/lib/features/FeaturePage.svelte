<script lang="ts">
	import WebsitePage from '../WebsitePage.svelte';
	import { Section } from '@page-sections/svelte';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import BookText from '@lucide/svelte/icons/book-text';
	import FeatureRow from './FeatureRow.svelte';
	import {
		groups,
		heroGroup,
		overviewGroup,
		assemblyGroup,
		inspectionGroup,
		headingAnchor,
		cardGroup,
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
	<Section
		section={{
			id: chapter === 'overview' ? 'principles' : 'page-heading',
			title: info.title,
			headline: info.title,
			introduction: info.introduction,
			headingLevel: 1,
			headingSize: 'l',
			background: { color: 'standard' }
		}}
	>
		{#if chapter === 'content-pages'}
			<nav aria-label="Content page examples">
				<a href="/showcase/">
					Explore a portfolio by category <ArrowRight size={17} aria-hidden="true" />
				</a>
				<a href="/showcase/industrial/">
					Browse an industrial product list <ArrowRight size={17} aria-hidden="true" />
				</a>
			</nav>
		{/if}
	</Section>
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
		{#each groups as group (group.id)}{@render topicGroup(group)}{/each}
	{:else if chapter === 'content-pages'}
		<FeatureRow id="composition" />
		{@render topicGroup(heroGroup)}
		<FeatureRow id="comparison-rail" />
		{@render topicGroup(cardGroup)}
	{:else}
		{@render topicGroup(overviewGroup)}
		<FeatureRow id="docking" />
		<FeatureRow id="guided-features" />
		{@render topicGroup(assemblyGroup)}
		{@render topicGroup(inspectionGroup)}
	{/if}

	{#if chapter === 'foundations' || chapter === 'content-pages'}
		<Section
			section={{
				id: 'continue-reading',
				title: 'Continue reading',
				divider: 'top',
				background: { color: 'standard' }
			}}
		>
			{#if chapter === 'foundations'}
				<p>
					Spatial Elements offers two types of pages. A content page helps visitors choose what to
					explore. A detail page gives them room to examine one object up close.
				</p>
			{/if}
			<nav class="next" aria-label="Continue reading">
				{#each chapters.filter((key) => key !== chapter) as key}
					<a href={pagePath(key)}>
						<img
							src={'/assets/features/' + key + '.webp'}
							loading="lazy"
							alt=""
							width="90"
							height="60"
						/>
						<span>
							<strong>{pages[key].title}</strong>
							{#if key === 'content-pages'}Bring a collection together with a hero, product cards
								and a carousel.
							{:else if key === 'foundations'}Learn how scenes, themes and input methods work across
								pages.
							{:else}Guide visitors through one product, from its features to its individual parts.{/if}
						</span>
						<ArrowRight size={20} aria-hidden="true" />
					</a>
				{/each}
			</nav>
		</Section>
	{/if}
</WebsitePage>
{#snippet topicGroup(
	group:
		| (typeof groups)[number]
		| typeof heroGroup
		| typeof cardGroup
		| typeof overviewGroup
		| typeof assemblyGroup
		| typeof inspectionGroup
)}
	{@const anchor = headingAnchor(group.title)}
	<Section
		section={{
			id: anchor,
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
		<h2 id={anchor + '-title'}>
			{#if anchor !== group.id}<span id={group.id}></span>{/if}{group.title}
		</h2>
		{#if group.id === 'spatial-card-grid'}
			<p>
				The <a href="/docs/sections/card-grid/">
					<BookText size={16} aria-hidden="true" />SpatialCardGridSection
				</a>
				builds on the
				<a href="https://page-sections.bergjohann.com/sections/card-grid/">
					CardGridSection from Page Sections
				</a>. It keeps the responsive grid and adds a third dimension to each card. Visitors can
				turn a single product in place or look around an entire scene before following its link.
			</p>
		{:else}
			<p>{group.introduction}</p>
		{/if}
		{#if group.id === 'input-ownership'}
			<nav class="devices" aria-label="Explore input methods">
				{#each group.items as item (item)}
					<a href={'#' + headingAnchor(features[item].title)}>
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
{/snippet}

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
	nav a {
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
	p a :global(svg) {
		vertical-align: middle;
		margin-right: 0.25em;
	}
	.next {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr));
		gap: 1rem;
	}
	p + .next {
		margin-top: 1.2rem;
	}
	.next a {
		padding: 1rem;
		border: 1px solid var(--ps-border, #909ba855);
		border-radius: var(--ps-radius);
		text-decoration: none;
		gap: 1rem;
	}
	.next a:hover {
		border-color: currentColor;
		background: var(--ps-section-muted);
	}
	.next span {
		font-weight: 400;
		line-height: 1.45;
		font-size: 0.95rem;
		color: var(--ps-body);
	}
	.next strong {
		display: block;
		color: var(--ps-accent);
		margin-bottom: 0.25rem;
		font-size: 1.1rem;
	}
	.next :global(svg) {
		flex: none;
		margin-inline-start: auto;
	}
	@container ps-content (max-width: 430px) {
		.next img {
			display: none;
		}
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
