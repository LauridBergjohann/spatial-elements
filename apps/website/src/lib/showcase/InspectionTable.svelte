<script lang="ts">
	import { getContext, onMount, tick, untrack } from 'svelte';
	import { STAGE_CONTEXT_KEY, type StageContext } from '@spatial-elements/core/stage/panelContext';
	import { InspectionListLayout } from './inspectionListLayout';
	import type { SpatialInspectionContentState } from '@spatial-elements/sveltekit';
	import type { InspectionRow } from './inspectionData.ts';
	let {
		rows,
		state: inspection,
		parts = false,
		descriptions = false
	}: {
		rows: InspectionRow[];
		state: SpatialInspectionContentState;
		parts?: boolean;
		descriptions?: boolean;
	} = $props();
	let query = $state('');
	let expanded = $state(false);
	let pageSize = $state(3);
	let list = $state<HTMLDivElement>();
	let root: HTMLDivElement, table: HTMLTableElement, head: HTMLTableSectionElement;
	const stage = getContext<StageContext | undefined>(STAGE_CONTEXT_KEY);
	let layout = $state.raw<InspectionListLayout>();
	onMount(() => {
		layout = new InspectionListLayout(
			root,
			list!,
			table,
			head,
			() => filtered.map((row) => row.id),
			(count) => {
				pageSize = count;
			},
			stage
		);
		return () => layout?.destroy();
	});
	$effect(() => {
		visible;
		layout?.update();
	});
	async function toggleList() {
		expanded = !expanded;
		inspection.setHoveredItem(undefined);
		await tick();
		if (!expanded && list) list.scrollTop = 0;
		layout?.update();
	}
	const filtered = $derived(
		rows.filter((row) =>
			`${row.label} ${row.detail ?? ''} ${row.color?.name ?? ''} ${row.description ?? ''}`
				.toLowerCase()
				.includes(query.toLowerCase().trim())
		)
	);
	const visible = $derived(expanded ? filtered : filtered.slice(0, pageSize));
	const hasMore = $derived(filtered.length > pageSize);
	let lastModelSelection = 0;
	$effect(() => {
		const revision = inspection.modelSelectionRevision ?? 0;
		if (!revision || revision === lastModelSelection) return;
		lastModelSelection = revision;
		const id = untrack(() => inspection.selectedItemId);
		if (!id) return;
		untrack(() => {
			query = '';
			if (rows.length > pageSize && rows.findIndex((row) => row.id === id) >= pageSize - 1)
				expanded = true;
		});
		void tick().then(() => {
			const row = list?.querySelector<HTMLElement>(
				'[data-inspection-item="' + CSS.escape(id) + '"]'
			);
			if (!list || !row) return;
			layout?.afterLayout(() => layout?.reveal(row));
		});
	});
</script>

<div
	class="inspection-table"
	bind:this={root}
	data-expanded={expanded}
	data-preview-count={pageSize}
>
	{#if rows.length > 3}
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
	<!-- svelte-ignore a11y_no_noninteractive_tabindex (The expanded native list scroller needs keyboard scrolling.) -->
	<div
		class="table-space"
		class:preview-more={!expanded && hasMore}
		bind:this={list}
		role="region"
		aria-label="Inspection entries"
		tabindex={expanded ? 0 : undefined}
	>
		<table bind:this={table}>
			<caption class="sr-only">
				{parts ? 'Complete parts list' : 'Model inspection entries'}
			</caption>
			<thead bind:this={head}>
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
								onclick={() =>
									inspection.selectItem(inspection.selectedItemId === row.id ? undefined : row.id)}
							>
								<strong>{row.label}</strong>{#if parts}<small>
										{row.detail}
									</small>{/if}{#if descriptions && row.description}<small>
										{row.description}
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
		{#if hasMore}<button type="button" aria-expanded={expanded} onclick={toggleList}>
				{expanded ? 'Show less' : 'Show all'}
			</button>{/if}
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
		overflow-anchor: none;
		min-height: 0;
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
		height: var(--inspection-list-height, auto);
		overflow-y: auto;
		overscroll-behavior-y: contain;
		scrollbar-gutter: stable;
	}
	[data-expanded='false'] .table-space {
		overflow-y: hidden;
	}
	.table-space.preview-more {
		mask-image: linear-gradient(to bottom, #000 calc(100% - 36px), transparent);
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
	thead {
		position: sticky;
		top: 0;
		z-index: 2;
	}
	thead th {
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
	button:focus-visible,
	input:focus-visible {
		outline: 2px solid var(--spatial-element-accent, #00866a);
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
		position: relative;
		z-index: 2;
		display: flex;
		gap: 0.25rem;
		align-items: center;
		justify-content: center;
		min-height: 2.75rem;
	}
	.actions button {
		color: var(--spatial-element-accent, #007d67);
		font-weight: 650;
		padding: 0.65rem 1.5rem;
	}
	.actions button:hover {
		background: color-mix(in srgb, var(--spatial-element-accent, #007d67) 12%, transparent);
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
