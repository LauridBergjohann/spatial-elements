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
		{#key data.id}<InspectionTable
				product={data.id}
				title={data.title}
				sectionId={data.anchor}
				rows={data.rows}
				{state}
				parts={data.anchor === 'parts-list'}
			/>{/key}
	{/snippet}
</SpatialInspectionSection>
