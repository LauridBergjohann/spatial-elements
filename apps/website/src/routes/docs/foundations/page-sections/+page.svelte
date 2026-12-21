<script module lang="ts">
	export const examples = [];
</script>

<script lang="ts">
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section } from '@page-sections/svelte';

	import DocFigure from '#lib/docs/DocFigure.svelte';
</script>

<DocPage path="/docs/foundations/page-sections/" showContentMenu>
	<Section section={topic('sections', 'Sections')}>
		<div class="prose">
			<p>
				On a product list, the page title and the card grid have different jobs. Put the title in <code>
					HeadingSection
				</code>
				and the products in <code>SpatialCardGridSection</code>. Both use the same content width.
			</p>
			<p>
				<a href="https://page-sections.bergjohann.com/sections/">Page Sections</a> supplies the layout,
				navigation and controls. Use its standard sections for text, images and video.
			</p>
			<DocFigure
				name="foundations"
				alt="The content foundation supplies HTML, cards and grid; the spatial layer supplies models and interactions."
				caption="You can mix Page Sections content with spatial sections on the same page."
			/>
		</div>
	</Section><Section section={topic('shared-layout', 'Content grid')}>
		<div class="prose">
			<p>
				<code>ContentGrid</code> lays out blocks using the width available inside the section. A narrow
				sidebar can therefore use a smaller grid than the page around it.
			</p>

			<p><a href="/docs/examples/grid/">See how container widths change the grid</a></p>
		</div>
	</Section><Section section={topic('spatial-layer', 'The 3D stage')}>
		<div class="prose">
			<p>
				<code>BrandStageShell</code> shares a renderer across the page. A spatial card tells it which
				object to draw and where its media frame sits. That’s why a product can rotate inside a card while
				its label stays still.
			</p>
			<p><a href="/docs/getting-started/diy/">Build a page from scratch</a></p>
		</div>
	</Section>
</DocPage>
