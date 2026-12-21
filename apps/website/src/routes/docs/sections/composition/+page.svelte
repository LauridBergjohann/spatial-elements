<script module lang="ts">
	export const examples = [
		{
			language: 'svelte',
			code: "\u003cscript lang=\"ts\">\n  import { HeadingSection } from '@page-sections/svelte';\n  import { ContentPage, Section, SpatialCardGridSection } from '@spatial-elements/sveltekit';\n  let { data } = $props();\n\u003c/script>\n\n\u003cContentPage hdr=\"/assets/studio.hdr\" page={{ title: 'My collection' }} showContentMenu>\n  \u003cHeadingSection section={{ id: 'title', title: 'My collection', headingLevel: 1 }} />\n  \u003cSection section={{ id: 'introduction', title: 'Collection', headline: 'Collection' }}>\n    \u003cp>Objects to explore from every side.\u003c/p>\n  \u003c/Section>\n  \u003cSpatialCardGridSection\n    section={{ id: 'objects', title: 'Objects', headline: 'Objects' }}\n    list={data.items}\n  />\n\u003c/ContentPage>"
		}
	];
</script>

<script lang="ts">
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section, CodeBlock } from '@page-sections/svelte';
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
</script>

<DocPage path="/docs/sections/composition/" showContentMenu>
	<Section section={topic('page-container', 'Page container')}>
		<div class="prose">
			<p>
				Use one <code>ContentPage</code> per collection route. Add a heading, then arrange ordinary and
				spatial sections in reading order.
			</p>
			<p>
				The <code>page</code> title appears in the browser tab. Use <code>HeadingSection</code> for
				the visible H1. The grid gets its items from
				<a href="/docs/foundations/assets/#collection-data">the collection loader</a>.
			</p>
			<CodeBlock wrap {...examples[0]} highlighted={data.highlights[0]} />
		</div>
	</Section><Section section={topic('section-metadata', 'Section headings')}>
		<div class="prose">
			<p>
				In this example, <code>id: 'objects'</code> makes the grid reachable at
				<code>#objects</code>. Use “Objects” for both <code>title</code> (the menu link) and
				<code>headline</code> (the heading). If you rename the section, keep the same ID so bookmarks
				still work.
			</p>
		</div>
	</Section><Section section={topic('sidebars', 'Sidebars')}>
		<div class="prose">
			<p>
				Pass your chapter list to <code>leftSidebar</code>. Set <code>showContentMenu</code> to build
				“On this page” from the section titles.
			</p>
			<p><a href="/features/content-pages/#page-sections">Compare the available sections</a></p>
			<p><a href="/docs/examples/grid/">Try different content widths and column spans →</a></p>
		</div>
	</Section><Section section={topic('next-section', 'Collections')}>
		<div class="prose">
			<p><a href="/docs/sections/playground/">Change the grid and inspect the resulting code</a></p>
		</div>
	</Section>
</DocPage>
