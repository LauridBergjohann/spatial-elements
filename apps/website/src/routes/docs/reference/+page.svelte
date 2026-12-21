<script module lang="ts">
	export const examples = [];
</script>

<script lang="ts">
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section } from '@page-sections/svelte';
</script>

<DocPage path="/docs/reference/" showContentMenu>
	<Section section={topic('lookup', 'Two common lookups')}>
		<div class="prose">
			<p>
				<strong>Which prop selects the first slide?</strong> Look up <code>initialItemKey</code> on
				<a href="/docs/reference/components/#spatial-carousel-section">SpatialCarouselSection</a>,
				then <a href="/docs/sections/carousel/#try-it-yourself">try a different starting item</a>.
			</p>
			<p>
				<strong>Where do the two model URLs go?</strong> Open
				<a href="/docs/reference/types/#spatial-element-data-geometry">geometry</a>
				on <code>SpatialElementData</code>. The linked
				<a href="/docs/reference/types/#spatial-element-geometry">SpatialElementGeometry</a>
				type shows the required <code>low</code> and <code>high</code> fields.
			</p>
		</div>
	</Section>
</DocPage>
