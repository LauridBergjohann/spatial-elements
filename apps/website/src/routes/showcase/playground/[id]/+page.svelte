<script lang="ts">
	import {
		SpatialElementPage,
		SpatialAssemblySection,
		SpatialCardGridSection,
		Section
	} from '@spatial-elements/sveltekit';
	import {
		Card,
		CardGridSection,
		ContentBlock,
		ContentGrid,
		Heading,
		Image,
		MediaGridSection,
		MediaTextSection,
		Section as PageSection
	} from '@page-sections/svelte';
	import authors from '#lib/showcase/brick-authors.json';
	import type { PageData } from './$types';
	import AssemblyGuide from '#lib/showcase/AssemblyGuide.svelte';
	import ShowcaseInspection from '#lib/showcase/ShowcaseInspection.svelte';

	let { data }: { data: PageData } = $props();
	const background = { color: 'standard', size: 'standard' } as const;
	const story = $derived(data.editorial);
</script>

<SpatialElementPage spatialElement={data.element}>
	<div class="brick-editorial" data-stage-dom-content>
		<PageSection
			section={{
				id: 'description',
				title: 'Description',
				headline: story.headline,
				headingLevel: 2,
				background
			}}
			renderHeader={false}
		>
			<div class="story">
				{#if story.panorama}
					<Image image={story.panorama} />
				{/if}
				<Heading id="description-title" level={2} size="l" text={story.headline} />
				{#if story.paragraphs}
					<ContentGrid>
						{#each story.paragraphs as paragraph}
							<ContentBlock span={{ m: 4, l: 6 }}><p>{paragraph}</p></ContentBlock>
						{/each}
					</ContentGrid>
				{/if}
				{#if story.articles.length}
					<MediaGridSection
						section={{
							id: 'features',
							title: 'Features',
							headingLevel: 3,
							itemSpan: { m: 4, l: 6 },
							mediaAspect: '4/3',
							mediaFit: 'contain',
							items: story.articles
						}}
					/>
				{/if}
			</div>
		</PageSection>
		<MediaTextSection
			section={{
				id: 'included',
				title: 'What’s included',
				headline: 'What’s included',
				headingLevel: 2,
				headingSize: 'l',
				mediaSide: 'left',
				mediaWidth: 50,
				align: 'center',
				divider: 'top',
				background,
				media: { kind: 'image', image: story.included.image },
				content: story.included.content
			}}
		/>
	</div>

	<SpatialAssemblySection
		id="assembly-instructions"
		title="Assembly instructions"
		contentSide="left"
		parts={data.inspection.definition}
		view={data.assemblyView}
	>
		{#snippet children(state)}
			<AssemblyGuide {state} inventory={data.inspection} />
		{/snippet}
	</SpatialAssemblySection>
	<ShowcaseInspection data={data.inspection} />

	<Section
		section={{
			id: 'related',
			title: 'Related builds',
			headline: 'Related builds',
			headingLevel: 2,
			background: { color: 'muted', size: 'full' }
		}}
	>
		<SpatialCardGridSection
			section={{
				id: 'more-designs',
				title: 'More of our designs',
				headline: 'More of our designs',
				introduction: data.relatedIntroduction,
				headingLevel: 3,
				headingSize: 'm'
			}}
			list={data.related}
			cardSize="m"
			mediaAspect="3/2"
		/>
		{#each data.collections as collection, index}
			<div class="collection">
				<CardGridSection
					section={{
						id: 'collection-' + (index + 1),
						title: collection.title,
						headline: collection.title,
						introduction: collection.introduction,
						headingLevel: 3,
						headingSize: 'm'
					}}
					list={collection.list}
					cardSize={collection.cardSize}
					mediaFit="contain"
				>
					{#snippet card(item, options)}
						<a
							class="reference"
							class:figure={collection.cardSize === 's'}
							href={item.href}
							target="_blank"
							rel="noopener noreferrer"
						>
							<Card
								{...options}
								item={{
									...item,
									title: collection.cardSize === 's' ? item.id + ' · ' + item.title : item.title,
									href: undefined
								}}
								headingLevel={4}
							/>
						</a>
					{/snippet}
				</CardGridSection>
			</div>
		{/each}
	</Section>

	<Section
		section={{
			id: 'credits',
			title: 'Credits and licences',
			background: { color: 'muted', size: 'full' },
			spacing: 'tight'
		}}
	>
		<details class="credits">
			<summary>3D parts adapted from the LDraw.org Parts Library · CC BY 2.0 and 4.0</summary>
			<p>{authors.join(', ')}</p>
			<p>
				Source — https://library.ldraw.org/library/official/ <br />
				Converted to GLB with adjusted meshes, materials and decorations.
			</p>
			<p>
				https://creativecommons.org/licenses/by/2.0/ · https://creativecommons.org/licenses/by/4.0/
			</p>
		</details>
	</Section>
</SpatialElementPage>

<style>
	.brick-editorial {
		pointer-events: auto;
	}
	.story {
		display: grid;
		gap: var(--ps-grid-headline-gap);
		grid-template-columns: minmax(0, 1fr);
	}
	/* Reserve the full composition before the lazy panorama has decoded. */
	.story > :global(picture) {
		--image-ratio: 1962 / 801;
	}
	.story :global(.ps-section-content) {
		padding: 0;
	}
	.collection {
		margin-top: var(--ps-grid-gap);
	}
	.collection :global(.ps-section-content) {
		padding-inline: 0;
	}
	p {
		margin: 0;
	}
	.credits {
		font-size: 0.875rem;
		overflow-wrap: anywhere;
	}
	@media (min-width: 2300px) {
		/* The 3XL submenu straddles the bottom edge of the reading pane. */
		.credits {
			padding-bottom: calc(var(--spatial-detail-submenu-height) / 2);
		}
	}
	.credits summary {
		cursor: pointer;
	}
	.credits p {
		margin-top: 0.75rem;
	}
	.reference {
		display: grid;
		text-decoration: none;
		color: inherit;
		border-radius: var(--ps-radius);
	}
	.figure :global([data-ps-card-part='title']) {
		--ps-card-text-rows: 4;
	}
	.reference:hover,
	.reference:focus-visible {
		outline: 2px solid var(--ps-accent);
		outline-offset: 2px;
	}
</style>
