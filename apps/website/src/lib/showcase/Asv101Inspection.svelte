<script lang="ts">
	import { SpatialInspectionSection } from '@spatial-elements/sveltekit';
	import { asv101Inspection, asv101InspectionView, asv101Connections } from './asv101Inspection';
</script>

<SpatialInspectionSection
	id="connections"
	title="Connections"
	view={asv101InspectionView}
	inspection={asv101Inspection}
>
	{#snippet children(state)}
		<div class="connections">
			<h2>Connections</h2>
			<p>
				Select an entry or a marked connection on the model to explore these three connection
				groups.
			</p>
			<table>
				<caption>Selected ASV101 connections</caption>
				<thead><tr><th scope="col">Connection</th><th scope="col">Function</th></tr></thead>
				<tbody>
					{#each asv101Connections as connection (connection.id)}
						<tr
							data-inspection-item={connection.id}
							class:selected={state.selectedItemId === connection.id}
							class:preview={state.hoveredItemId === connection.id}
							onpointerenter={() => state.setHoveredItem(connection.id)}
							onpointerleave={() => state.setHoveredItem(undefined)}
						>
							<th scope="row">
								<button
									type="button"
									aria-pressed={state.selectedItemId === connection.id}
									disabled={!state.active || !state.ready}
									onfocus={() => state.setHoveredItem(connection.id)}
									onblur={() => state.setHoveredItem(undefined)}
									onclick={() => state.selectItem(connection.id)}
								>
									<strong>{connection.label}</strong><span>{connection.detail}</span><small>
										Terminals {connection.terminals}
									</small>
								</button>
							</th>
							<td>{connection.description}</td>
						</tr>
					{/each}
				</tbody>
			</table>
			<div class="selection-actions">
				{#if state.selectedItemId}<button
						type="button"
						disabled={!state.active || !state.ready}
						onclick={() => state.selectItem(undefined)}
					>
						Clear selection
					</button>{/if}
				{#if !state.ready}<small>
						The descriptions are available here. Interactive markers appear when this section's 3D
						view is ready.
					</small>{/if}
			</div>
			<a href="https://infocenter.wurm.de/Content/Download/17403">
				ASV101 product information (PDF)
			</a>
		</div>
	{/snippet}
</SpatialInspectionSection>

<style>
	.connections {
		color: var(--ps-body);
		font: inherit;
	}
	h2 {
		margin: 0 0 1rem;
	}
	p {
		margin: 0 0 1.25rem;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		table-layout: fixed;
		font-size: 0.9rem;
	}
	caption {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	th,
	td {
		padding: 0.8rem 0.65rem;
		text-align: left;
		vertical-align: top;
		border-bottom: 1px solid var(--ps-border, #ccc);
	}
	thead th {
		font-size: 0.8rem;
		font-weight: 500;
	}
	th:first-child {
		width: 43%;
	}
	tbody th {
		padding: 0.25rem 0;
	}
	td {
		line-height: 1.5;
	}
	tr.selected {
		background: color-mix(in srgb, #007d67 13%, transparent);
		box-shadow: inset 3px 0 #007d67;
	}
	tr.preview {
		background: color-mix(in srgb, #e5a323 14%, transparent);
		box-shadow: inset 3px 0 #e5a323;
	}
	tr.selected.preview {
		box-shadow: inset 3px 0 #007d67;
		background: color-mix(in srgb, #007d67 19%, transparent);
	}
	button {
		font: inherit;
		color: inherit;
		border: 0;
		background: transparent;
		cursor: pointer;
		border-radius: 6px;
	}
	th button {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		width: 100%;
		padding: 0.55rem 0.65rem;
		text-align: left;
	}
	th button span,
	small {
		font-size: 0.8rem;
		font-weight: 400;
	}
	button:focus-visible {
		outline: 2px solid #00866a;
		outline-offset: -2px;
	}
	button:disabled {
		cursor: default;
	}
	.selection-actions {
		display: flex;
		align-items: center;
		min-height: 2.8rem;
		margin: 0.4rem 0;
	}
	.selection-actions button {
		padding: 0.4rem 0.65rem;
		text-decoration: underline;
	}
	a {
		color: var(--ps-link, #00866a);
		font-size: 0.85rem;
	}
	@media (max-width: 430px) {
		th,
		td {
			padding-inline: 0.5rem;
		}
		th button {
			padding-inline: 0.5rem;
		}
		table {
			font-size: 0.85rem;
		}
	}
</style>
