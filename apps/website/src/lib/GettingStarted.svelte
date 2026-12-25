<script lang="ts">
	import BookText from '@lucide/svelte/icons/book-text';
	import { Section, CodeBlock, PrimaryButton } from '@page-sections/svelte';
	const command =
		'npm install @spatial-elements/sveltekit@1.1.0 @page-sections/svelte@0.13.0 three@0.187.0';
</script>

<Section
	section={{
		id: 'getting-started',
		title: 'Getting started',
		headline: 'Build your first 3D page',
		eyebrow: 'Getting started',
		headingAlign: 'center',
		headingLevel: 2,
		background: { color: 'standard' }
	}}
>
	<div class="quick-start">
		<p>
			Start with a SvelteKit project and install both packages. The guide walks you through adding a
			3D model to your first collection.
		</p>
		<CodeBlock language="sh" code={command} />
		<PrimaryButton href="/docs/getting-started/diy/">
			<BookText size={19} aria-hidden="true" /> Get spatial in five minutes
		</PrimaryButton>
	</div>
</Section>

<style>
	.quick-start {
		max-width: 46rem;
		margin-inline: auto;
		text-align: center;
	}
	.quick-start p {
		text-wrap: balance;
		margin: 0 auto 1.5rem;
		line-height: 1.6;
	}
	.quick-start :global(pre) {
		text-align: left;
	}
	.quick-start :global(.ps-button) {
		margin-top: 1.5rem;
	}
</style>
