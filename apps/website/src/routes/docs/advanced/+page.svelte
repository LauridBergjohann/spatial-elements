<script lang="ts">
	import { topic } from '#lib/docs/topic.ts';
	import DocPage from '#lib/SpatialDocumentationPage.svelte';
	import { Section } from '@page-sections/svelte';
	import GuidePreview from '#lib/docs/GuidePreview.svelte';
</script>

<DocPage path="/docs/advanced/">
	<Section section={topic('prerequisites', 'From card to detail')}>
		<GuidePreview
			media="compact-header"
			href="/showcase/industrial/"
			label="Open a workstation from the hall"
		/>
		<p>
			A lamp appears twice in your grid, once in each finish. Give each card its own <code>
				itemKey
			</code>
			so the <a href="/docs/advanced/transitions/">transition</a> can find the card you clicked. If
			the model still jumps, compare the
			<a href="/docs/advanced/navigation/">route and scroll position</a> before changing the camera.
		</p>
	</Section>
</DocPage>
