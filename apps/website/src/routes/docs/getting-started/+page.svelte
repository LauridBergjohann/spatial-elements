<script lang="ts">
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section, ContentPanel, SecondaryButton } from '@page-sections/svelte';
	import { documentTitle } from '#lib/catalog.ts';
	import Code from '@lucide/svelte/icons/code-xml';
	import Messages from '@lucide/svelte/icons/messages-square';
</script>

<DocPage path="/docs/getting-started/" showChapterLinks={false}>
	<Section
		section={{
			id: 'start',
			title: 'Choose a guide',
			background: { color: 'standard' },
			spacing: 'tight'
		}}
	>
		<div class="paths">
			<ContentPanel>
				<article>
					<Code size={32} aria-hidden="true" />
					<h2>{documentTitle('/docs/getting-started/diy/')}</h2>
					<p>
						Want to write the code yourself? Start with an empty folder. You’ll get the model,
						lighting and six steps to build your first two pages.
					</p>
					<SecondaryButton href="/docs/getting-started/diy/">Build it yourself</SecondaryButton>
				</article>
			</ContentPanel>
			<ContentPanel>
				<article>
					<Messages size={32} aria-hidden="true" />
					<h2>{documentTitle('/docs/getting-started/agents/')}</h2>
					<p>
						Already have a project or a product in mind? Turn your own routes, files and
						requirements into a brief for your agent, then check what it built.
					</p>
					<SecondaryButton href="/docs/getting-started/agents/">Work with an agent</SecondaryButton>
				</article>
			</ContentPanel>
		</div>
	</Section>
</DocPage>

<style>
	.paths {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 21rem), 1fr));
		gap: var(--ps-grid-gap);
	}
	article {
		display: flex;
		align-items: flex-start;
		flex-direction: column;
		height: 100%;
		padding: clamp(0.2rem, 1cqw, 1rem);
		box-sizing: border-box;
	}
	article :global(svg) {
		color: var(--ps-accent);
	}
	h2 {
		font-size: clamp(1.35rem, 2.5cqw, 2rem);
		letter-spacing: -0.03em;
		line-height: 1.16;
		color: var(--ps-ink);
		margin: 1rem 0 0;
		text-wrap: balance;
	}
	p {
		margin: 1rem 0 auto;
		padding-bottom: 1.5rem;
		line-height: 1.6;
	}
</style>
