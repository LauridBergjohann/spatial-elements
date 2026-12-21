<script module lang="ts">
	export const examples = [
		{
			language: 'svelte',
			code: "\u003cscript lang=\"ts\">\n  import { PageShell, Footer } from '@page-sections/svelte';\n  import { BrandStageShell, createSpatialTheme } from '@spatial-elements/sveltekit';\n  import '@page-sections/svelte/styles.css';\n  let { children } = $props();\n  const theme = createSpatialTheme({ id: 'studio', name: 'My collection' });\n  const items = [{ id: 'collection', label: 'Collection', href: '/studio/categories/list/' }];\n\u003c/script>\n\n\u003cPageShell mode=\"light\">\n  \u003cBrandStageShell {theme} {items} colorScheme=\"light\">\n    {#snippet brand()}\u003ca href=\"/\">My collection\u003c/a>{/snippet}\n    {@render children()}\n    {#snippet footer()}\n      \u003cFooter footnote=\"My collection\" links={[{ label: 'About', href: '/about/' }]} />\n    {/snippet}\n  \u003c/BrandStageShell>\n\u003c/PageShell>"
		}
	];
</script>

<script lang="ts">
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section, CodeBlock } from '@page-sections/svelte';
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
	import DocFigure from '#lib/docs/DocFigure.svelte';
</script>

<DocPage path="/docs/foundations/page-shell/" showContentMenu>
	<Section section={topic('semantic-page', 'Layout or page?')}>
		<div class="prose">
			<p>
				Move between two products. What should stay on screen? Put those parts, usually the header,
				renderer and footer, in <code>src/routes/+layout.svelte</code>. Each
				<code>+page.svelte</code> supplies the content that changes.
			</p>
			<DocFigure
				name="site-shell"
				alt="Header and footer surround one main area, which contains either a ContentPage or a SpatialElementPage."
				caption="Both kinds of page live under the same layout. Do not nest one page component inside another."
			/>
		</div>
	</Section><Section section={topic('persistent-layout', 'Shared stage')}>
		<div class="prose">
			<p>
				<code>PageShell</code> applies the HTML theme. <code>BrandStageShell</code> shares the 3D
				stage. Give <code>createSpatialTheme</code> an ID and a name to use the default materials.
			</p>
			<p>
				Pass the menu links as <code>items</code>. Use the <code>brand</code> and
				<code>footer</code> snippets for your own markup.
			</p>
			<CodeBlock wrap {...examples[0]} highlighted={data.highlights[0]} />
			<p>
				Keep the theme ID stable across routes. Use a nested layout to limit the shared stage to one
				part of your site.
			</p>
		</div>
	</Section><Section section={topic('route-content', 'Route content')}>
		<div class="prose">
			<p>
				Use <code>ContentPage</code> for a collection or article and <code>SpatialElementPage</code> for
				a single product. Each renders a main landmark, so choose one per route.
			</p>
			<p>
				Load the object in <a href="/docs/detail-pages/structure/">the detail route</a>. A direct
				URL should work even if the visitor skipped the collection.
			</p>
			<p>
				The <a href="https://page-sections.bergjohann.com/docs/page-layout/">
					Page Sections page-layout guide
				</a> covers header composition, breadcrumbs and content sidebars in more depth.
			</p>
		</div>
	</Section><Section section={topic('shared-footer', 'Site footer')}>
		<div class="prose">
			<p>
				Use <code>BrandStageShell.footer</code> once. A footer inside each page would move with the transitioning
				content.
			</p>
			<p>
				<a href="/showcase/consumer/logitech-ergo-k860/">Try a long page with a shared footer</a>
			</p>
		</div>
	</Section>
</DocPage>
