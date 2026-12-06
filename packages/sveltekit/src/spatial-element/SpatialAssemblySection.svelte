<script lang="ts">
	import { getContext } from 'svelte';
	import SpatialSectionFrame from './SpatialSectionFrame.svelte';
	import { SPATIAL_SPLIT_CONTEXT, type SpatialSplitContext } from '@spatial-elements/core/spatial-element/spatialSplitSection';
	import type { SpatialAssemblySectionProps } from './sectionProps.js';
	let { children, ...frame }: SpatialAssemblySectionProps = $props();
	const context = getContext<SpatialSplitContext | undefined>(SPATIAL_SPLIT_CONTEXT);
	if (!context) throw new Error('SpatialAssemblySection requires a SpatialElementPage parent.');
	const sequence = $derived(context.sequence());
	let selection = $state<{ key: string; step: number }>();
	const selectedStep = $derived(selection?.key === `${sequence?.key}:${frame.id}` ? selection.step : 1);
	const active = $derived(context.assemblyActiveId() === frame.id);
	const ready = $derived(Boolean(sequence?.ready));
	function setStep(step: number) {
		if (!active || !sequence?.ready || !Number.isFinite(step)) return;
		selection = { key: `${sequence.key}:${frame.id}`, step: Math.max(1, Math.min(sequence.steps, Math.round(step))) };
	}
	const contentState = $derived({ selectedStep, steps: sequence?.steps ?? 0, active, ready, setStep });
</script>

<SpatialSectionFrame {...frame} assembly={{ selectedStep }}>
	{#snippet controls()}
		<div class="assembly-controls" data-spatial-assembly-controls aria-label={`${frame.title}: building steps`}>
			<div class="assembly-buttons">
				<button type="button" aria-label="Previous building step" disabled={!active || !ready || selectedStep <= 1} onclick={() => setStep(selectedStep - 1)}>← Previous</button>
				<output for={`${frame.id}-step`} aria-live="polite">Step {selectedStep} of {contentState.steps}</output>
				<button type="button" aria-label="Next building step" disabled={!active || !ready || selectedStep >= contentState.steps} onclick={() => setStep(selectedStep + 1)}>Next →</button>
			</div>
			<label for={`${frame.id}-step`}>Building step</label>
			<input id={`${frame.id}-step`} type="range" min="1" max={Math.max(1, contentState.steps)} step="1" value={selectedStep}
				disabled={!active || !ready} aria-valuetext={`Step ${selectedStep} of ${contentState.steps}`}
				oninput={event => { setStep(event.currentTarget.valueAsNumber); event.currentTarget.value = String(selectedStep); }} />
			{#if !ready}<p>The building controls become available with the interactive 3D view.</p>{/if}
		</div>
	{/snippet}
	{@render children(contentState)}
</SpatialSectionFrame>

<style>
	.assembly-controls { padding: 12px; border-radius: var(--ps-radius, 12px); background: var(--ps-section-standard, #fff); color: var(--ps-body, #222); font: 14px/1.5 var(--ps-font-family, system-ui, sans-serif); box-shadow: 0 2px 12px #0002; pointer-events: auto; }
	.assembly-buttons { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
	output { font-variant-numeric: tabular-nums; white-space: nowrap; }
	label { display: block; font-size: 0.875rem; margin-top: 8px; }
	input { width: 100%; min-height: 32px; accent-color: var(--spatial-element-accent); touch-action: pan-y; }
	button { min-height: 44px; padding: 8px; border: 1px solid var(--ps-panel-border, #ccc); border-radius: 8px; background: transparent; color: inherit; font: inherit; cursor: pointer; }
	button:disabled, input:disabled { opacity: 0.45; cursor: default; }
	button:focus-visible, input:focus-visible { outline: 2px solid var(--spatial-element-accent); outline-offset: 3px; }
	p { font-size: 0.875rem; margin: 4px 0; }
</style>
