<script lang="ts">
	import { messageText } from './messagesContext.js';
	import { arrowShortcut } from './arrowShortcut.js';
	import { tooltip } from '@page-sections/svelte';
	import { getContext, tick } from 'svelte';
	import { useSpatialMessages } from './messagesContext.js';
	import ArrowBigLeft from '@lucide/svelte/icons/arrow-big-left';
	import ArrowBigRight from '@lucide/svelte/icons/arrow-big-right';
	import Layers from '@lucide/svelte/icons/layers';
	import Layers2 from '@lucide/svelte/icons/layers-2';
	import { resolveSpatialThemeRadii } from '@spatial-elements/core/spatial-element/spatialTheme';
	import { STAGE_CONTEXT_KEY, STAGE_PANEL_LAYOUT_EVENT, type StageContext } from '@spatial-elements/core/stage/panelContext';
	import { mouseHover } from '@spatial-elements/core/stage/mouseHover';
	import { getPanelFocusOpacity } from '@spatial-elements/core/stage/panelFocusMath';
	import { SpatialInspectionSession } from '@spatial-elements/core/spatial-element/spatialInspection';
	import AssemblyControlPanel from './AssemblyControlPanel.svelte';
	import { useSpatialTheme } from './brandContext.js';
	import SpatialSectionFrame from './SpatialSectionFrame.svelte';
	import { SPATIAL_SPLIT_CONTEXT, type SpatialSplitContext } from '@spatial-elements/core/spatial-element/spatialSplitSection';
	import type { SpatialAssemblySectionProps } from './sectionProps.js';
	let { children, parts, ...frame }: SpatialAssemblySectionProps = $props();
	const context = getContext<SpatialSplitContext | undefined>(SPATIAL_SPLIT_CONTEXT);
	if (!context) throw new Error('SpatialAssemblySection requires a SpatialElementPage parent.');
	const sequence = $derived(context.sequence());
	let selection = $state<{ key: string; step: number }>();
	const started = $derived(selection?.key === `${sequence?.key}:${frame.id}`);
	const overview = $derived((sequence?.steps ?? 0) + 1);
	const position = $derived(started ? selection!.step : overview);
	// The overview shares the complete model with the last build step, without its highlights.
	const selectedStep = $derived(Math.min(position, Math.max(1, overview - 1)));
	const stepCount = $derived(sequence?.steps);
	let revision = $state(0);
	const session = $derived.by(() => {
		context.elementKey();
		if (!parts?.assemblySteps) return;
		if (parts.assemblySteps.length !== stepCount) throw new Error('Assembly part groups must match the model sequence.');
		return new SpatialInspectionSession(parts, () => {
			revision++;
			stage.refreshDetailSections?.();
		}, {
			reveal: () => stage.revealSection?.(frame.id, false),
			goToStep: step => setStep(step, false)
		});
	});
	$effect(() => {
		const current = session;
		return () => current?.dispose();
	});
	const active = $derived(context.assemblyActiveId() === frame.id);
	const ready = $derived(Boolean(sequence?.ready));
	const stage = getContext<StageContext>(STAGE_CONTEXT_KEY);
	const readTheme = useSpatialTheme();
	const radius = $derived(resolveSpatialThemeRadii(readTheme()).control);
	const readMessages = useSpatialMessages();
	const copyLabels = $derived(readMessages().assembly);
	const labels = $derived(readMessages().controls);
	let fullMaterialFor = $state<string>();
	const stepFocus = $derived(fullMaterialFor !== sequence?.key);
	const standalone = $derived(stage.sectionFullscreenId?.() === frame.id);
	const presentationOpacity = $derived(standalone ? 1 : stage.isEnhanced?.() ? context.assemblyOpacity?.(frame.id) ?? (active ? 1 : 0) : 1);
	const visible = $derived(presentationOpacity > 0.001 || !stage.isEnhanced?.());
	const zoomOpacity = $derived(standalone ? 1 : getPanelFocusOpacity(stage.getZoomUiFocus?.() ?? 0));
	const progress = $derived((position - 1) / Math.max(1, overview - 1));
	function setStep(step: number, align = true) {
		if (!active || !sequence?.ready || !Number.isFinite(step)) return false;
		if (Math.max(1, Math.min(overview, Math.round(step))) === position) return false;
		session?.resetInteraction();
		selection = Math.round(step) >= overview ? undefined :
			{ key: `${sequence.key}:${frame.id}`, step: Math.max(1, Math.round(step)) };
		if (align) stage.revealSection?.(frame.id, false);
		return true;
	}
	function moveStep(event: KeyboardEvent) {
		if (!active || !ready || zoomOpacity * presentationOpacity < 0.12) return;
		const direction = arrowShortcut(event);
		if (!direction) return;
		// The range places the assembled overview after the last step. Right
		// from there starts the build, left returns to the last step.
		const next = !started && direction === 1 ? 1 : position + direction;
		if (setStep(next)) event.preventDefault();
	}
	const contentState = $derived.by(() => {
		revision;
		return { selectedStep, steps: sequence?.steps ?? 0, started, active, ready, setStep,
			hoveredItemId: session?.state.hoveredItemId,
			hoveredTargetId: session?.state.hoveredTargetId,
			partsReady: session?.available,
			selectedItemId: session?.state.selectedItemId,
			selectItem: (id?: string) => {
				if (!session || !active || !started || !session.available) return;
				if (id && !session.definition.assemblySteps?.[selectedStep - 1]?.some(target => session.index.owners.get(target) === id)) return;
				session.selectItem(id);
			},
			setHoveredItem: (id?: string) => session?.setHoveredItem(id) };
	});
	$effect(() => {
		selectedStep;
		// Measure the thumb after its native range position changes, before focus
		// projection. A late layout pass would overwrite the zoom departure pose.
		let alive = true;
		void tick().then(() => { if (alive) window.dispatchEvent(new Event(STAGE_PANEL_LAYOUT_EVENT)); });
		return () => { alive = false; };
	});
</script>

<svelte:window onkeydown={moveStep} />

<SpatialSectionFrame {...frame} assembly={{ selectedStep, stepFocus: started && stepFocus, overview: !started, parts: session }}>
	{#snippet controls()}
		<div class="assembly-controls" data-spatial-assembly-controls data-presentation-opacity={presentationOpacity} aria-label={messageText(copyLabels.group, { title: frame.title })} inert={zoomOpacity * presentationOpacity < 0.12}
			style:visibility={zoomOpacity * presentationOpacity < 0.001 ? 'hidden' : undefined}
			style:--assembly-control-radius={`${radius}px`} style:--assembly-step-progress={progress}>
			<div class="view-space" class:standalone class:split={context.composition() === 'split'}>
				<!-- Stage measures the panel set at page entry, before a step is selected. -->
				<div class="focus-frame" hidden={!started || !active}>
					<AssemblyControlPanel {radius} visible={visible && started && active} opacity={presentationOpacity}>
						{#if started && active}
							{@const focusLabel = labels.stepFocus ?? 'Focus on new parts'}
							{@const fullLabel = labels.fullMaterial ?? 'Full Material'}
							<button class="focus-mode" use:mouseHover type="button" aria-label={focusLabel} aria-pressed={stepFocus}
								use:tooltip={stepFocus ? fullLabel : focusLabel}
								onclick={() => fullMaterialFor = stepFocus ? sequence?.key : undefined}>
								{#if stepFocus}<Layers size={19} />{:else}<Layers2 size={19} />{/if}
								<span>{focusLabel}</span>
							</button>
						{/if}
					</AssemblyControlPanel>
				</div>
			</div>
			<div class="assembly-navigation">
				<div class="assembly-button">
					<AssemblyControlPanel {radius} {visible} opacity={presentationOpacity}>
						<button use:mouseHover type="button" aria-label={copyLabels.previousLabel} use:tooltip={copyLabels.previousLabel}
							disabled={!active || !ready || position <= 1} onclick={() => setStep(position - 1)}>
							<ArrowBigLeft size={20} strokeWidth={1.5} aria-hidden="true" /><span>{copyLabels.previous}</span>
						</button>
					</AssemblyControlPanel>
				</div>
				<div class="assembly-slider" class:disabled={!active || !ready}>
					<div class="slider-track" aria-hidden="true">
						<AssemblyControlPanel radius={3} {visible} opacity={presentationOpacity}><div class="slider-rail"><div class="slider-progress"></div></div></AssemblyControlPanel>
					</div>
					<div class="slider-thumb" aria-hidden="true"><AssemblyControlPanel radius={14} {visible} opacity={presentationOpacity} /></div>
					<input id={`${frame.id}-step`} type="range" aria-keyshortcuts="ArrowLeft ArrowRight" min="1" max={overview} step="1" value={position}
						disabled={!active || !ready} aria-label={copyLabels.step} aria-valuetext={started ? messageText(copyLabels.stepValue, { step: selectedStep, total: contentState.steps }) : copyLabels.overview}
						oninput={event => {
							// The range is fixed in split view. Keep the resized instructions
							// centred there, but never scroll an in-flow thumb under the pointer.
							setStep(event.currentTarget.valueAsNumber, context.composition() === 'split');
							event.currentTarget.value = String(position);
						}} />
				</div>
				<div class="assembly-button">
					<AssemblyControlPanel {radius} {visible} opacity={presentationOpacity}>
						<button use:mouseHover type="button" aria-label={copyLabels.nextLabel} use:tooltip={copyLabels.nextLabel}
							disabled={!active || !ready || position >= overview} onclick={() => setStep(position + 1)}>
							<span>{copyLabels.next}</span><ArrowBigRight size={20} strokeWidth={1.5} aria-hidden="true" />
						</button>
					</AssemblyControlPanel>
				</div>
			</div>
			{#if !ready}<p>{copyLabels.unavailable}</p>{/if}
		</div>
	{/snippet}
	{@render children(contentState)}
</SpatialSectionFrame>

<style>
	.assembly-controls { height: 100%; display: flex; flex-direction: column; justify-content: space-between; gap: 16px; container: assembly-controls / inline-size; color: var(--spatial-element-ink, var(--ps-body, #222)); font: 14px/1.5 var(--ps-font-family, system-ui, sans-serif); pointer-events: none; }
	.view-space { height: 40px; flex: none; display: flex; justify-content: flex-end; padding-right: 88px; }
	/* In split view the persistent model toolbar owns the view toggle.
	   Align with its top edge, above the controls' 8px vertical inset. */
	.view-space.split:not(.standalone) { padding-right: 0; position: relative; top: -8px; }
	:global(.stage:has([data-spatial-element-tools])) .view-space.split:not(.standalone) { padding-right: 136px; }
	:global(.stage:has([data-spatial-element-tools].with-spacemouse)) .view-space.split:not(.standalone) { padding-right: 184px; }
	.view-space.standalone { position: fixed; top: 24px; right: 24px; }
	.view-space.standalone + .assembly-navigation { margin-top: auto; }
	.focus-frame { height: 40px; width: max-content; }
	button.focus-mode {
		width: auto; height: 40px; min-width: 40px; white-space: nowrap;
		color: var(--spatial-element-ink); font-size: 13px;
		transition: background-color 180ms ease;
	}
	@media (prefers-reduced-motion: reduce) { button.focus-mode { transition: none; } }
	@media (width < 840px) { .view-space.standalone { top: 12px; right: 12px; } }
	@container assembly-controls (max-width: 400px) { .focus-mode span { display: none; } }
	.assembly-navigation { display: grid; grid-template-columns: 104px minmax(0, 1fr) 104px; gap: 12px; align-items: center; }
	.assembly-button { height: 44px; }
	button { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; height: 44px; padding: 0 10px; outline: 1px solid var(--ps-border); outline-offset: -1px; border: 0; border-radius: var(--assembly-control-radius); background: transparent; color: inherit; font: inherit; cursor: pointer; pointer-events: auto; touch-action: manipulation; }
	button:global([data-mouse-hover]):hover:not(:disabled) { background: color-mix(in srgb, var(--spatial-element-body, #222) 8%, transparent); }
	button.focus-mode[aria-pressed='true']:not(:disabled) {
		color: var(--spatial-element-accent);
		background: var(--ps-selection, var(--ps-section-muted, #eeeeee));
	}
	button:disabled { color: color-mix(in srgb, currentColor 40%, transparent); cursor: default; }
	button:focus-visible { outline: 2px solid var(--spatial-element-accent); outline-offset: 3px; }
	button :global(svg) { flex: none; }
	.assembly-slider { position: relative; height: 44px; min-width: 0; }
	.slider-track { position: absolute; top: 19px; left: 14px; right: 14px; height: 6px; }
	.slider-rail { height: 6px; border-radius: 3px; overflow: hidden; background: color-mix(in srgb, var(--spatial-element-body, #222) 18%, transparent); }
	.slider-progress { width: calc(var(--assembly-step-progress) * 100%); height: 100%; background: var(--spatial-element-accent); border-radius: inherit; }
	.slider-thumb { position: absolute; top: 8px; left: calc(var(--assembly-step-progress) * (100% - 28px)); width: 28px; height: 28px; border-radius: 50%; }
	.assembly-slider:has(input:focus-visible) .slider-thumb { outline: 2px solid var(--spatial-element-accent); outline-offset: 3px; }
	input { position: absolute; inset: 0; width: 100%; height: 44px; padding: 0; margin: 0; appearance: none; background: transparent; outline: none; pointer-events: auto; cursor: pointer; touch-action: pan-y; }
	input::-webkit-slider-runnable-track { height: 6px; background: transparent; }
	input::-webkit-slider-thumb { appearance: none; width: 28px; height: 28px; margin-top: -11px; border: 0; background: transparent; }
	input::-moz-range-track { height: 6px; background: transparent; }
	input::-moz-range-thumb { width: 28px; height: 28px; border: 0; background: transparent; }
	input:disabled { cursor: default; }
	.disabled .slider-progress { opacity: 0.4; }
	p { font-size: 0.875rem; margin: 0; }
	@container assembly-controls (max-width: 520px) {
		.assembly-navigation { grid-template-columns: 44px minmax(0, 1fr) 44px; gap: 8px; }
		.assembly-navigation button span { display: none; }
	}
</style>
