<script lang="ts">
	import { SpatialInspectionSection } from '@spatial-elements/sveltekit';
	import { asv101Inspection, asv101InspectionView, asv101Connections } from './asv101Inspection';
	import InspectionTable from './InspectionTable.svelte';
	const rows = asv101Connections.map((connection) => ({
		id: connection.id,
		label: connection.label,
		detail: `${connection.detail} · Terminals ${connection.terminals}`,
		description: connection.description,
		targetIds: [
			...(asv101Inspection.items.find((item) => item.id === connection.id)?.targetIds ?? [])
		]
	}));
</script>

<SpatialInspectionSection
	id="connections"
	title="Connections"
	view={asv101InspectionView}
	inspection={asv101Inspection}
>
	{#snippet children(state)}
		<h2>Connections</h2>
		<InspectionTable {rows} {state} descriptions />
		<a href="https://infocenter.wurm.de/Content/Download/17403">
			ASV101 product information (PDF)
		</a>
	{/snippet}
</SpatialInspectionSection>

<style>
	h2 {
		margin: 0 0 0.75rem;
	}
	a {
		color: var(--ps-link, #00866a);
		font-size: 0.8rem;
	}
</style>
