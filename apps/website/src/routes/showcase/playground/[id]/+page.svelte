<script lang="ts">
	import { SpatialElementPage, SpatialAssemblySection, Section } from '@spatial-elements/sveltekit';
	import type { PageData } from './$types';
	import ShowcaseInspection from '#lib/showcase/ShowcaseInspection.svelte';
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
			Built from {data.model.bricks} bricks across {data.model.steps} steps. Explore the assembly instructions
			below to see the model after each building step.
		</p>
	</Section>
	<SpatialAssemblySection
		id="assembly-instructions"
		title="Assembly instructions"
		contentSide="left"
		view={{ azimuth: 45, elevation: 30 }}
	>
		{#snippet children({ selectedStep, steps })}
			<h2>Assembly instructions</h2>
			<p>{data.model.description}</p>
			<p>
				Step {selectedStep} of {steps} shows the model after completing that stage of the build.
			</p>
			<p>
				Use Previous, Next or the slider beside the model to explore the existing building sequence.
				Rotate the model to examine the parts from another angle.
			</p>
			<p>
				Start with the complete car and move back through the build. Your selected step is
				remembered while you explore the complete model in the parts list. Return here to resume
				that step.
			</p>
		{/snippet}
	</SpatialAssemblySection>
	{#if data.inspection}<ShowcaseInspection data={data.inspection} />{/if}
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
