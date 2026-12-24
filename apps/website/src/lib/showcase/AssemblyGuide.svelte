<script lang="ts">
	import { DocumentPreview } from '@page-sections/svelte';
	import documents from './documents.json';
	import { partHighlight } from './partHighlight';
	import { getContext, onMount } from 'svelte';
	import { Download, Play, ArrowLeft } from '@lucide/svelte';
	import { modelPartTip, mousePartTip, shortPartName } from './partTooltip';
	import { STAGE_CONTEXT_KEY, type StageContext } from '@spatial-elements/core/stage/panelContext';
	import {
		STAGE_ANCHOR_NAVIGATION_END_EVENT,
		type StageAnchorNavigationDetail
	} from '@spatial-elements/core/stage/scrollAnimation';
	import type { SpatialAssemblyContentState } from '@spatial-elements/core/spatial-element/spatialSplitSection';
	import type { ShowcaseInspection } from './inspectionData';
	import { inspectionThumbnail } from './inspectionThumbnail';

	let {
		state: build,
		inventory,
		introduction,
		instructions
	}: {
		state: SpatialAssemblyContentState;
		inventory: ShowcaseInspection;
		introduction?: string;
		instructions?: readonly string[];
	} = $props();
	const stage = getContext<StageContext>(STAGE_CONTEXT_KEY);
	const pdf = $derived(
		'/assets/assembly/' + inventory.id.replace('brick-police-', 'police-car-') + '.pdf'
	);
	const guide = $derived(Object.values(documents).find((document) => document.href === pdf));
	const steps = $derived(inventory.definition.assemblySteps);
	const modelTip = $derived.by(() => {
		const target = build.hoveredTargetId;
		if (!target) return;
		const row = inventory.rows.find((row) => row.id === build.hoveredItemId);
		if (!row) return;
		const step = (steps?.findIndex((ids) => ids.includes(target)) ?? -1) + 1;
		const label = shortPartName(row.label);
		return step && (!build.started || step < build.selectedStep)
			? label + ' · Step ' + step
			: label;
	});
	const groups = $derived.by(() => {
		const targets = new Set(steps?.[build.selectedStep - 1]);
		return inventory.rows.flatMap((row) => {
			const count = row.targetIds.filter((id) => targets.has(id)).length;
			return count ? [{ row, count }] : [];
		});
	});
	let pending = $state<number>();
	let pendingItem = $state<string>();
	function select(id: string) {
		if (build.active && build.partsReady)
			build.selectItem?.(build.selectedItemId === id ? undefined : id);
		else if (build.active || stage.navigateToSection?.('assembly-instructions')) pendingItem = id;
	}
	function goTo(step: number) {
		pendingItem = undefined;
		if (build.active) build.setStep(step);
		else if (stage.navigateToSection?.('assembly-instructions')) pending = step;
	}
	onMount(() => {
		const cancel = (event: Event) => {
			const { cancelled, targetId } = (event as CustomEvent<StageAnchorNavigationDetail>).detail;
			if (cancelled || targetId !== 'assembly-instructions') {
				pending = undefined;
				pendingItem = undefined;
			}
		};
		window.addEventListener(STAGE_ANCHOR_NAVIGATION_END_EVENT, cancel);
		return () => window.removeEventListener(STAGE_ANCHOR_NAVIGATION_END_EVENT, cancel);
	});
	$effect(() => {
		if (pendingItem && build.active && build.partsReady) {
			build.selectItem?.(pendingItem);
			pendingItem = undefined;
		}
		if (pending && build.active && build.ready) {
			build.setStep(pending);
			pending = undefined;
		}
	});
</script>

<div class="guide" data-part-panel use:partHighlight use:modelPartTip={modelTip}>
	<div class:actions={!build.started}>
		<h2>Assembly instructions</h2>
		{#if !build.started}
			<p>
				{introduction ??
					`Build the model in ${build.steps} interactive steps. In 3D, each part goes straight into its final position. The PDF also numbers some steps for joining subassemblies.`}
			</p>
			<a
				href={pdf}
				download
				class:document={!!guide}
				aria-label={guide
					? `Download PDF · ${guide.title} assembly instructions, ${guide.count} pages`
					: undefined}
			>
				{#if guide}
					<div class="sheets">
						<DocumentPreview
							pages={guide.pages}
							label={guide.title + ' assembly instructions (PDF)'}
							variant="auto"
							mode="enter"
						/>
					</div>
				{/if}
				<span>
					<Download size={16} aria-hidden="true" /> Download PDF
					{#if guide}<small>{guide.count} pages</small>{/if}
				</span>
			</a>
			<button type="button" disabled={!build.ready} onclick={() => goTo(1)}>
				<Play size={17} />Start interactive build
			</button>
		{/if}
	</div>
	{#if build.started}
		<h3 aria-live="polite">Step {build.selectedStep}/{build.steps}</h3>
		{#if instructions}<p>{instructions[build.selectedStep - 1]}</p>{/if}
		<ul aria-label="Parts for this step">
			{#each groups as { row, count } (row.id)}
				{@const label = count + ' × ' + row.label + (row.color ? ' · ' + row.color.name : '')}
				<li>
					<button
						type="button"
						data-build-part={row.id}
						class:preview={row.id === build.hoveredItemId &&
							(!build.hoveredTargetId ||
								steps?.[build.selectedStep - 1]?.includes(build.hoveredTargetId))}
						class:selected={row.id === build.selectedItemId}
						aria-pressed={row.id === build.selectedItemId}
						disabled={!build.ready}
						onclick={() => select(row.id)}
						onfocus={(event) => {
							if (event.currentTarget.matches(':focus-visible')) build.setHoveredItem(row.id);
						}}
						onblur={() => build.setHoveredItem()}
						use:mousePartTip={shortPartName(row.label)}
						aria-label={label}
						onpointerenter={(event) => {
							if (event.pointerType === 'mouse') build.setHoveredItem(row.id);
						}}
						onpointerleave={() => build.setHoveredItem()}
					>
						<img
							src={inspectionThumbnail(inventory.id, row.id)}
							alt={row.label}
							width="60"
							height="60"
						/>
						<span>{count}×</span>
					</button>
				</li>
			{/each}
		</ul>
		<button class="overview" type="button" onclick={() => goTo(build.steps + 1)}>
			<ArrowLeft size={16} />Back to overview
		</button>
	{/if}
</div>

<style>
	.guide {
		--accent: var(--spatial-element-accent, #007d67);
		container-type: inline-size;
		min-height: 252px;
		color: var(--ps-body);
	}
	h2,
	h3,
	p {
		margin: 0;
	}
	h2 {
		color: var(--ps-heading);
		font-size: clamp(1.2rem, 2vw, 1.65rem);
		line-height: 1.25;
	}
	p {
		margin: 12px 0 20px;
		line-height: 1.55;
	}
	h3 {
		color: var(--part-label);
		margin: 10px 0;
		font-size: 1rem;
		font-variant-numeric: tabular-nums;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	button,
	a {
		display: inline-flex;
		gap: 8px;
		align-items: center;
		justify-content: center;
		min-height: 42px;
		border: 1px solid var(--ps-border);
		color: inherit;
		padding: 6px 12px;
		box-sizing: border-box;
		border-radius: 8px;
		cursor: pointer;
		font: inherit;
		font-size: 0.9rem;
		font-weight: 600;
		text-decoration: none;
	}
	button {
		color: white;
		background: var(--accent);
		border-color: transparent;
	}
	.overview {
		color: var(--part-label);
		background: transparent;
		padding-inline: 0;
		margin-top: 12px;
	}
	.overview:hover {
		text-decoration: underline;
	}
	button:disabled {
		opacity: 0.55;
		cursor: default;
	}
	.actions a.document {
		flex: 1 1 100%;
		min-width: 0;
		flex-direction: column;
		gap: 0;
		padding: 0 0 12px;
	}
	.sheets {
		width: 100%;
	}
	/* Keep one native download link for both preview and caption, also without JS.
	   Drive the same lift as DocumentPreview's href (which has no download prop). */
	@media (prefers-reduced-motion: no-preference) {
		.document :global(.ps-document-preview .sheets) {
			transition: --doc-lift 240ms ease-out;
		}
		.document:focus-visible :global(.ps-document-preview .sheets) {
			--doc-lift: 1;
		}
		@media (hover: hover) and (pointer: fine) {
			.document:hover :global(.ps-document-preview .sheets) {
				--doc-lift: 1;
			}
		}
	}
	@media (width < 600px) {
		.actions a.document {
			flex-direction: row;
			gap: clamp(8px, 5cqi, 24px);
			padding: 6px;
		}
		.sheets {
			width: min(41%, 136px);
			flex-shrink: 0;
		}
	}
	.actions h2,
	.actions p {
		flex-basis: 100%;
	}
	.actions p {
		margin: 2px 0 10px;
	}
	@media (min-width: 2300px) {
		/* The fullscreen tray can be narrower than the 3XL reading pane. */
		@container (min-width: 930px) {
			.actions:has(.document) {
				display: grid;
				grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
				grid-template-rows: 1fr auto 1fr;
				column-gap: 24px;
			}
			.actions h2 {
				align-self: end;
			}
			.actions a.document {
				grid-column: 2;
				grid-row: 1 / -1;
			}
			.actions button {
				place-self: start;
			}
		}
	}
	.actions span {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 4px;
	}
	.actions small {
		flex-basis: 100%;
		text-align: center;
		font-weight: 400;
	}
	.actions button {
		flex: 1 1 auto;
	}
	.actions a:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.actions button:enabled:hover {
		filter: brightness(1.1);
	}
	a:hover {
		background: color-mix(in srgb, var(--accent) 10%, transparent);
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	li {
		width: min(80px, calc((100% - 18px) / 4));
	}
	li button {
		display: grid;
		color: inherit;
		border: 0;
		width: 100%;
		justify-items: center;
		gap: 2px;
		padding: 4px;
		box-sizing: border-box;
		border-radius: 8px;
		background: color-mix(in srgb, currentColor 5%, transparent);
		font-size: 0.83rem;
		font-weight: 600;
		line-height: 1.2;
	}
	img {
		width: 100%;
		max-width: 56px;
		aspect-ratio: 1;
		object-fit: contain;
	}
	li button:focus-visible {
		outline: 2px solid var(--part-marker);
		outline-offset: 2px;
	}
	@container (width < 380px) {
		button,
		a {
			flex: 1 1 100%;
		}
		img {
			max-width: 46px;
		}
		p {
			margin: 8px 0 12px;
		}
	}
	@media (width < 840px) {
		.guide {
			min-height: 218px;
		}
		h3 {
			margin: 6px 0;
		}
	}
	@media (600px <= width < 840px) {
		.guide {
			min-height: 162px;
		}
	}
</style>
