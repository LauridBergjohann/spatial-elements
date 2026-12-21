<script lang="ts">
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section } from '@page-sections/svelte';
	import GuidePreview from '#lib/docs/GuidePreview.svelte';
</script>

<DocPage path="/docs/foundations/">
	<Section section={topic('before-you-build', 'One stage across routes')}>
		<GuidePreview
			media="journey"
			href="/features/foundations/#one-journey-across-multiple-pages"
			label="Follow one object across three pages"
		/>
		<p>
			Put <code>BrandStageShell</code> in the <a href="/docs/foundations/page-shell/">layout</a>
			shared by the grid and the product page. Then give both views the
			<a href="/docs/foundations/assets/">same product ID</a>. Open a card and use Back. The object
			can move between pages because the renderer stays mounted.
		</p>
	</Section>
</DocPage>
