<script module lang="ts">
	export const examples: Array<{ language: string; code: string }> = [];
</script>

<script lang="ts">
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section } from '@page-sections/svelte';

	import DocFigure from '#lib/docs/DocFigure.svelte';
	import CollectionExample from '#lib/docs/CollectionExample.svelte';
</script>

<DocPage path="/docs/sections/card-grid/" showContentMenu>
	<Section section={topic('how-it-works', 'Products and scenes')}>
		<div class="prose">
			<p>
				Give <a href="/docs/reference/components/#spatial-card-grid-section">
					SpatialCardGridSection
				</a>
				a <code>section</code> and a
				<a href="/docs/reference/components/#spatial-card-grid-section-list">list</a>. Each
				<a href="/docs/reference/types/#spatial-collection-entry">entry</a> can be a single object or
				a whole scene.
			</p>
			<p>
				<a href="/showcase/">Open the Showcase</a> and drag across a room. Follow its link to try the
				same gesture on one product.
			</p>
			<p>
				Use <code>SpatialObject</code> for a model and <code>SpatialScene</code> for a room. Both accept
				links.
			</p>
			<p>
				The title and media share a link. Put secondary actions outside it so keyboard users can
				reach each separately.
			</p>
			<p>
				Use <code>gridView</code> to override the opening angle for this card without changing the detail
				page.
			</p>
			<DocFigure
				name="collections"
				alt="A CardGrid makes all items visible for comparison, while a Carousel emphasizes one at a time."
				caption="Use a grid for browsing and comparing a collection."
			/>
		</div>
	</Section><Section section={topic('settings', 'Card size and framing')}>
		<div class="prose">
			<p>
				Try <code>cardSize="m"</code> for four cards per row on a 12-column grid. Switch to
				<code>"l"</code>
				for tighter product details or <code>"s"</code> to compare more items. Set
				<code>itemSpan</code> only if you need a specific column count.
			</p>
			<p>
				Choose <code>mediaAspect</code> (square, 3:2 or 4:3). The default square frame contains the
				whole model. With <code>contentPlacement="below"</code>, text adds height. With
				<code>"overlay"</code>, the ratio covers the whole card and the model shifts above the text.
			</p>
			<p>
				For overlays, use <code>textTone="light"</code> over a dark gradient or <code>"dark"</code> over
				a light one. Long captions scroll inside a focusable region.
			</p>

			<p>
				Choose a <code>standard</code> or <code>muted</code> surface with <code>cardTone</code>. Use
				<code>cardShadow</code> for extra separation.
			</p>
			<p>
				<a href="/docs/reference/types/#spatial-card-grid-options">
					Inspect every CardGrid option →
				</a>
			</p>
		</div>
	</Section><CollectionExample kind="grid" /><Section
		section={topic('real-collection', 'Filtered lists')}
	>
		<div class="prose">
			<p>
				If filtering changes the order, a visitor should still open the same product. <a
					href="/docs/examples/cards/"
				>
					Try filtering and reordering cards
				</a>.
			</p>
			<p>
				Keep IDs stable when reordering. Supply a distinct <code>itemKey</code> for each repeat.
			</p>
		</div>
	</Section>
</DocPage>
