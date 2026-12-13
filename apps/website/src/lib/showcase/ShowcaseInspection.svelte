<script lang="ts">
	import { SpatialInspectionSection } from '@spatial-elements/sveltekit';
	import type { ShowcaseInspection } from './inspectionData.ts';
	import InspectionTable from './InspectionTable.svelte';
	let { data }: { data: ShowcaseInspection } = $props();
</script>

<SpatialInspectionSection
	id={data.anchor}
	title={data.title}
	view={data.view}
	inspection={data.definition}
>
	{#snippet children(state)}
		<h2>{data.title}</h2>
		{#key data.id}<InspectionTable
				rows={data.rows}
				{state}
				parts={data.anchor === 'parts-list'}
			/>{/key}
	{/snippet}
</SpatialInspectionSection>

<style>
	h2 {
		margin: 0 0 0.75rem;
	}
</style>
