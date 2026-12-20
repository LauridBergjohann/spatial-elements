<script lang="ts">
	import BookText from '@lucide/svelte/icons/book-text';
	import { Section, CodeBlock } from '@page-sections/svelte';
</script>

<Section
	section={{
		id: 'getting-started',
		title: 'Getting started',
		headline: 'Getting started',
		headingLevel: 2,
		background: { color: 'standard' }
	}}
>
	<Section
		section={{
			id: 'install',
			title: '1. Install',
			headline: '1. Install',
			headingLevel: 3,
			headingSize: 'm',
			spacing: 'tight'
		}}
	>
		<p>
			To build your first spatial experience, start with a Svelte 5 / SvelteKit 3 application.
			Spatial Elements adds model collections and detail views to the content layout provided by
			Page Sections. Install both component packages:
		</p>
		<CodeBlock
			language="sh"
			code="npm install @spatial-elements/sveltekit@beta @page-sections/svelte@0.10.0"
		/>
	</Section>
	<Section
		section={{
			id: 'compose',
			title: '2. Compose',
			headline: '2. Compose',
			headingLevel: 3,
			headingSize: 'm',
			spacing: 'tight'
		}}
	>
		<div class="prose">
			<p>
				A section is one meaningful part of a page. A stage is the shared rendering layer that adds
				models to those sections. Keep that stage in your shared SvelteKit layout using
				<a href="/docs/foundations/page-shell/">
					<BookText size="1em" aria-hidden="true" />&nbsp;<code>BrandStageShell</code>
				</a>. Then describe each object with its title, model, lighting and poster in a
				<a href="/docs/reference/types/#spatial-element-data">
					<BookText size="1em" aria-hidden="true" />&nbsp;<code>SpatialElementData</code>
				</a> document.
			</p>
			<p>
				A <a href="/docs/sections/composition/">
					<BookText size="1em" aria-hidden="true" />&nbsp;<code>ContentPage</code>
				</a>
				contains a route's main content. Add a heading and a
				<a href="/docs/sections/card-grid/">
					<BookText size="1em" aria-hidden="true" />&nbsp;CardGrid
				</a>
				or
				<a href="/docs/sections/carousel/">
					<BookText size="1em" aria-hidden="true" />&nbsp;Carousel
				</a>
				to show a collection. A
				<a href="/docs/detail-pages/structure/">
					<BookText size="1em" aria-hidden="true" />&nbsp;<code>SpatialElementPage</code>
				</a> presents one object and its story.
			</p>
			<p>
				<a href="/docs/foundations/page-sections/">
					<BookText size="1em" aria-hidden="true" />&nbsp; Follow the learning path, starting with
					the shared foundation
				</a>
			</p>
		</div>
	</Section>
	<Section
		section={{
			id: 'explore-demo',
			title: '3. Explore',
			headline: '3. Explore',
			headingLevel: 3,
			headingSize: 'm',
			spacing: 'tight'
		}}
	>
		<p>
			The <a href="https://github.com/LauridBergjohann/spatial-elements/tree/main/apps/demo">
				minimal demo
			</a>
			is a small working starting point. Explore the <a href="/showcase/">showcase</a> for richer
			examples and the
			<a href="/docs/examples/"><BookText size="1em" aria-hidden="true" />&nbsp;example gallery</a> for
			the code behind them.
		</p>
	</Section>
</Section>
