<script lang="ts">
	import { useSpatialMessages } from './messagesContext.js';
	const readMessages = useSpatialMessages();
	const copyLabels = $derived(readMessages().navigation);
	import { arrowShortcut } from './arrowShortcut.js';
	import { getContext, onMount } from 'svelte';
	import { Tween, prefersReducedMotion } from 'svelte/motion';
	import { cubicInOut } from 'svelte/easing';
	import { mouseHover } from '@spatial-elements/core/stage/mouseHover';
	import { getPanelFocusOpacity, getPanelFocusProgress } from '@spatial-elements/core/stage/panelFocusMath';
	import { STAGE_CONTEXT_KEY, type StageContext } from '@spatial-elements/core/stage/panelContext';
	import Play from '@lucide/svelte/icons/play';
	import OverflowControls from './OverflowControls.svelte';
	import SpatialMediaIndicator from './SpatialMediaIndicator.svelte';
	import { STAGE_PANEL_LAYOUT_EVENT, STAGE_PANEL_VISUAL_EVENT } from '@spatial-elements/core/stage/panelContext';
	import { resolveSpatialThemeRadii } from '@spatial-elements/core/spatial-element/spatialTheme';
	import Panel from '../stage/Panel.svelte';
	import { useSpatialTheme } from './brandContext.js';
	import type { ResolvedSpatialElementData as SpatialElementData } from '@spatial-elements/core/spatial-element/spatialElement';
	import type { SpatialElementMediaItem } from '@spatial-elements/core/spatial-element/types';

	let {
		spatialElement,
		selectedId,
		overview,
		sectionMode = false,
		onselect
	}: {
		spatialElement: SpatialElementData;
		selectedId?: string;
		overview: boolean;
		sectionMode?: boolean;
		onselect?: (media: SpatialElementMediaItem) => void;
	} = $props();
	let rail = $state<HTMLElement>();
	function moveMedia(event: KeyboardEvent) {
		if (!overview || !rail || rail.inert || focused || sectionMode || spatialElement.media.length < 2) return;
		const direction = arrowShortcut(event, true);
		if (!direction) return;
		const target = event.target;
		const next = spatialElement.media.findIndex(item => item.id === selectedId) + direction;
		const item = spatialElement.media[next];
		if (!item) return;
		event.preventDefault();
		onselect?.(item);
		if (target instanceof Node && rail.contains(target))
			rail.querySelectorAll<HTMLButtonElement>('button.thumb')[next]?.focus({ preventScroll: true });
	}
	const stage = getContext<StageContext>(STAGE_CONTEXT_KEY);
	// Keep the measured rail and live minimap registered across mode changes.
	// The panel surface, portaled content and model share this one fade.
	const fade = new Tween(1);
	$effect(() => {
		void fade.set(sectionMode ? 0 : 1, {
			duration: prefersReducedMotion.current ? 0 : 210,
			easing: cubicInOut
		});
	});
	const railOpacity = $derived(fade.current);
	const mapOpacity = $derived(Math.max(railOpacity, getPanelFocusProgress(stage.getZoomUiFocus?.() ?? 0)));
	$effect(() => {
		railOpacity;
		stage.refreshDetailSections?.();
	});
	const focused = $derived(
		(stage.getZoomUiFocus?.() ?? 0) > 0.01 || (stage.isFullscreen?.() ?? false)
	);
	let minimapInRail = $state(true);
	let minimapDocked = $state(false);
	$effect(() => {
		if (!focused || !rail) return;
		// Zoom keeps the live minimap available even after browsing a long rail.
		// Its projected anchor must start inside the rail before it expands.
		rail.scrollTo({ top: 0, left: 0, behavior: 'instant' });
		minimapInRail = true;
		refreshProjection();
	});
	let refreshFrame = 0;
	function refreshProjection() {
		if (!refreshFrame)
			refreshFrame = requestAnimationFrame(() => {
				refreshFrame = 0;
				minimapInRail = !rail || (rail.scrollTop < 1 && rail.scrollLeft < 1);
				window.dispatchEvent(new Event(STAGE_PANEL_LAYOUT_EVENT));
			});
	}
	$effect(() => {
		const id = selectedId;
		if (!rail || !id) return;
		const anchor = Array.from(rail.querySelectorAll<HTMLElement>('[data-media-id]')).find(
			(node) => node.dataset.mediaId === id
		);
		if (!anchor) return;
		const left = anchor.offsetLeft,
			top = anchor.offsetTop;
		if (left < rail.scrollLeft) rail.scrollLeft = left;
		else if (left + anchor.offsetWidth > rail.scrollLeft + rail.clientWidth)
			rail.scrollLeft = left + anchor.offsetWidth - rail.clientWidth;
		if (top < rail.scrollTop) rail.scrollTop = top;
		else if (top + anchor.offsetHeight > rail.scrollTop + rail.clientHeight)
			rail.scrollTop = top + anchor.offsetHeight - rail.clientHeight;
	});
	onMount(() => {
		const element = rail!;
		const root = element.closest('[data-spatial-element-root]');
		const updateDock = () => { minimapDocked = root?.hasAttribute('data-spatial-element-dock-active') ?? false; };
		window.addEventListener(STAGE_PANEL_VISUAL_EVENT, updateDock);
		window.addEventListener(STAGE_PANEL_LAYOUT_EVENT, updateDock);
		updateDock();
		element.addEventListener('scroll', refreshProjection, { passive: true });
		return () => {
			window.removeEventListener(STAGE_PANEL_VISUAL_EVENT, updateDock);
			window.removeEventListener(STAGE_PANEL_LAYOUT_EVENT, updateDock);
			element.removeEventListener('scroll', refreshProjection);
			cancelAnimationFrame(refreshFrame);
		};
	});
	const readTheme = useSpatialTheme();
	const theme = $derived(readTheme());
	const radii = $derived(resolveSpatialThemeRadii(theme));
	const minimap = $derived({
		...spatialElement.minimap,
		...theme.minimapTheme,
		viewportColor: theme.minimapTheme.viewportColor ?? theme.colors.accent
	});
</script>

<svelte:window onkeydown={moveMedia} />
<div class="rail-frame" class:quiet={sectionMode} style:--rail-opacity={railOpacity}>
	<aside
		bind:this={rail}
		class="spatial-element-rail"
		class:focused
		data-spatial-element-media-rail
		inert={sectionMode || getPanelFocusOpacity(stage.getZoomUiFocus?.() ?? 0) < 0.12 || (stage.isFullscreen?.() ?? false)}
		aria-label={copyLabels.media}
	>
		{#each spatialElement.media as media (media.id)}
			{@const active = selectedId ? selectedId === media.id : media.kind === 'minimap'}
			{@const opacity = media.kind === 'minimap' ? mapOpacity : railOpacity}
			<div
				class="spatial-element-media-anchor"
				data-media-id={media.id}
				data-spatial-element-dock-minimap-anchor={media.kind === 'minimap' ? '' : undefined}
			>
				<Panel
					catalogEndpoint={media.kind === 'minimap'
						? {
								brandId: theme.id,
								spatialElementId: spatialElement.id,
								slot: 'detail.dock',
								role: 'geometry'
							}
						: undefined}
					transitionGroup="enter"
					nativeContent={media.kind !== 'minimap'}
					pointerReactive={media.kind === 'minimap'}
					visible={opacity > 0 && (media.kind !== 'minimap' || minimapInRail || focused || minimapDocked)}
					data-stage-presentation-opacity={opacity}
					minimapSelected={active}
					class={`thumbnail-panel ${active ? 'active' : ''}`}
					borderColor={active ? 'transparent' : 'var(--ps-border)'}
					shape={{ ...theme.panelShape, radius: radii.control, contentInset: 0 }}
					theme={theme.panelTheme}
					contentClass="thumbnail-panel-content"
					minimap={media.kind === 'minimap' ? minimap : false}
					data-spatial-element-departing-media-content={media.kind === 'minimap' ? undefined : ''}
				>
					{#if media.kind === 'minimap'}
						<button
							type="button"
							aria-label={media.label}
							aria-pressed={active}
							onclick={() => onselect?.(media)}
							class="thumb thumb-minimap"
							class:active
						>
							{#if spatialElement.fallbackImage}
								<img class="minimap-poster" src={spatialElement.fallbackImage} alt="" />
							{/if}
							<span class="media-indicator"><SpatialMediaIndicator /></span>
						</button>
					{:else if media.kind === 'drawing'}
						<button
							type="button"
							aria-label={media.label}
							aria-pressed={active}
							onclick={() => onselect?.(media)}
							class="thumb thumb-drawing"
							class:active
						>
							<span class="drawing-sheet" aria-hidden="true"></span>
						</button>
					{:else if media.kind === 'image'}
						<button
							use:mouseHover
							data-media-fit={media.fit ?? 'contain'}
							type="button"
							aria-label={media.label}
							aria-pressed={active}
							onclick={() => onselect?.(media)}
							class="thumb thumb-image"
							class:active
						>
							<img
								style:object-fit={media.fit ?? 'contain'}
								src={media.thumbnail ?? media.src}
								alt={media.alt}
								loading="lazy"
								decoding="async"
							/>
						</button>
					{:else}
						<button
							use:mouseHover
							type="button"
							aria-label={media.label}
							aria-pressed={active}
							onclick={() => onselect?.(media)}
							class="thumb thumb-image thumb-video"
							class:active
						>
							{#if media.poster}<img
									src={media.poster}
									alt=""
									loading="lazy"
									decoding="async"
								/>{/if}<span class="play-indicator"><Play size={28} fill="currentColor" /></span>
						</button>
					{/if}
				</Panel>
			</div>
		{/each}
	</aside>
	<OverflowControls target={rail} responsive label="media" hidden={focused || sectionMode} />
</div>

<style>
	.rail-frame.quiet .spatial-element-rail { pointer-events: none; }
	:global(.stage:not(.stage-enhanced)) .rail-frame { opacity: var(--rail-opacity); }
	.rail-frame {
		position: relative;
		flex: none;
		width: calc(100% - var(--spatial-detail-media-left) * 2);
		height: var(--spatial-detail-media-size);
		margin-top: var(--spatial-detail-media-stage-gap);
		margin-left: var(--spatial-detail-media-left);
	}
	.spatial-element-rail {
		position: relative;
		width: 100%;
		height: 100%;
		scrollbar-width: none;
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: var(--spatial-detail-media-size);
		gap: var(--spatial-detail-media-gap);
		justify-content: start;
		justify-items: start;
		overflow-x: auto;
		overflow-y: hidden;
		/* Keep horizontal swipes in the rail, but let vertical gestures scroll
		 * the document, including when this rail has no vertical overflow. */
		overscroll-behavior-x: contain;
		overscroll-behavior-y: auto;
		pointer-events: auto;
	}

	.spatial-element-rail::-webkit-scrollbar {
		display: none;
	}
	@media (width < 840px) {
		/* Let the row travel down with the summary; keep off-rail thumbnails
		 * clipped horizontally while removing the stationary vertical cut-off. */
		.spatial-element-rail.focused { overflow: visible; clip-path: inset(-100vh 0 -100vh 0); }
	}

	.spatial-element-media-anchor {
		width: 100%;
		aspect-ratio: 1;
	}

	:global(.thumbnail-panel) {
		width: 100%;
		height: 100%;
	}

	:global(.thumbnail-panel-content) {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
	}

	.thumb {
		position: relative;
		padding: 0;
		overflow: hidden;
		min-width: 0;
		min-height: 0;
		color: var(--spatial-element-ink);
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		border: 0;
		border-radius: var(--spatial-element-control-radius);
		background: transparent;
		cursor: pointer;
	}

	.thumb.active::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
		box-shadow: inset 0 0 0 3px var(--spatial-element-accent);
		pointer-events: none;
	}
	:global(.stage-enhanced[data-stage-page-ready]) .thumb-minimap.active::after {
		display: none;
	}
	.thumb-minimap.active::after { opacity: var(--stage-panel-surface-opacity, 1); }
	.media-indicator {
		position: absolute;
		/* Inset along the rounded corner's diagonal; retain a 4px safety margin. */
		bottom: calc(4px + var(--spatial-element-control-radius) * 0.293);
		right: calc(4px + var(--spatial-element-control-radius) * 0.293);
		display: grid;
		color: color-mix(in srgb, var(--spatial-element-ink) 45%, transparent);
		opacity: var(--stage-panel-surface-opacity, 1);
		pointer-events: none;
	}
	.play-indicator {
		position: absolute;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%);
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		color: #fff;
		background: #0009;
	}

	.thumb-minimap {
		position: relative;
		overflow: hidden;
	}

	.minimap-poster {
		position: absolute;
		inset: 10%;
		width: 80%;
		height: 80%;
		object-fit: contain;
		opacity: var(--stage-panel-surface-opacity, 1);
		transition: opacity 240ms ease;
	}

	:global(.stage-enhanced[data-stage-page-ready]) .minimap-poster {
		opacity: 0;
	}
	:global(.stage-enhanced[data-catalog-transition]) .minimap-poster {
		opacity: 0;
		transition: none;
	}

	@media (prefers-reduced-motion: reduce) {
		.minimap-poster {
			transition: none;
		}
	}

	.thumb-image img {
		position: absolute;
		left: 0;
		top: 0;
		display: block;
		width: 100%;
		height: 100%;
		min-height: 0;
		min-width: 0;
		object-fit: contain;
		transition: width 220ms ease, height 220ms ease, left 220ms ease, top 220ms ease, transform 220ms ease;
	}
	.thumb-image[data-media-fit='contain'] img {
		left: 8px;
		top: 8px;
		width: calc(100% - 16px);
		height: calc(100% - 16px);
	}
	.play-indicator { transition: transform 220ms ease; }
	@media (prefers-reduced-motion: no-preference) {
		/* Cut-out products expand into their inset, never beyond the frame. */
		.thumb-image:global([data-mouse-hover])[data-media-fit='contain'] img,
		.thumb-image[data-media-fit='contain']:focus-visible img {
			left: 0;
			top: 0;
			width: 100%;
			height: 100%;
		}
		.thumb-image:global([data-mouse-hover])[data-media-fit='cover'] img,
		.thumb-image[data-media-fit='cover']:focus-visible img {
			left: -8px;
			top: -8px;
			width: calc(100% + 16px);
			height: calc(100% + 16px);
		}
		.thumb-video:global([data-mouse-hover]) img,
		.thumb-video:focus-visible img { transform: scale(1.04); }
		.thumb-video:global([data-mouse-hover]) .play-indicator,
		.thumb-video:focus-visible .play-indicator { transform: translate(-50%, -50%) scale(1.15); }
	}
	@media (prefers-reduced-motion: reduce) {
		.thumb-image img, .play-indicator { transition: none; }
	}

	.drawing-sheet {
		position: relative;
		width: 74px;
		height: 74px;
		border: 1px solid rgb(74 137 205 / 0.34);
		background:
			linear-gradient(135deg, transparent 46%, rgb(46 117 191 / 0.26) 46% 54%, transparent 54%),
			repeating-linear-gradient(0deg, transparent 0 12px, rgb(74 137 205 / 0.16) 12px 13px),
			repeating-linear-gradient(90deg, transparent 0 12px, rgb(74 137 205 / 0.16) 12px 13px),
			rgb(255 255 255 / 0.82);
	}

	.drawing-sheet::before {
		position: absolute;
		inset: 15px 17px 20px 15px;
		border: 1px solid rgb(74 137 205 / 0.8);
		border-radius: 2px;
		content: '';
	}

	.drawing-sheet::after {
		position: absolute;
		right: 6px;
		bottom: 7px;
		color: rgb(74 137 205 / 0.8);
		font:
			600 7px/1 system-ui,
			sans-serif;
		content: '100 mm';
	}

	@media (min-width: 840px) {
		.rail-frame {
			position: absolute;
			top: 0;
			left: var(--spatial-detail-media-left);
			width: var(--spatial-detail-media-size);
			height: var(--spatial-detail-fit-height);
			margin: 0;
		}
		.spatial-element-rail {
			grid-auto-flow: row;
			grid-auto-columns: 100%;
			grid-auto-rows: max-content;
			align-content: start;
			overflow-x: hidden;
			overflow-y: auto;
		}
	}
</style>
