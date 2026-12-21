<script lang="ts">
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section } from '@page-sections/svelte';
	import GuidePreview from '#lib/docs/GuidePreview.svelte';
</script>

<DocPage path="/docs/interaction/">
	<Section section={topic('visual-language', 'Glass or frosted?')}>
		<GuidePreview
			media="surfaces"
			href="/features/foundations/#materials-down-to-the-finest-detail"
			label="Compare glass and frosted panels"
		/>
		<p>
			Look at the edge of the panel where it crosses the watch. Glass bends the image underneath.
			Frosted panels soften it. <a href="/docs/interaction/themes/">Choose a material</a>, then
			check that the <a href="/docs/interaction/help/">control labels</a> stay readable in both colour
			modes.
		</p>
	</Section>
</DocPage>
