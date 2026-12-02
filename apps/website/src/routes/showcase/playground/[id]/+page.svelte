<script lang="ts">
	import { SpatialElementPage, Section } from '@spatial-elements/sveltekit';
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
</script>

<SpatialElementPage spatialElement={data.element}>
	<Section
		section={{
			id: 'the-build',
			title: 'The build',
			headline: 'Made for a little adventure',
			background: { color: 'standard', size: 'standard' }
		}}
	>
		<p>{data.model.description}</p>
		<p>
			Built from {data.model.bricks} bricks across {data.model.steps} steps. Use the slider in the properties
			panel to reveal the construction, or jump straight back to the complete car.
		</p>
	</Section>
	<Section
		section={{
			id: 'design-notes',
			title: 'Design notes',
			headline: 'An original brick build',
			background: { color: 'muted', size: 'standard' }
		}}
	>
		<p>
			Designed by Laurid Bergjohann in BrickLink Studio. The three patrol cars share a playful
			colour palette, with a different scale and character for each build.
		</p>
		<p>
			Geometry is derived from the <a href="https://ldraw.org/">LDraw Parts Library</a>. Selected
			printed tiles are shown without decoration, and the dome-lid cup is represented by a standard
			cup.
		</p>
		<p>
			<a href="/assets/playground/credits.txt">Model credits, sources and licenses</a> ·
			<a href="/showcase/playground/">Explore all brick builds</a>
		</p>
	</Section>
</SpatialElementPage>
