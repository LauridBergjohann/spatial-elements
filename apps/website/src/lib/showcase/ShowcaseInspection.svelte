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
		{#if data.anchor !== 'parts-list'}<p>{data.introduction}</p>{/if}
		{#key data.id}<InspectionTable
				rows={data.rows}
				{state}
				parts={data.anchor === 'parts-list'}
			/>{/key}
		{#if data.source}<a href={data.source.url}>{data.source.label}</a>{/if}
	{/snippet}
</SpatialInspectionSection>

<style>
	h2 {
		margin: 0 0 0.75rem;
	}
	p {
		margin: 0 0 1rem;
		font-size: 0.9rem;
	}
	a {
		color: var(--ps-link, #00866a);
		font-size: 0.8rem;
	}
</style>
