<script module lang="ts">
	export const examples = [];
</script>

<script lang="ts">
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section } from '@page-sections/svelte';

	import DocFigure from '#lib/docs/DocFigure.svelte';
	import CollectionExample from '#lib/docs/CollectionExample.svelte';
</script>

<DocPage path="/docs/sections/carousel/" showContentMenu>
	<Section section={topic('focus', 'Carousel items')}>
		<div class="prose">
			<p>
				Use the same list as a <a href="/docs/sections/card-grid/">CardGrid</a> when you want to focus
				on one item and show its properties beside it.
			</p>
			<DocFigure
				name="collections"
				alt="The carousel centers attention on one model and its summary, while neighbouring models remain accessible."
				caption="Use a carousel for a featured selection, and a CardGrid when visitors need an overview."
			/>
		</div>
	</Section><Section section={topic('selection', 'Initial selection')}>
		<div class="prose">
			<p>
				To open the second item, set <code>initialIndex</code> to <code>1</code>. The default is
				<code>0</code>.
			</p>
			<p>
				If items can move, choose the product by <code>initialItemKey</code> instead. It matches
				<code>itemKey</code>
				or, when absent, <code>id</code>. It applies on first render. Use
				<code>onselectionchange</code> to track later selections.
			</p>
			<p>
				Set <code>presentation.radius</code> and <code>presentation.depth</code> to change the arrangement
				while preserving the original model scale. Start with the defaults and check a wide screen before
				changing the spacing.
			</p>
			<p>
				Supply <code>summary</code> on each item for features and actions.
				<a href="/features/detail-pages/#properties-panel">
					See the same panel move into a detail page
				</a>.
			</p>
		</div>
	</Section><Section section={topic('model-poses', 'Model poses')}>
		<div class="prose">
			<p>
				Use <code>carouselView</code> to set the starting pose independently of
				<code>gridView</code>.
			</p>
			<p><a href="/showcase/industrial/">Try the product selection in Industrial</a></p>
			<p>
				The carousel reserves room for page navigation and a glimpse of the next section. Its own
				heading shares that space. Long property panels scroll independently in short windows.
			</p>
		</div>
	</Section><CollectionExample kind="carousel" /><Section section={topic('fallback', 'Fallbacks')}>
		<div class="prose">
			<p>
				Supply a poster and a link for every item. Reload without WebGPU and open the second
				product. Its URL should match the one you reached in 3D.
			</p>
		</div>
	</Section>
</DocPage>
