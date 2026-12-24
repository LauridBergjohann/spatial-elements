<script lang="ts">
	import { connectionIcon } from './connectionIcons';
	import { modelPartTip, mousePartTip, shortPartName } from './partTooltip';
	import { partHighlight } from './partHighlight';
	import { getContext, onMount, tick, untrack } from 'svelte';
	import Search from '@lucide/svelte/icons/search';
	import Download from '@lucide/svelte/icons/download';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import X from '@lucide/svelte/icons/x';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { tooltip } from '@page-sections/svelte';
	import { STAGE_CONTEXT_KEY, type StageContext } from '@spatial-elements/core/stage/panelContext';
	import {
		STAGE_ANCHOR_NAVIGATION_END_EVENT,
		STAGE_ANCHOR_NAVIGATION_EVENT,
		type StageAnchorNavigationDetail
	} from '@spatial-elements/core/stage/scrollAnimation';
	import { InspectionListLayout } from './inspectionListLayout';
	import type { SpatialInspectionContentState } from '@spatial-elements/sveltekit';
	import {
		nextInspectionSort,
		sortInspectionRows,
		type InspectionRow,
		type InspectionSort,
		type InspectionColumn
	} from './inspectionData';
	import { inspectionThumbnail } from './inspectionThumbnail';

	let {
		rows,
		title,
		product,
		sectionId,
		state: inspection,
		parts = false,
		descriptions = false
	}: {
		rows: InspectionRow[];
		title: string;
		product: string;
		sectionId: string;
		state: SpatialInspectionContentState;
		parts?: boolean;
		descriptions?: boolean;
	} = $props();

	let query = $state('');
	let searchOpen = $state(false);
	let search = $state<HTMLInputElement>();
	let searchButton = $state<HTMLButtonElement>();
	let expanded = $state(false);
	let pageSize = $state(3);
	let list = $state<HTMLDivElement>();
	let root: HTMLDivElement, table: HTMLTableElement, head: HTMLTableSectionElement;
	const stage = getContext<StageContext | undefined>(STAGE_CONTEXT_KEY);
	let layout = $state.raw<InspectionListLayout>();
	let sort = $state<InspectionSort>();
	let pending = $state<string>();
	const modelTip = $derived.by(() => {
		if (!inspection.hoveredTargetId) return;
		const row = rows.find((row) => row.id === inspection.hoveredItemId);
		return row && shortPartName(row.label);
	});
	const quantities = $derived(parts || rows.some((row) => row.quantity !== undefined));
	const bricks = $derived(rows.some((row) => row.brickLink));
	const ordered = $derived(sortInspectionRows(rows, sort));
	const filtered = $derived.by(() => {
		const term = query.toLowerCase().trim();
		return term
			? ordered.filter((row) =>
					[row.label, row.detail, row.color?.name, row.description]
						.join(' ')
						.toLowerCase()
						.includes(term)
				)
			: ordered;
	});
	const visible = $derived(expanded ? filtered : filtered.slice(0, pageSize));
	const hasMore = $derived(filtered.length > pageSize);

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
		const cancelPending = (event: Event) => {
			const { targetId, cancelled } = (event as CustomEvent<StageAnchorNavigationDetail>).detail;
			if (cancelled || targetId !== sectionId) pending = undefined;
		};
		window.addEventListener(STAGE_ANCHOR_NAVIGATION_EVENT, cancelPending);
		window.addEventListener(STAGE_ANCHOR_NAVIGATION_END_EVENT, cancelPending);
		return () => {
			window.removeEventListener(STAGE_ANCHOR_NAVIGATION_EVENT, cancelPending);
			window.removeEventListener(STAGE_ANCHOR_NAVIGATION_END_EVENT, cancelPending);
			layout?.destroy();
		};
	});
	$effect(() => {
		visible;
		layout?.update();
	});

	// A click may precede the first frame in which picking surfaces are ready.
	// Keep only the last explicit request. Hover never starts navigation.
	function select(id: string) {
		if (inspection.active && inspection.ready) {
			pending = undefined;
			inspection.selectItem(inspection.selectedItemId === id ? undefined : id);
		} else if (inspection.active || pending || stage?.navigateToSection?.(sectionId)) {
			pending = id;
		}
	}
	$effect(() => {
		if (!pending || !inspection.active || !inspection.ready) return;
		inspection.selectItem(pending);
		pending = undefined;
	});
	async function toggleList() {
		expanded = !expanded;
		inspection.setHoveredItem(undefined);
		await tick();
		if (!expanded && list) list.scrollTop = 0;
		layout?.update();
	}
	function changeSort(column: InspectionColumn) {
		sort = nextInspectionSort(sort, column);
		inspection.setHoveredItem(undefined);
		if (list) list.scrollTop = 0;
	}
	async function setSearch(open: boolean) {
		searchOpen = open;
		if (!open) query = '';
		await tick();
		(open ? search : searchButton)?.focus({ preventScroll: true });
	}
	let lastModelSelection = 0;
	$effect(() => {
		const revision = inspection.modelSelectionRevision ?? 0;
		if (!revision || revision === lastModelSelection) return;
		lastModelSelection = revision;
		const id = untrack(() => inspection.selectedItemId);
		if (!id) return;
		untrack(() => {
			pending = undefined;
			query = '';
			if (ordered.length > pageSize && ordered.findIndex((row) => row.id === id) >= pageSize - 1)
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

{#snippet heading(column: InspectionColumn, label: string)}
	{@const direction = sort?.column === column ? sort.direction : undefined}
	<th scope="col" class:secondary={column === 'detail' && !parts} aria-sort={direction}>
		<button type="button" onclick={() => changeSort(column)}>
			{label}
			{#if direction === 'ascending'}<ArrowUp size={14} aria-hidden="true" />
			{:else if direction === 'descending'}<ArrowDown size={14} aria-hidden="true" />{/if}
		</button>
	</th>
{/snippet}

<div
	class="inspection-table"
	bind:this={root}
	data-part-panel
	use:partHighlight
	use:modelPartTip={modelTip}
	data-expanded={expanded}
	data-preview-count={pageSize}
	class:quantities
	class:parts
	class:bricks
	class:searching={searchOpen || !!query}
>
	<div class="heading">
		<h2>{title}</h2>
		{#if rows.length > 3}
			<button
				class="open-search"
				type="button"
				aria-label="Search entries"
				use:tooltip={'Search entries'}
				bind:this={searchButton}
				onclick={() => setSearch(true)}
			>
				<Search size={19} />
			</button>
			<div class="search">
				<label>
					<span>Search entries</span>
					<input
						type="search"
						bind:this={search}
						bind:value={query}
						oninput={() => {
							expanded = false;
						}}
						onkeydown={(event) => {
							if (event.key === 'Escape' && matchMedia('(width < 840px)').matches) {
								event.preventDefault();
								void setSearch(false);
							}
						}}
						placeholder={parts ? 'Part or colour' : 'Name or function'}
					/>
				</label>
				<button
					class="close-search"
					type="button"
					aria-label="Close search"
					use:tooltip={'Close search'}
					onclick={() => setSearch(false)}
				>
					<X size={19} />
				</button>
			</div>
		{/if}
	</div>
	{#if bricks}
		<div class="downloads">
			{#each ['csv', 'xml'] as format}
				<a download href={`/assets/assembly/${product}.${format}`}>
					<Download size={15} aria-hidden="true" /> Download {format.toUpperCase()}
				</a>
			{/each}
		</div>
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
					{@render heading('label', parts ? 'Part' : 'Component')}
					{@render heading('detail', parts ? 'Color' : 'Function / size')}
					{#if quantities}{@render heading('quantity', 'Quantity')}{/if}
					{#if bricks}<th class="bricklink" scope="col">BrickLink</th>{/if}
				</tr>
			</thead>
			<tbody>
				{#each visible as row (row.id)}
					<tr
						data-inspection-item={row.id}
						class:selected={inspection.selectedItemId === row.id}
						class:preview={inspection.hoveredItemId === row.id}
						onpointerenter={(event) => {
							if (event.pointerType === 'mouse' && row.targetIds.length)
								inspection.setHoveredItem(row.id);
						}}
						onpointerleave={() => inspection.setHoveredItem(undefined)}
					>
						<th scope="row">
							<button
								type="button"
								use:mousePartTip={shortPartName(row.label)}
								aria-pressed={inspection.selectedItemId === row.id}
								disabled={!row.targetIds.length || (!inspection.ready && !stage?.isEnhanced?.())}
								onfocus={(event) => {
									if (event.currentTarget.matches(':focus-visible'))
										inspection.setHoveredItem(row.id);
								}}
								onblur={() => inspection.setHoveredItem(undefined)}
								onclick={() => select(row.id)}
							>
								{#if product.startsWith('wurm-')}
									{@const Icon = connectionIcon(row.id)}
									<span class="terminal-icon" aria-hidden="true">
										<Icon size={22} strokeWidth={1.7} />
									</span>
								{:else}<img
										src={inspectionThumbnail(product, row.id)}
										width="44"
										height="44"
										alt=""
										loading="lazy"
										decoding="async"
									/>{/if}
								<span>
									<strong>{row.label}</strong>
									{#if parts}<small>{row.brickLink?.number ?? row.detail}</small>{/if}
									{#if descriptions && row.description}<small>{row.description}</small>{/if}
									{#if !row.targetIds.length}<small>
											{row.coverage ?? 'Not represented in this model'}
										</small>{/if}
								</span>
							</button>
						</th>
						<td class:secondary={!parts}>
							{#if row.color}<span class="swatch" style:background={row.color.hex}></span>{row.color
									.name}
							{:else}{row.detail ?? row.description}{/if}
						</td>
						{#if quantities}<td>{row.quantity ?? 1}</td>{/if}
						{#if bricks}
							<td class="bricklink">
								{#if row.brickLink}
									<a
										href={`https://www.bricklink.com/v2/catalog/catalogitem.page?P=${encodeURIComponent(row.brickLink.number)}#T=C&C=${row.brickLink.color}`}
										target="_blank"
										rel="noopener noreferrer"
										aria-label={`Open ${row.label} on BrickLink (new tab)`}
									>
										Open <ExternalLink size={12} aria-hidden="true" />
									</a>
								{/if}
							</td>
						{/if}
					</tr>
				{/each}
				{#if !visible.length}<tr>
						<td colspan={bricks ? 4 : quantities ? 3 : 2}>No matching entries.</td>
					</tr>{/if}
			</tbody>
		</table>
	</div>
	<div class="actions">
		{#if hasMore}<button type="button" aria-expanded={expanded} onclick={toggleList}>
				{expanded ? 'Show less' : 'Show all'}<ChevronDown size={16} aria-hidden="true" />
			</button>{/if}
	</div>
</div>

<style>
	.inspection-table {
		container: inventory / inline-size;
		font-size: 0.85rem;
		color: var(--ps-body);
		overflow-anchor: none;
		min-height: 0;
	}
	.heading {
		margin-bottom: 0.65rem;
	}
	h2 {
		margin: 0 0 0.75rem;
	}
	.open-search,
	.close-search {
		display: none;
	}
	.search,
	label {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}
	label,
	input {
		min-width: 0;
		flex: 1;
	}
	input {
		padding: 0.5rem;
		border: 1px solid var(--ps-border, #ccc);
		border-radius: 6px;
		background: transparent;
		color: inherit;
		font: inherit;
	}
	.table-space {
		height: var(--inspection-list-height, auto);
		overflow: clip;
		touch-action: pan-y;
	}
	.downloads {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
		margin-bottom: 8px;
	}
	.downloads a,
	.bricklink a {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 5px;
		color: var(--ps-heading);
	}
	.downloads a {
		font-size: clamp(0.74rem, 3.2vw, 0.875rem);
		min-height: 40px;
		border-radius: 8px;
		border: 1px solid var(--ps-border);
		text-decoration: none;
	}
	.downloads a:hover {
		background: var(--ps-section-muted);
	}
	.bricklink a {
		position: relative;
		z-index: 1;
	}
	@media (width < 840px) {
		.bricklink {
			display: none;
		}
		.downloads a {
			min-height: 32px;
		}
		.table-space {
			overflow: hidden auto;
			overscroll-behavior-y: contain;
		}
	}
	@media (width >= 840px) {
		.bricks th:first-child {
			width: 42%;
		}
		.bricks th:nth-child(3) {
			width: 5rem;
		}
		.bricks .bricklink {
			width: 4.5rem;
			padding-inline: 3px;
		}
	}
	@media (width >= 840px) {
		@container inventory (width < 425px) {
			.bricks thead th:nth-child(3) {
				width: 4.25rem;
			}
			.bricks .bricklink {
				width: 3.8rem;
			}
			.bricks :is(td, button) {
				padding-inline: 3px;
			}
			.bricks tbody button {
				gap: 5px;
			}
			.bricks tbody img {
				width: 34px;
				height: 34px;
			}
		}
	}
	[data-expanded='true'] .table-space {
		overflow: hidden auto;
		overscroll-behavior-y: contain;
	}
	.table-space.preview-more {
		mask-image: linear-gradient(to bottom, #000 calc(100% - 24px), transparent);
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
	[data-expanded='true'] thead {
		position: sticky;
		top: 0;
		z-index: 2;
	}
	thead th {
		padding: 0;
		background: var(--ps-section-standard);
		font-size: 0.75rem;
		font-weight: 600;
	}
	thead button {
		width: 100%;
		min-height: 34px;
		text-align: left;
		display: flex;
		align-items: center;
		gap: 3px;
	}
	thead button :global(svg) {
		flex: none;
	}
	thead th[aria-sort] {
		color: var(--spatial-element-accent, #007d67);
	}
	th:first-child {
		width: 49%;
	}
	.quantities th:nth-child(3) {
		width: 5.7rem;
	}
	.quantities td:last-child {
		font-variant-numeric: tabular-nums;
	}
	tbody tr {
		position: relative;
		height: 4.2rem;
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
		display: flex;
		align-items: center;
		gap: 0.65rem;
		text-align: left;
	}
	/* One real keyboard control, extended over the complete row. */
	tbody button::after {
		content: '';
		position: absolute;
		inset: 0;
	}
	.terminal-icon {
		display: grid;
		place-items: center;
		flex: none;
		width: 36px;
		height: 36px;
		border-radius: 8px;
		color: var(--ps-accent);
		background: color-mix(in srgb, currentColor 9%, transparent);
	}
	tbody img {
		flex: none;
		object-fit: contain;
		filter: drop-shadow(0 2px 2px #0002);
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
	input:focus-visible,
	tr:has(button:focus-visible) {
		outline: 2px solid var(--spatial-element-accent, #00866a);
		outline-offset: -2px;
	}
	tbody button:focus-visible {
		outline: none;
	}
	.actions button:hover,
	thead button:hover,
	.heading button:hover {
		background: color-mix(in srgb, var(--spatial-element-accent, #007d67) 12%, transparent);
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
		align-items: center;
		justify-content: center;
		min-height: 2.75rem;
	}
	.actions button {
		color: var(--part-label);
		font-weight: 650;
		padding: 0.65rem 1.5rem;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
	}
	[data-expanded='true'] .actions :global(svg) {
		transform: rotate(180deg);
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	@media (width < 840px) {
		.heading {
			display: flex;
			align-items: center;
			justify-content: space-between;
			min-height: 38px;
			margin: -6px -4px 4px 0;
		}
		h2 {
			margin: 0;
		}
		.heading button {
			display: grid;
			place-items: center;
			min-width: 38px;
			height: 38px;
		}
		.search {
			display: none;
			gap: 0.25rem;
		}
		.searching .search {
			display: flex;
			flex: 1;
			min-width: 0;
		}
		.searching h2,
		.searching .open-search {
			display: none;
		}
		label span {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
		input {
			font-size: 16px;
			height: 38px;
		}
		tbody tr {
			height: 3.55rem;
		}
		tbody button {
			gap: 0.4rem;
			padding: 0.35rem 0.2rem;
		}
		tbody img {
			width: 38px;
			height: 38px;
		}
		.actions {
			min-height: 36px;
			margin: 2px -8px -10px;
		}
		.actions button {
			width: 100%;
			min-height: 36px;
			padding: 4px;
		}
	}
	@media (width < 600px) {
		.secondary {
			display: none;
		}
		.inspection-table:not(.parts) th:first-child {
			width: auto;
		}
		.parts th:first-child {
			width: 48%;
		}
		.quantities th:nth-child(3) {
			width: 4.65rem;
		}
		th,
		td,
		thead button {
			padding-inline: 0.15rem;
		}
		tbody img {
			width: 32px;
			height: 32px;
		}
		tbody button {
			gap: 0.3rem;
		}
		.inspection-table {
			font-size: 0.8rem;
		}
	}
</style>
