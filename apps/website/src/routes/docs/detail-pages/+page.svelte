<script lang="ts">
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section } from '@page-sections/svelte';
	import GuidePreview from '#lib/docs/GuidePreview.svelte';
</script>

<DocPage path="/docs/detail-pages/">
	<Section section={topic('anatomy', 'The product overview')}>
		<GuidePreview
			media="watch-map"
			href="/features/detail-pages/#interactive-minimap"
			label="Explore the interactive minimap"
		/>
		<p>
			Look at the watch crown. Zoom until it fills the view, then click the minimap to see the whole
			watch again. You get that control from the <a href="/docs/detail-pages/media/">
				3D media entry
			</a>. The <a href="/docs/detail-pages/structure/">detail route</a> supplies the watch and the text
			below it.
		</p>
	</Section>
</DocPage>
