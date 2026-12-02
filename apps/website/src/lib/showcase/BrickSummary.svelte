<script lang="ts">
	import {
		SpatialElementSummaryContent,
		type SpatialSummaryContext
	} from '@spatial-elements/sveltekit';
	let context: SpatialSummaryContext = $props();
	const sequence = $derived(context.model?.sequence);
	const id = $derived(`building-step-${context.spatialElement.id}`);
</script>

<SpatialElementSummaryContent {...context}>
	{#snippet beforeAction()}
		{#if context.mode === 'detail' && sequence}
			<div class="building-controls" data-building-controls>
				<div class="step-heading">
					<label for={id}>Building steps</label>
					<output for={id}>{sequence.step} / {sequence.steps}</output>
				</div>
				<input
					{id}
					type="range"
					min="1"
					max={sequence.steps}
					step="1"
					value={sequence.step}
					disabled={!sequence.ready}
					aria-valuetext={`Step ${sequence.step} of ${sequence.steps}`}
					oninput={(event) => sequence?.setStep(event.currentTarget.valueAsNumber)}
				/>
				<div class="step-actions">
					<button
						type="button"
						disabled={!sequence.ready || sequence.step === 1}
						onclick={() => sequence?.setStep(sequence.step - 1)}
						aria-label="Previous building step"
					>
						← Previous
					</button>
					<button
						type="button"
						disabled={!sequence.ready || sequence.step === sequence.steps}
						onclick={() => sequence?.setStep(sequence.step + 1)}
						aria-label="Next building step"
					>
						Next →
					</button>
				</div>
				<button
					class="complete"
					type="button"
					disabled={!sequence.ready || sequence.step === sequence.steps}
					onclick={() => sequence?.setStep(sequence.steps)}
				>
					Show complete model
				</button>
				<p class="hint">
					{sequence.ready
						? 'Slide back to the first bricks, then build it your way.'
						: 'The building controls become available with the interactive 3D view.'}
				</p>
			</div>
		{:else}
			<p class="hint">Open the model to explore its building steps.</p>
		{/if}
	{/snippet}
</SpatialElementSummaryContent>

<style>
	.building-controls {
		display: grid;
		gap: 12px;
		width: 100%;
	}
	.step-heading,
	.step-actions {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
	}
	label {
		font-weight: 650;
	}
	output {
		font-variant-numeric: tabular-nums;
		color: var(--spatial-element-accent);
		font-weight: 650;
	}
	input {
		width: 100%;
		min-height: 32px;
		margin: 0;
		accent-color: var(--spatial-element-accent);
		cursor: pointer;
		touch-action: pan-y;
	}
	button {
		min-height: 40px;
		padding: 8px 12px;
		border: 1px solid var(--ps-panel-border);
		border-radius: 10px;
		color: inherit;
		background: transparent;
		font: inherit;
		cursor: pointer;
	}
	button:hover:enabled {
		background: color-mix(in srgb, var(--spatial-element-accent) 12%, transparent);
	}
	button:disabled,
	input:disabled {
		opacity: 0.45;
		cursor: default;
	}
	button:focus-visible,
	input:focus-visible {
		outline: 2px solid var(--spatial-element-accent);
		outline-offset: 3px;
	}
	.step-actions button {
		flex: 1;
	}
	.complete {
		justify-self: start;
		border: 0;
		padding-inline: 0;
		color: var(--spatial-element-accent);
	}
	.hint {
		margin: 0;
		color: var(--spatial-element-body);
		font-size: 0.875rem;
		line-height: 1.5;
	}
</style>
