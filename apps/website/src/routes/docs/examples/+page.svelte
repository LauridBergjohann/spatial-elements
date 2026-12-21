<script lang="ts">
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section } from '@page-sections/svelte';
	import GuidePreview from '#lib/docs/GuidePreview.svelte';
</script>

<DocPage path="/docs/examples/">
	<Section section={topic('guide', 'Card sizes')}>
		<GuidePreview
			media="cards"
			href="/docs/sections/card-grid/#try-it-yourself"
			label="Change the size of the cards and copy the code"
		/>
		<p>
			Open <a href="/docs/examples/cards/">Card layouts</a> and turn on descriptions. Compare the
			same title on a small and a large card. Then change the
			<a href="/docs/examples/grid/">column spans</a> to see when the cards wrap.
		</p>
	</Section>
</DocPage>
