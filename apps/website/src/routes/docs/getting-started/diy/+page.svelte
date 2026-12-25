<script module lang="ts">
	export const examples = [
		{
			language: 'sh',
			code: 'npx sv create my-gallery --template minimal --types ts --no-add-ons --install npm\ncd my-gallery\nnpm install @spatial-elements/sveltekit@1.1.0 @page-sections/svelte@0.13.0 three@0.187.0'
		},
		{
			filename: 'src/routes/+layout.svelte',
			language: 'svelte',
			code: "\u003cscript lang=\"ts\">\n  import { PageShell } from '@page-sections/svelte';\n  import { BrandStageShell, createSpatialTheme } from '@spatial-elements/sveltekit';\n  import '@page-sections/svelte/styles.css';\n\n  let { children } = $props();\n  const theme = createSpatialTheme({ id: 'gallery', name: 'Form studies' });\n\u003c/script>\n\n\u003cPageShell mode=\"light\">\n  \u003cBrandStageShell {theme}>\n    {#snippet menu()}\u003ca href=\"/\">Form studies\u003c/a>{/snippet}\n    {@render children()}\n  \u003c/BrandStageShell>\n\u003c/PageShell>\n\n\u003cstyle>\n  :global(body) { margin: 0; font-family: system-ui, sans-serif; }\n  a { color: inherit; font-weight: 700; }\n\u003c/style>"
		},
		{
			filename: 'src/lib/knot.ts',
			language: 'ts',
			code: "import type { SpatialElementData } from '@spatial-elements/sveltekit';\n\nexport const knot: SpatialElementData = {\n  id: 'knot',\n  title: 'Torus knot',\n  description: 'One continuous loop of polished amber.',\n  geometry: {\n    low: '/torus-knot-low.glb',\n    high: '/torus-knot-high.glb'\n  },\n  hdr: '/studio.hdr',\n  fallbackImage: '/torus-knot.svg'\n};"
		},
		{
			filename: 'src/routes/knot/+page.svelte',
			language: 'svelte',
			code: "\u003cscript lang=\"ts\">\n  import { SpatialElementPage, Section } from '@spatial-elements/sveltekit';\n  import { knot } from '../../lib/knot';\n\u003c/script>\n\n\u003cSpatialElementPage spatialElement={knot}>\n  \u003cSection section={{ id: 'shape', title: 'Follow the curve', headline: 'Follow the curve' }}>\n    \u003cp>Trace the loop from one crossing to the next.\u003c/p>\n    \u003ca href=\"/\">Back to the collection\u003c/a>\n  \u003c/Section>\n\u003c/SpatialElementPage>"
		},
		{
			language: 'sh',
			code: 'npm run dev -- --open /knot'
		},
		{
			filename: 'src/routes/+page.svelte',
			language: 'svelte',
			code: "\u003cscript lang=\"ts\">\n  import { HeadingSection } from '@page-sections/svelte';\n  import {\n    ContentPage, SpatialCardGridSection, getSpatialListItems\n  } from '@spatial-elements/sveltekit';\n  import { knot } from '../lib/knot';\n\n  const items = getSpatialListItems([knot], '/');\n\u003c/script>\n\n\u003cContentPage page={{ title: 'Form studies' }} hdr={knot.hdr}>\n  \u003cHeadingSection section={{ id: 'title', title: 'Form studies', headingLevel: 1 }} />\n  \u003cSpatialCardGridSection\n    section={{ id: 'collection', title: 'Collection' }}\n    list={items}\n    cardSize=\"l\"\n  />\n\u003c/ContentPage>"
		}
	];
</script>

<script lang="ts">
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section, CodeBlock } from '@page-sections/svelte';
	import Download from '@lucide/svelte/icons/download';
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
	const files = [
		['torus-knot-low.glb', 'Card model'],
		['torus-knot-high.glb', 'Detail model'],
		['torus-knot.svg', 'Poster'],
		['studio.hdr', 'Lighting']
	];
</script>

{#snippet source(index: number)}
	<CodeBlock wrap {...examples[index]} highlighted={data.highlights[index]} />
{/snippet}

<DocPage path="/docs/getting-started/diy/" showContentMenu>
	<Section
		section={{
			id: 'start',
			title: 'Your first model',
			background: { color: 'standard' },
			spacing: 'tight'
		}}
	>
		<p>
			In this tutorial you’ll build a page where you can turn a knot in 3D. Then you’ll make a
			gallery card that opens it. You only need to define the knot once. Change its name at the end
			and you’ll see why.
		</p>
		<p>Allow about five minutes once the packages are installed. Ready? Let’s build it.</p>
	</Section>
	<Section section={topic('install', '1. Create the app')}>
		<p>
			If you don’t have it yet, install <a href="https://nodejs.org/">Node.js 24</a> with npm. In a
			terminal, run these lines in order. Accept the prompt to install the
			<a href="https://svelte.dev/docs/cli/sv-create">Svelte CLI</a> if it appears.
		</p>
		{@render source(0)}
		<p>Open <code>my-gallery</code> in your editor. All paths below start in that folder.</p>
	</Section>
	<Section section={topic('assets', '2. Add the files')}>
		<p>Save these four files directly in <code>static/</code>. Keep the names as shown.</p>
		<div class="downloads">
			<img
				width="180"
				height="155"
				src="/assets/demo/torus-knot.svg"
				alt="Amber torus knot poster"
			/>
			<div>
				{#each files as [file, role]}
					<a download={file} href={'/assets/demo/' + file}>
						<Download size={17} aria-hidden="true" /><span>{file}</span><small>{role}</small>
					</a>
				{/each}
			</div>
		</div>
		<p>
			The card loads the lighter mesh. The detail page can load the finer one. Both use the same
			light, and the poster covers browsers without WebGPU.
		</p>
	</Section>
	<Section section={topic('layout', '3. Share the stage')}>
		<p>
			Replace <code>src/routes/+layout.svelte</code>. <code>PageShell</code> sets the theme. Putting
			<code>BrandStageShell</code> here lets both routes share one renderer.
		</p>
		{@render source(1)}
	</Section>
	<Section section={topic('data', '4. Define the model')}>
		<p>
			Create <code>src/lib/knot.ts</code>. SvelteKit serves files from <code>static/</code> at the site
			root, so each URL starts with a slash.
		</p>
		{@render source(2)}
	</Section>
	<Section section={topic('detail', '5. Build the detail page')}>
		<p>
			Create <code>src/routes/knot/+page.svelte</code>. The folder name gives the object its URL.
			Save the file, then start the dev server with the command below. The section below the model
			explains the shape.
		</p>
		{@render source(3)}
		{@render source(4)}
		<p>
			At <code>/knot</code>, drag to turn the model. Scroll down to find “Follow the curve”. Leave
			the server running.
		</p>
		<img
			class="result"
			src="/documentation/knot.webp"
			width="1250"
			height="716"
			loading="lazy"
			alt="Detail page showing the knot, its title and view controls"
		/>
	</Section>
	<Section section={topic('collection', '6. Add the card')}>
		<p>
			Replace <code>src/routes/+page.svelte</code>. <code>getSpatialListItems</code> combines the
			base path <code>/</code>
			with the ID <code>knot</code> to make the link <code>/knot</code>.
		</p>
		{@render source(5)}
		<p>
			Click “Form studies” in the header. Open the card, then use Back to return to the collection.
		</p>
		<img
			class="result"
			src="/documentation/grid.webp"
			width="1250"
			height="716"
			loading="lazy"
			alt="The finished home page with a single card linking to the torus knot"
		/>
	</Section>
	<Section section={topic('check', 'Check your work')}>
		<p>
			Rename the knot in <code>knot.ts</code>. Both titles should update without changing the route.
			Next, <a href="/docs/sections/card-grid/">try different card sizes</a> or
			<a href="/docs/foundations/assets/">add your own model</a>.
		</p>
		<a class="download" download href="/documentation/gallery.zip">
			<Download size={17} aria-hidden="true" /> Download the finished example (.zip)
		</a>
		<p>
			The ZIP contains the <code>src</code> and <code>static</code> folders. Compare them with your files
			or copy them into a fresh app after step 1.
		</p>
	</Section>
	<Section section={topic('troubleshooting', 'Troubleshooting')}>
		<details>
			<summary>The card shows a picture I can’t rotate</summary>
			<p>
				Open <code>/torus-knot-low.glb</code> and <code>/studio.hdr</code> on your dev server. A 404 means
				a filename or folder differs from step 2. If both files load, check that JavaScript and WebGPU
				are available in this browser. Otherwise the poster stays in place and the link still works.
			</p>
		</details>
		<details>
			<summary>The card opens a 404 page</summary>
			<p>
				Visit <code>/knot</code> directly. The route file must be
				<code>src/routes/knot/+page.svelte</code>. If that works, check the <code>id</code> in
				<code>src/lib/knot.ts</code>. Changing the ID changes the card link.
			</p>
		</details>
		<details>
			<summary>The detail page works but there’s no gallery</summary>
			<p>
				The project has two files called <code>+page.svelte</code>. Step 6 replaces the starter page
				in <code>src/routes/</code>. Keep the page in <code>src/routes/knot/</code> from step 5.
			</p>
		</details>
	</Section>
</DocPage>

<style>
	.download,
	.downloads a {
		display: flex;
		align-items: center;
		gap: 0.55rem;
	}
	.download {
		color: var(--ps-accent);
		font-weight: 600;
	}
	details {
		padding: 0.95rem 0;
		border-bottom: 1px solid var(--ps-border);
	}
	p {
		max-width: 70ch;
		line-height: 1.55;
	}
	code {
		overflow-wrap: anywhere;
	}
	.downloads {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 1rem;
		background: var(--ps-section-muted);
		padding: 1rem;
		border-radius: var(--ps-radius);
	}
	.downloads div {
		flex: 1 1 17rem;
	}
	.downloads img {
		margin: auto;
	}
	.downloads a {
		padding: 0.6rem 0;
		flex-wrap: wrap;
	}
	.downloads small {
		margin-left: auto;
		color: var(--ps-body);
	}
	.result {
		width: 100%;
		height: auto;
		border-radius: var(--ps-radius);
		border: 1px solid var(--ps-border);
		box-sizing: border-box;
	}
	summary {
		cursor: pointer;
		color: var(--ps-accent);
		font-weight: 600;
	}
</style>
