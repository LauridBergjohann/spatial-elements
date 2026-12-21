<script module lang="ts">
	export const examples = [
		{
			language: 'ts',
			code: "import type { SpatialElementData } from '@spatial-elements/sveltekit';\n\n// src/lib/elements.ts — supply these files in static/assets/\nexport const elements: SpatialElementData[] = [{\n  id: 'cube',\n  title: 'Cube',\n  eyebrow: 'Form study',\n  description: 'A simple form to explore from every side.',\n  geometry: { low: '/assets/cube.glb', high: '/assets/cube.glb' },\n  hdr: '/assets/studio.hdr',\n  fallbackImage: '/assets/cube.webp',\n  fallbackImageSize: [800, 800]\n}];"
		},
		{
			language: 'ts',
			code: "import { getSpatialListItems } from '@spatial-elements/sveltekit';\nimport { elements } from '#lib/elements.ts';\n\n// src/routes/studio/categories/list/+page.ts\nexport function load() {\n  return { items: getSpatialListItems(elements, '/studio/elements') };\n}"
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

<DocPage path="/docs/foundations/assets/" showContentMenu>
	<Section section={topic('one-document', 'Element data')}>
		<div class="prose">
			<p>
				The cube below has two jobs. It turns inside a card, then fills the product page. Store its
				name, models and lighting once in <code>src/lib/elements.ts</code>.
			</p>
			<DocFigure
				name="element-data"
				alt="An element document is projected to list items for collections and used directly by the detail page."
				caption="One source of truth keeps collection titles, detail views and model identity consistent."
			/><CodeBlock wrap {...examples[0]} highlighted={data.highlights[0]} />
		</div>
	</Section><Section section={topic('required-fields', 'Required fields')}>
		<div class="prose">
			<p>
				In <a href="/docs/reference/types/#spatial-element-data">SpatialElementData</a>,
				<a href="/docs/reference/types/#spatial-element-data-id"><code>id</code></a>
				identifies the object across routes and
				<a href="/docs/reference/types/#field-spatial-element-data-title"><code>title</code></a>
				gives it a visible name.
				<a href="/docs/reference/types/#spatial-element-data-geometry"><code>geometry</code></a>
				points to the meshes.
				<a href="/docs/reference/types/#spatial-element-data-hdr"><code>hdr</code></a>
				lights them.
			</p>
			<p>
				The example uses one GLB twice. When you have a lighter mesh, change only <code>
					geometry.low
				</code>. Keep the same origin and scale so the cube stays still as the detailed mesh loads.
			</p>
			<p>
				Use a matching poster for <code>fallbackImage</code>. Supply its intrinsic width and height
				in <code>fallbackImageSize</code>.
			</p>
		</div>
	</Section><Section section={topic('collection-data', 'Card links')}>
		<div class="prose">
			<p>
				<code>getSpatialListItems</code> derives card data and appends the encoded object ID to the base
				path.
			</p>
			<CodeBlock wrap {...examples[1]} highlighted={data.highlights[1]} />
			<p>
				The card now links to <code>/studio/elements/cube</code>.
				<a href="/docs/detail-pages/structure/#route-data">Create the matching route</a> so the same URL
				works in a new tab.
			</p>
		</div>
	</Section><Section section={topic('lighting', 'Lighting')}>
		<div class="prose">
			<p>
				Set <code>ContentPage.hdr</code> explicitly. Cards can share a studio even when detail pages have
				individual environments.
			</p>
			<p>
				<a href="/docs/getting-started/diy/#assets">
					Download a matched pair of models and a poster
				</a>
			</p>
		</div>
	</Section>
</DocPage>
