<script lang="ts">
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import Stopwatch from '#lib/docs/Stopwatch.svelte';
	import { ContentPanel, PrimaryButton, SecondaryButton, Section } from '@page-sections/svelte';
	import { topic } from '#lib/docs/topic.ts';
	import { documentTitle } from '#lib/catalog.ts';
</script>

<DocPage path="/docs/">
	<Section
		section={{
			id: 'getting-started',
			title: 'Getting started',
			background: { color: 'standard' },
			spacing: 'tight'
		}}
	>
		<ContentPanel>
			<div class="intro">
				<div>
					<h2>{documentTitle('/docs/getting-started/diy/')}</h2>
					<p>
						Display a 3D model you can turn in the browser. Then put it on a card that opens the
						same object on its own page.
					</p>
					<div class="actions">
						<PrimaryButton href="/docs/getting-started/diy/">Start the tutorial</PrimaryButton>
						<SecondaryButton href="/docs/getting-started/agents/">
							Work with an agent
						</SecondaryButton>
					</div>
				</div>
				<Stopwatch />
			</div>
		</ContentPanel>
	</Section>
	<Section section={topic('learning-path', 'Already building a page?')}>
		<ul>
			<li>Have a GLB file? <a href="/docs/foundations/assets/">Add your own model</a></li>
			<li>
				Showing several products? <a href="/docs/sections/playground/">Try the grid and carousel</a>
			</li>
			<li>
				Writing a parts list? <a href="/docs/detail-pages/spatial-sections/#inspection">
					Connect rows to parts in 3D
				</a>
			</li>
			<li>
				Looking for a prop? <a href="/docs/reference/components/">Search by component or field</a>
			</li>
		</ul>
	</Section>
</DocPage>

<style>
	.intro {
		display: grid;
		grid-template-columns: 1.65fr 1fr;
		gap: 1.5rem;
		align-items: center;
		padding: clamp(0.25rem, 2cqw, 2rem);
	}
	h2 {
		color: var(--ps-ink);
		font-size: clamp(1.7rem, 3.8cqw, 2.8rem);
		letter-spacing: -0.04em;
		line-height: 1.1;
		margin: 0;
		text-wrap: balance;
	}
	p {
		max-width: 49ch;
		margin: 1.1rem 0 1.6rem;
		line-height: 1.55;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.8rem;
	}
	ul {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1.4rem;
	}
	li {
		line-height: 1.6;
	}
	li a {
		display: block;
		color: var(--ps-accent);
		font-weight: 600;
		text-underline-offset: 0.2em;
	}
	@container (max-width: 43rem) {
		ul {
			grid-template-columns: 1fr;
		}
		.intro {
			grid-template-columns: 1fr;
			gap: 1rem;
		}
		.intro :global(svg) {
			grid-row: 1;
			max-width: 10rem;
		}
	}
</style>
