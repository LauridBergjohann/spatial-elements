<script module lang="ts">
	export const examples = [
		{
			language: 'ts',
			code: "import { error } from '@sveltejs/kit';\nimport { findSpatialElement } from '@spatial-elements/sveltekit';\nimport { elements } from '#lib/elements.ts';\nimport type { PageLoad } from './$types';\n\nexport const load: PageLoad = ({ params }) => {\n  const element = findSpatialElement(elements, params.id);\n  if (!element) error(404, 'Element not found');\n  return { element };\n};"
		},
		{
			language: 'svelte',
			code: "\u003cscript lang=\"ts\">\n  import { SpatialElementPage, Section } from '@spatial-elements/sveltekit';\n  let { data } = $props();\n\u003c/script>\n\n\u003cSpatialElementPage spatialElement={data.element}>\n  \u003cSection section={{ id: 'story', title: 'Shape', headline: 'Shape', background: { color: 'standard' } }}>\n    \u003cp>Turn the cube to compare its six faces.\u003c/p>\n  \u003c/Section>\n  \u003cSection section={{ id: 'materials', title: 'Materials', headline: 'Materials', background: { color: 'muted' } }}>\n    \u003cp>A matte finish spreads the light over each face.\u003c/p>\n  \u003c/Section>\n\u003c/SpatialElementPage>"
		}
	];
</script>

<script lang="ts">
	import GuidePreview from '#lib/docs/GuidePreview.svelte';
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section, CodeBlock } from '@page-sections/svelte';
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
</script>

<DocPage path="/docs/detail-pages/structure/" showContentMenu>
	<Section section={topic('route-data', 'Load the object')}>
		<div class="prose">
			<p>
				A request for <code>/studio/elements/cube</code> gives you
				<code>params.id === 'cube'</code>. Create
				<code>src/routes/studio/elements/[id]/+page.ts</code>
				and look up that ID in <a href="/docs/foundations/assets/">your element data</a>.
			</p>
			<CodeBlock wrap {...examples[0]} highlighted={data.highlights[0]} />
			<p>Open the same URL with a made-up ID. The loader should return a 404.</p>
		</div>
	</Section><Section section={topic('detail-component', 'Render the page')}>
		<div class="prose">
			<p>
				In the same folder, create <code>+page.svelte</code>. Pass the object to
				<code>SpatialElementPage</code> and put the sections below the overview inside it.
			</p>
			<CodeBlock wrap {...examples[1]} highlighted={data.highlights[1]} />
			<p>
				A URL ending in <code>#materials</code> now leads to the second section. Keep its
				<code>id</code> when you change the heading.
			</p>
		</div>
	</Section><Section section={topic('summary-and-content', 'Overview and content')}>
		<GuidePreview
			media="docking"
			href="/features/detail-pages/#submenu-and-scroll-header"
			label="Watch the submenu dock"
		/>
		<div class="prose">
			<p>
				Put the primary action beside the model. Save specifications and instructions for sections
				below.
			</p>
			<p>
				Use <code>headerDetails</code> for information visitors need while scrolling, such as a quantity
				selector.
			</p>
			<p>
				<a href="/showcase/consumer/logitech-brio-500/">Follow the section links on Brio 500 →</a>
			</p>
		</div>
	</Section>
	<Section section={topic('split-sections', 'Section links')}>
		<div class="prose">
			<p>
				Need to point at a joint, show how it fits or identify a spare part? <a
					href="/docs/detail-pages/spatial-sections/"
				>
					Choose a feature, assembly or inspection section
				</a>.
			</p>

			<h3 id="assembly-sections">Assembly and inspection</h3>
		</div>
	</Section>
</DocPage>
