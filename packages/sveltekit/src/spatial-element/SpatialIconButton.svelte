<script lang="ts">
	import { tooltip } from '@page-sections/svelte';
	import { resolveSpatialThemeRadii } from '@spatial-elements/core/spatial-element/spatialTheme';
	import type { Snippet } from 'svelte';
	import { mouseHover } from '@spatial-elements/core/stage/mouseHover';
	import Panel from '../stage/Panel.svelte';
	import { useSpatialTheme } from './brandContext.js';

	let { label, children, onclick, pressed, busy, expanded, controls, focusAnchor, wide = false, enabled = true, element = $bindable() }: {
		label: string;
		children: Snippet;
		onclick: (event: MouseEvent) => void;
		pressed?: boolean;
		busy?: boolean;
		expanded?: boolean;
		controls?: string;
		focusAnchor?: HTMLElement;
		wide?: boolean;
		enabled?: boolean;
		element?: HTMLButtonElement;
	} = $props();
	const readTheme = useSpatialTheme();
	const theme = $derived(readTheme());
	const radii = $derived(resolveSpatialThemeRadii(theme));
</script>

<div class="icon-frame" class:wide data-spatial-control={label}>
	<Panel
		class="spatial-icon-panel"
		borderColor="transparent"
		shape={{ radius: radii.control, contentInset: 0 }}
		theme={theme.panelTheme}
		pointerReactive={false}
		focusReactive="top-right"
		{focusAnchor}
		transitionGroup="enter"
	>
		<!-- Keep visibility on the button: Panel's content style also holds renderer positioning. -->
		<button bind:this={element} use:mouseHover type="button" {onclick} aria-label={label} use:tooltip={label}
			disabled={!enabled}
			style:visibility={enabled ? 'visible' : 'hidden'}
			aria-pressed={pressed} aria-busy={busy || undefined} aria-expanded={expanded} aria-controls={controls} aria-haspopup={controls ? 'dialog' : undefined}
			class="spatial-icon-button" class:wide>
			{@render children()}
		</button>
	</Panel>
</div>

<style>
	.icon-frame { width: 40px; height: 40px; flex: 0 0 40px; }
	.icon-frame.wide { width: 104px; flex-basis: 104px; }
	.icon-frame.wide :global(.spatial-icon-panel), .spatial-icon-button.wide { width: 104px; }
	/* The renderer moves panel contents into its projection layer; retain the anchor size. */
	.icon-frame :global(.spatial-icon-panel) { width: 40px; height: 40px; }
	.spatial-icon-button {
		outline: 1px solid var(--ps-border); outline-offset: -1px;
		box-sizing: border-box; display: grid; place-items: center; width: 40px; height: 40px;
		padding: 0; border: 0; border-radius: var(--spatial-element-control-radius); background: transparent;
		font: inherit; font-size: 13px;
		color: var(--spatial-element-ink); cursor: pointer; touch-action: manipulation;
		transition: background-color 180ms ease;
	}
	.spatial-icon-button:global([data-mouse-hover]):hover {
		background: color-mix(in srgb, var(--spatial-element-body) 8%, transparent);
	}
	.spatial-icon-button[aria-pressed="true"] { color: var(--spatial-element-accent); background: var(--ps-selection, var(--ps-section-muted, #eeeeee)); }
	/* Busy remains operable so a pending device search can be cancelled. */
	.spatial-icon-button[aria-busy="true"] { color: var(--spatial-element-accent); background: var(--ps-selection, var(--ps-section-muted, #eeeeee)); }
	.spatial-icon-button[aria-busy="true"] :global(svg) { animation: searching 1.2s ease-in-out infinite; }
	@keyframes searching { 50% { opacity: 0.35; } }
	.spatial-icon-button:focus-visible { outline: 2px solid var(--spatial-element-accent); outline-offset: 3px; }
	@media (prefers-reduced-motion: reduce) {
		.spatial-icon-button { transition: none; }
		.spatial-icon-button[aria-busy="true"] :global(svg) { animation: none; opacity: 0.6; }
	}
</style>
