<script lang="ts">
	import { tick, untrack } from 'svelte';
	import type { SpatialInspectionContentState } from '@spatial-elements/sveltekit';
	import type { InspectionRow } from './inspectionData.ts';
	let {
		rows,
		state: inspection,
		parts = false
	}: { rows: InspectionRow[]; state: SpatialInspectionContentState; parts?: boolean } = $props();
	let query = $state('');
	let expanded = $state(false);
	let list = $state<HTMLDivElement>();
	const pageSize = 6;
	const filtered = $derived(
		rows.filter((row) =>
			`${row.label} ${row.detail ?? ''} ${row.color?.name ?? ''} ${row.description ?? ''}`
				.toLowerCase()
				.includes(query.toLowerCase().trim())
		)
	);
	const visible = $derived(expanded ? filtered : filtered.slice(0, pageSize));
	let lastModelSelection = 0;
	$effect(() => {
		const revision = inspection.modelSelectionRevision ?? 0;
		if (!revision || revision === lastModelSelection) return;
		lastModelSelection = revision;
		const id = untrack(() => inspection.selectedItemId);
		if (!id) return;
		untrack(() => {
			query = '';
			if (rows.findIndex((row) => row.id === id) >= pageSize) expanded = true;
		});
		void tick().then(() => {
			const row = list?.querySelector<HTMLElement>(
				'[data-inspection-item="' + CSS.escape(id) + '"]'
			);
			if (!list || !row) return;
			const target = row.getBoundingClientRect(),
				viewport = list.getBoundingClientRect();
			list.scrollTo({
				top: list.scrollTop + target.top - viewport.top - (viewport.height - target.height) / 2,
				behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
			});
		});
	});
</script>

<div class="inspection-table">
	{#if rows.length > pageSize}
		<label class="search">
			Search entries<input
				type="search"
				bind:value={query}
				oninput={() => {
					expanded = false;
				}}
				placeholder={parts ? 'Part or colour' : 'Name or function'}
			/>
		</label>
	{/if}
	<!-- svelte-ignore a11y_no_noninteractive_tabindex (The scrollable inventory needs keyboard access, including when 3D controls are unavailable.) -->
	<div
		class="table-space"
		bind:this={list}
		tabindex="0"
		role="region"
		aria-label="Inspection entries"
	>
		<table>
			<caption class="sr-only">
				{parts ? 'Complete parts list' : 'Model inspection entries'}
			</caption>
			<thead>
				<tr>
					<th scope="col">{parts ? 'Part' : 'Component'}</th><th scope="col">
						{parts ? 'Color' : 'Function / size'}
					</th>{#if parts || rows.some((row) => row.quantity !== undefined)}<th scope="col">
							Quantity
						</th>{/if}
				</tr>
			</thead>
			<tbody>
				{#each visible as row (row.id)}
					<tr
						data-inspection-item={row.id}
						class:selected={inspection.selectedItemId === row.id}
						class:preview={inspection.hoveredItemId === row.id}
						onpointerenter={() => {
							if (row.targetIds.length) inspection.setHoveredItem(row.id);
						}}
						onpointerleave={() => inspection.setHoveredItem(undefined)}
					>
						<th scope="row">
							<button
								type="button"
								aria-pressed={inspection.selectedItemId === row.id}
								disabled={!inspection.ready || !row.targetIds.length}
								onfocus={() => inspection.setHoveredItem(row.id)}
								onblur={() => inspection.setHoveredItem(undefined)}
								onclick={() => inspection.selectItem(row.id)}
							>
								<strong>{row.label}</strong>{#if parts}<small>
										{row.detail}
									</small>{/if}{#if !row.targetIds.length}<small>
										{row.coverage ?? 'Not represented in this model'}
									</small>{/if}
							</button>
						</th>
						<td>
							{#if row.color}<span class="swatch" style:background={row.color.hex}></span>{row.color
									.name}{:else}{row.detail ?? row.description}{/if}
						</td>
						{#if parts || rows.some((row) => row.quantity !== undefined)}<td>
								{row.quantity ?? 1}
							</td>{/if}
					</tr>
				{/each}
				{#if !visible.length}<tr><td colspan="3">No matching entries.</td></tr>{/if}
			</tbody>
		</table>
	</div>
	<div class="actions">
		{#if filtered.length > pageSize}<button
				type="button"
				aria-expanded={expanded}
				onclick={() => {
					expanded = !expanded;
					inspection.setHoveredItem(undefined);
					list?.scrollTo({ top: 0 });
				}}
			>
				{expanded ? 'Show less' : 'Show all'}
			</button>{/if}
		<button
			type="button"
			disabled={!inspection.ready || !inspection.selectedItemId}
			onclick={() => inspection.selectItem(undefined)}
		>
			Clear selection
		</button>
	</div>
	<small class="availability">
		{inspection.ready
			? `${rows.length} entries in the complete inventory`
			: 'Descriptions remain available. 3D selection becomes available when this section is active.'}
	</small>
</div>

<style>
	.inspection-table {
		font-size: 0.85rem;
		color: var(--ps-body);
	}
	.search {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin-bottom: 0.6rem;
	}
	input {
		min-width: 0;
		flex: 1;
		padding: 0.5rem;
		border: 1px solid var(--ps-border, #ccc);
		border-radius: 6px;
		background: transparent;
		color: inherit;
		font: inherit;
	}
	.table-space {
		max-height: min(60svh, 32rem);
		overflow: auto;
		overscroll-behavior: contain;
		scrollbar-gutter: stable;
	}

	table {
		width: 100%;
		table-layout: fixed;
		border-collapse: collapse;
	}
	th,
	td {
		padding: 0.45rem;
		text-align: left;
		vertical-align: middle;
		border-bottom: 1px solid var(--ps-border, #ccc);
		overflow-wrap: anywhere;
	}
	thead th {
		position: sticky;
		top: 0;
		z-index: 1;
		background: var(--ps-section-standard);
		font-size: 0.75rem;
		font-weight: 500;
	}
	tbody tr {
		height: 4.2rem;
	}
	th:first-child {
		width: 44%;
	}
	th:nth-child(3) {
		width: 18%;
		white-space: nowrap;
	}
	tbody th {
		padding: 0;
	}
	button {
		border: 0;
		border-radius: 6px;
		background: transparent;
		color: inherit;
		font: inherit;
		cursor: pointer;
		padding: 0.45rem;
	}
	tbody button {
		width: 100%;
		text-align: left;
	}
	tbody strong {
		font-weight: 600;
	}
	small {
		display: block;
		font-size: 0.72rem;
		font-weight: 400;
	}
	button:disabled {
		cursor: default;
	}
	.actions button:disabled {
		opacity: 0.4;
	}
	button:focus-visible,
	input:focus-visible {
		outline: 2px solid #00866a;
		outline-offset: -2px;
	}
	tr.selected,
	tr.preview {
		background: color-mix(in srgb, var(--spatial-element-accent, #007d67) 13%, transparent);
	}
	tr.selected {
		box-shadow: inset 3px 0 var(--spatial-element-accent, #007d67);
	}

	.swatch {
		display: inline-block;
		width: 0.9rem;
		height: 0.9rem;
		margin-right: 0.4rem;
		border: 1px solid #888;
		border-radius: 50%;
		vertical-align: middle;
	}
	.actions {
		display: flex;
		gap: 0.25rem;
		align-items: center;
		justify-content: space-between;
		min-height: 2.5rem;
	}
	.availability {
		min-height: 2rem;
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
</style>
