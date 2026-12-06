<script lang="ts">
	import type { SpatialInspectionContentState } from '@spatial-elements/sveltekit';
	import type { InspectionRow } from './inspectionData.ts';
	let {
		rows,
		state: inspection,
		parts = false
	}: { rows: InspectionRow[]; state: SpatialInspectionContentState; parts?: boolean } = $props();
	let query = $state('');
	let page = $state(0);
	const pageSize = 4;
	const filtered = $derived(
		rows.filter((row) =>
			`${row.label} ${row.detail ?? ''} ${row.color?.name ?? ''} ${row.description ?? ''}`
				.toLowerCase()
				.includes(query.toLowerCase().trim())
		)
	);
	const pages = $derived(Math.max(1, Math.ceil(filtered.length / pageSize)));
	const currentPage = $derived(Math.min(page, pages - 1));
	const visible = $derived(filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize));
	const current = $derived(
		rows.find((row) => row.id === (inspection.hoveredItemId ?? inspection.selectedItemId))
	);
	function reveal() {
		if (!current) return;
		query = '';
		page = Math.floor(rows.findIndex((row) => row.id === current.id) / pageSize);
	}
</script>

<div class="inspection-table">
	{#if rows.length > pageSize}
		<label class="search">
			Search entries<input
				type="search"
				bind:value={query}
				oninput={() => {
					page = 0;
				}}
				placeholder={parts ? 'Part or colour' : 'Name or function'}
			/>
		</label>
	{/if}
	<div class="current-entry" data-inspection-current>
		<div>
			<strong>{current?.label ?? 'Explore the model'}</strong><span>
				{current?.description ??
					current?.coverage ??
					current?.detail ??
					'Point to a part or choose an entry.'}
			</span>
		</div>
		<button type="button" onclick={reveal} disabled={!current}>Show in list</button>
	</div>
	<div class="table-space">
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
		{#if rows.length > pageSize}<button
				type="button"
				aria-label="Previous entries"
				disabled={currentPage === 0}
				onclick={() => {
					page = currentPage - 1;
					inspection.setHoveredItem(undefined);
				}}
			>
				Previous
			</button><span>{currentPage + 1} / {pages}</span><button
				type="button"
				aria-label="Next entries"
				disabled={currentPage + 1 >= pages}
				onclick={() => {
					page = currentPage + 1;
					inspection.setHoveredItem(undefined);
				}}
			>
				Next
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
	.current-entry {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		height: 5rem;
		border-block: 1px solid var(--ps-border, #ccc);
	}
	.current-entry div {
		min-width: 0;
		flex: 1;
	}
	.current-entry strong,
	.current-entry span {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
	}
	.current-entry span {
		font-size: 0.78rem;
		margin-top: 0.25rem;
	}
	.current-entry button {
		flex-shrink: 0;
	}
	.table-space {
		min-height: 19rem;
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
	.actions button:disabled,
	.current-entry button:disabled {
		opacity: 0.4;
	}
	button:focus-visible,
	input:focus-visible {
		outline: 2px solid #00866a;
		outline-offset: -2px;
	}
	tr.selected {
		background: color-mix(in srgb, #007d67 13%, transparent);
		box-shadow: inset 3px 0 #007d67;
	}
	tr.preview {
		background: color-mix(in srgb, #e5a323 14%, transparent);
		box-shadow: inset 3px 0 #e5a323;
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
