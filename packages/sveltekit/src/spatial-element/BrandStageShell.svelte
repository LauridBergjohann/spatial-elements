<script lang="ts">
	import type { HeroResolver, HeroTransitionEvent } from '../stage/heroNavigation.js';
	import type { MenuItem } from '@page-sections/core';
	import type { Snippet } from 'svelte';
	import { getStageVisualScrollPosition, STAGE_SCROLL_PRIORITY, subscribeStageScrollFrame, syncStageScrollToNative } from '@spatial-elements/core/stage/scrollFrame';
	import { preventBrowserPinch } from '@spatial-elements/core/stage/browserPinch';
	import '@page-sections/svelte/styles.css';
	import { retainDeviceOrientationPermission } from '@spatial-elements/core/catalog/listDeviceOrientation';
	import Stage from '../stage/Stage.svelte';
	import PointerHint from './PointerHint.svelte';
	import SpatialNavigationShell from './SpatialNavigationShell.svelte';
	import SpatialSummaryHost from './SpatialSummaryHost.svelte';
	import type { SpatialSummarySnippet } from './spatialSummary.js';
	import type { StageRenderSettings } from '@spatial-elements/core';
	import { getSpatialThemeStyle } from './spatialThemeStyle.js';
	import { provideSpatialTheme } from './brandContext.js';
	import { provideSpatialMessages } from './messagesContext.js';
	import type { SpatialMessagesInput } from '@spatial-elements/core/spatial-element/messages';
	import type { SpatialTheme } from '@spatial-elements/core/spatial-element/types';

	interface Props {
		/** Resolve a local hero lazily on intent or during a cold navigation. */
		resolveHero?: HeroResolver;
		/** Return false for non-spatial destinations that unmount this shell. Kit then owns scrolling. */
		retainsStage?: (url: URL, routeId: string | null) => boolean;
		/** Observe resolution and the lifetime of a shared-object flight. */
		onHeroTransition?: (event: HeroTransitionEvent) => void;
		/** Show frame statistics and explain skipped hero transitions in the console. */
		diagnostics?: boolean;
		/** Enable sensor motion on detail geometry and minimaps. Lists opt in independently. */
		deviceOrientation?: boolean;
		/** Shared appearance and namespace. Use createSpatialTheme for defaults. */
		theme: SpatialTheme;
		/** Resolved by the host. System preference and persistence belong to the shell. */
		colorScheme?: 'light' | 'dark';
		/** Localized interface copy. Missing groups/strings fall back to English; updates are reactive. */
		messages?: SpatialMessagesInput;
		/** Optional GPU resolution budget; defaults to DPR 1 and 2,073,600 pixels. */
		renderSettings?: StageRenderSettings;
		/** Draco decoder directory, including trailing slash. Default: /assets/draco/gltf/; the host must serve the files. */
		dracoDecoderPath?: string;
		/** Layout contents. ContentPage and SpatialElementPage register their own data. */
		children?: Snippet;
		/** Document footer; scrolls over the stationary stage in every layout. */
		footer?: Snippet;
		/** Persistent main-menu content. The shell owns its box and surface. */
		menu?: Snippet;
		/** Complete application navigation; the spatial shell supplies positioning and surfaces. */
		navigation?: Snippet;
		/** Shared responsive navigation; menu remains a custom-content escape hatch. */
		items?: MenuItem[];
		brand?: Snippet;
		tools?: Snippet;
		/** Persistent, synchronous summary content. Receives element data and the presentation mode. */
		summary?: SpatialSummarySnippet;
		/** Optional 80x40 satellite contents, visible from XL and available through Settings on smaller layouts. */
		left?: Snippet;
		right?: Snippet;
	}

	let { theme, colorScheme, messages, renderSettings, resolveHero, retainsStage, onHeroTransition, diagnostics, dracoDecoderPath, children, footer, menu, navigation, items, brand, tools, summary, left, right, deviceOrientation = false }: Props = $props();
	let shell = $state<HTMLDivElement>();
	let footerHost = $state<HTMLDivElement>();
	let footerSpace = $state<HTMLDivElement>();
	$effect(() => {
		const stage = shell?.querySelector<HTMLElement>('.stage');
		if (!stage || !footerHost || !footerSpace || typeof ResizeObserver === 'undefined') return;
		const host = footerHost;
		const space = footerSpace;
		// Native scrolling can reach the compositor before the document's next
		// animation frame. Keep the footer above the canvases, but position it in
		// the same fixed coordinate system as the virtual document.
		let height = stage.getBoundingClientRect().height;
		let footerHeight = host.getBoundingClientRect().height;
		let pathname = location.pathname;
		let previous = NaN;
		const place = (scrollY: number) => {
			const y = height - scrollY;
			if (previous === y) return;
			previous = y;
			host.style.translate = `0 ${y}px`;
		};
		const resize = new ResizeObserver((entries) => {
			// A breakpoint can reflow both the footer and the virtual spacer in
			// separate frames. Preserve an explicit scroll to the very last link.
			const extent = height + footerHeight;
			const atEnd = pathname === location.pathname && stage.classList.contains('stage-virtual-scroll-active') &&
				window.scrollY > 0 && Math.abs(window.scrollY + innerHeight - extent) <= 1;
			pathname = location.pathname;
			for (const entry of entries) {
				const size = entry.borderBoxSize?.[0]?.blockSize ?? entry.target.getBoundingClientRect().height;
				if (entry.target === stage) height = size;
				else footerHeight = size;
			}
			space.style.height = `${footerHeight}px`;
			if (atEnd && height + footerHeight > extent) {
				window.scrollTo({ top: height + footerHeight - innerHeight, behavior: 'instant' });
				syncStageScrollToNative();
			}
			place(getStageVisualScrollPosition().scrollY);
		});
		space.style.height = `${footerHeight}px`;
		place(getStageVisualScrollPosition().scrollY);
		resize.observe(stage, { box: 'border-box' });
		resize.observe(host, { box: 'border-box' });
		host.dataset.scrollReady = '';
		const stop = subscribeStageScrollFrame(frame => place(frame.scrollY), STAGE_SCROLL_PRIORITY.virtualDocument);

		// The browser cannot scroll a fixed descendant into view when tabbing.
		const reveal = (event: FocusEvent) => {
			if (!stage.classList.contains('stage-virtual-scroll-active') || !(event.target instanceof HTMLElement)) return;
			const rect = event.target.getBoundingClientRect();
			const delta = rect.bottom > innerHeight ? rect.bottom - innerHeight + 12 : rect.top < 0 ? rect.top - 12 : 0;
			if (!delta) return;
			window.scrollTo({ top: getStageVisualScrollPosition().scrollY + delta, behavior: 'instant' });
			syncStageScrollToNative();
		};
		host.addEventListener('focusin', reveal);
		return () => {
			stop();
			resize.disconnect();
			host.removeEventListener('focusin', reveal);
			delete host.dataset.scrollReady;
			host.style.removeProperty('translate');
			space.style.removeProperty('height');
		};
	});
	$effect(() => {
		if (deviceOrientation) return retainDeviceOrientationPermission();
	});

	provideSpatialTheme(() => theme);
	provideSpatialMessages(() => messages);

	const brandStyle = $derived(getSpatialThemeStyle(theme));
	function attachPinchPolicy(node: HTMLElement) { return { destroy: preventBrowserPinch(node) }; }
</script>

<div bind:this={shell} use:attachPinchPolicy class="brand-stage-shell" style={brandStyle} style:color-scheme={colorScheme} data-color-scheme={colorScheme}>
	<Stage
		{deviceOrientation}
		brandId={theme.id}
		{renderSettings}
		{resolveHero}
		{retainsStage}
		{onHeroTransition}
		{diagnostics}
		{dracoDecoderPath}
		pageBackground={theme.background}
		sceneBackground={theme.sceneBackground}
		interactionTheme={theme.interactionTheme}
		ariaLabel={`${theme.name} spatialElement stage`}
	>
		{#if navigation || menu || items || brand || left || right}<SpatialNavigationShell {navigation} {menu} {items} {brand} {tools} {left} {right} />{/if}
		<SpatialSummaryHost {summary}>{@render children?.()}</SpatialSummaryHost>
	</Stage>
	{#if footer}
		<div bind:this={footerHost} class="spatial-footer">{@render footer()}</div>
		<div bind:this={footerSpace} class="spatial-footer-space" aria-hidden="true"></div>
	{/if}
	<PointerHint />
</div>

<style>
	:global(:where(.brand-stage-shell) a) { text-decoration: none; text-underline-offset: 0.2em; }
	:global(:where(.brand-stage-shell) a:hover) { text-decoration: underline; }
	:global(.brand-stage-shell .ps-navigation a:hover) { text-decoration: none; }
	.spatial-footer { position: relative; z-index: 31; padding-top: var(--spatial-footer-gap); }
	.spatial-footer-space { display: none; }
	:global(.stage.stage-virtual-scroll-active) + .spatial-footer:global([data-scroll-ready]) {
		position: fixed;
		inset: 0 0 auto;
		will-change: translate;
	}
	:global(.stage.stage-virtual-scroll-active) + .spatial-footer:global([data-scroll-ready]) + .spatial-footer-space {
		display: block;
		overflow-anchor: none;
	}
	:global(.stage:not(.stage-virtual-scroll-active)) + .spatial-footer { translate: none !important; }
	.brand-stage-shell:has(> .spatial-footer) {
		--spatial-footer-gap: 48px;
		/* The virtual height rounds up to whole pixels. Cover the fractional seam. */
		--spatial-footer-overlap: calc(var(--spatial-footer-gap) + 1px);
	}
	/* Page Sections leaves the first 40px above its bar transparent. */
	.brand-stage-shell:has(> .spatial-footer :global(.ps-footer[data-has-identity='true'])) {
		--spatial-footer-overlap: calc(var(--spatial-footer-gap) + 40px + 1px);
	}
	.brand-stage-shell {
		background: var(--spatial-element-background);
		--spatial-element-content-inline-inset: 192px;
		--spatial-element-shell-inline-inset: 192px;
	}

	:global(.stage) {
		color: var(--spatial-element-ink);
		font-family: Inter, ui-sans-serif, system-ui, sans-serif;
	}
</style>
