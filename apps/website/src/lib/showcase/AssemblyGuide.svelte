<script lang="ts">
	import { getContext, onMount } from 'svelte';
	import { Download, Play, ArrowLeft } from '@lucide/svelte';
	import { tooltip } from '@page-sections/svelte';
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
	const steps = $derived(inventory.definition.assemblySteps);
	const groups = $derived.by(() => {
		const targets = new Set(steps?.[build.selectedStep - 1]);
		return inventory.rows.flatMap((row) => {
			const count = row.targetIds.filter((id) => targets.has(id)).length;
			return count ? [{ row, count }] : [];
		});
	});
	let pending = $state<number>();
	function goTo(step: number) {
		if (build.active) build.setStep(step);
		else if (stage.navigateToSection?.('assembly-instructions')) pending = step;
	}
	onMount(() => {
		const cancel = (event: Event) => {
			const { cancelled, targetId } = (event as CustomEvent<StageAnchorNavigationDetail>).detail;
			if (cancelled || targetId !== 'assembly-instructions') pending = undefined;
		};
		window.addEventListener(STAGE_ANCHOR_NAVIGATION_END_EVENT, cancel);
		return () => window.removeEventListener(STAGE_ANCHOR_NAVIGATION_END_EVENT, cancel);
	});
	$effect(() => {
		if (pending && build.active && build.ready) {
			build.setStep(pending);
			pending = undefined;
		}
	});
</script>

<div class="guide">
	<h2>Assembly instructions</h2>
	{#if !build.started}
		<p>
			{introduction ??
				`Build the car in ${build.steps} steps. Download the instructions or follow along in 3D.`}
		</p>
		<div class="actions">
			<a href={pdf} download><Download size={17} />Download PDF</a>
			<button type="button" disabled={!build.ready} onclick={() => goTo(1)}>
				<Play size={17} />Start interactive build
			</button>
		</div>
	{:else}
		<h3 aria-live="polite">Step {build.selectedStep}/{build.steps}</h3>
		{#if instructions}<p>{instructions[build.selectedStep - 1]}</p>{/if}
		<ul aria-label="Parts for this step">
			{#each groups as { row, count } (row.id)}
				{@const label = count + ' × ' + row.label + (row.color ? ' · ' + row.color.name : '')}
				<li
					data-build-part={row.id}
					class:highlight={row.id === build.hoveredItemId}
					use:tooltip={label}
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
		color: var(--accent);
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
		color: var(--accent);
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
	button:enabled:hover {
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
		display: grid;
		justify-items: center;
		gap: 2px;
		padding: 4px;
		box-sizing: border-box;
		width: min(80px, calc((100% - 18px) / 4));
		border-radius: 8px;
		background: color-mix(in srgb, var(--accent) 7%, transparent);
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
	.highlight {
		box-shadow: inset 0 0 0 2px var(--accent);
		background: color-mix(in srgb, var(--accent) 18%, transparent);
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
