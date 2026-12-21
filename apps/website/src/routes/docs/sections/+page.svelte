<script lang="ts">
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section } from '@page-sections/svelte';
	import GuidePreview from '#lib/docs/GuidePreview.svelte';
</script>

<DocPage path="/docs/sections/">
	<Section section={topic('choose-a-section', 'Hero, grid or carousel?')}>
		<GuidePreview
			media="scenes"
			href="/features/content-pages/#scene-cards"
			label="See how scene cards work"
		/>
		<p>
			A <a href="/docs/sections/hero/">hero</a> lets visitors look around a room. A
			<a href="/docs/sections/card-grid/">grid</a>
			lets them compare rooms side by side. For one product with a price and an action, try a
			<a href="/docs/sections/carousel/">carousel</a>.
		</p>
		<p>
			<a href="/docs/sections/playground/">Switch between a grid and a carousel</a> using the same four
			models.
		</p>
	</Section>
</DocPage>
