<script lang="ts">
	import { useSpatialMessages } from './messagesContext.js';
	import { tooltip } from '@page-sections/svelte';
	import { getContext, onMount } from 'svelte';
	import OverflowControls from './OverflowControls.svelte';
	import { mouseHover } from '@spatial-elements/core/stage/mouseHover';
	import { DETAIL_NAVIGATION_PRESENTATION, type DetailNavigationPresentation } from '@spatial-elements/core/spatial-element/DetailNavigationPresentation';
	import type { SpatialElementSectionNavigationItem } from '@spatial-elements/core/spatial-element/types';

	const readMessages = useSpatialMessages();
	const copyLabels = $derived(readMessages().navigation);
	const overviewLabel = $derived(readMessages().controls.overview ?? 'To overview');
	interface Props {
		element?: HTMLElement;
		activeSectionId?: string;
		sections: SpatialElementSectionNavigationItem[];
		variant: 'panel' | 'docked';
	}

	let { activeSectionId, sections, variant, element = $bindable() }: Props = $props();
	let linksElement = $state<HTMLDivElement>(null!);
	let presentationFrame = 0;
	let selectionFrame = 0;
	let position = 0;
	let rtl = false;
	let viewportWidth = 0;
	let linkMetrics: { id: string; left: number; width: number }[] = [];
	const presentation = getContext<DetailNavigationPresentation | undefined>(DETAIL_NAVIGATION_PRESENTATION);
	const currentSectionId = $derived(activeSectionId ?? sections[0]?.id);

	function updateActivePresentation() {
		if (!linksElement || !linkMetrics.length) return;
		const scrollLeft = linksElement.scrollLeft;
		const index = Math.max(0, Math.min(linkMetrics.length - 1, position));
		const from = Math.floor(index), to = Math.ceil(index), progress = index - from;
		const mix = (a: number, b: number) => a + (b - a) * progress;
		const left = mix(linkMetrics[from].left, linkMetrics[to].left);
		const width = mix(linkMetrics[from].width, linkMetrics[to].width);

		// Keep the dock's changing radii live; only select which group edges are rounded.
		const leftEdge = rtl ? linkMetrics.length - 1 : 0;
		const rightEdge = rtl ? 0 : linkMetrics.length - 1;
		linksElement.style.setProperty(
			'--spatial-element-tab-round-left', String(mix(Number(from === leftEdge), Number(to === leftEdge)))
		);
		linksElement.style.setProperty(
			'--spatial-element-tab-round-right', String(mix(Number(from === rightEdge), Number(to === rightEdge)))
		);
		linksElement.style.setProperty('--spatial-element-tab-active-left', `${left}px`);
		linksElement.style.setProperty('--spatial-element-tab-active-width', `${width}px`);
		linksElement.toggleAttribute('data-spatial-element-tab-indicator-ready', true);

		// offsetLeft and offsetWidth round independently. The transformed
		// marker can extend a pixel past a strip whose links fit exactly.
		if (linksElement.scrollWidth - viewportWidth <= 2) {
			if (scrollLeft) linksElement.scrollLeft = 0;
			return;
		}
		const leftOverflow = left - scrollLeft;
		const rightOverflow = left + width - scrollLeft - viewportWidth;
		if (leftOverflow >= 0 && rightOverflow <= 0) return;
		// The indicator already follows the shared document animation. A second
		// smooth scroll here would make the strip trail that same animation.
		linksElement.scrollLeft = scrollLeft + (leftOverflow < 0 ? leftOverflow - 8 : rightOverflow + 8);
	}

	function measurePresentation() {
		presentationFrame = 0;
		if (!linksElement) return;
		rtl = getComputedStyle(linksElement).direction === 'rtl';
		viewportWidth = linksElement.clientWidth;
		linkMetrics = Array.from(linksElement.querySelectorAll<HTMLElement>('[data-spatial-element-tab-id]'))
			.map(link => ({ id: link.dataset.spatialElementTabId!, left: link.offsetLeft, width: link.offsetWidth }));
		if (!presentation) position = Math.max(0, linkMetrics.findIndex(link => link.id === currentSectionId));
		updateActivePresentation();
	}

	function scheduleActivePresentation() {
		if (!linksElement || presentationFrame) return;
		presentationFrame = requestAnimationFrame(measurePresentation);
	}

	$effect(() => {
		void sections;
		scheduleActivePresentation();
	});
	$effect(() => {
		void currentSectionId;
		if (!presentation) scheduleActivePresentation();
	});

	onMount(() => {
		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
		const unsubscribe = presentation?.subscribe((target, animate) => {
			cancelAnimationFrame(selectionFrame);
			if (!animate || reducedMotion.matches || !linkMetrics.length || position === target) {
				position = target;
				updateActivePresentation();
				return;
			}
			// A second crossing reverses from the visible position. Keep the
			// background, underline, corner radii and overflow on the same clock.
			const from = position;
			const start = performance.now();
			function step(now: number) {
				const t = reducedMotion.matches ? 1 : Math.min(1, Math.max(0, now - start) / 180);
				position = target + (from - target) * (1 - t) ** 3;
				updateActivePresentation();
				selectionFrame = t < 1 ? requestAnimationFrame(step) : 0;
			}
			selectionFrame = requestAnimationFrame(step);
		});
		const resizeObserver =
			'ResizeObserver' in window ? new ResizeObserver(scheduleActivePresentation) : undefined;
		resizeObserver?.observe(linksElement);
		for (const link of linksElement.querySelectorAll('[data-spatial-element-tab-id]')) {
			resizeObserver?.observe(link);
		}
		window.addEventListener('resize', scheduleActivePresentation, { passive: true });
		void document.fonts?.ready.then(scheduleActivePresentation);
		scheduleActivePresentation();

		return () => {
			unsubscribe?.();
			cancelAnimationFrame(selectionFrame);
			resizeObserver?.disconnect();
			window.removeEventListener('resize', scheduleActivePresentation);
			if (presentationFrame) cancelAnimationFrame(presentationFrame);
		};
	});
</script>

<nav
	bind:this={element}
	use:mouseHover
	class="spatial-element-tab-list"
	data-spatial-element-tab-list={variant}
	aria-label={copyLabels.sections}
>
	<div bind:this={linksElement} class="spatial-element-tab-links" data-spatial-element-tab-links>
		<span class="spatial-element-tab-selection" data-spatial-element-tab-selection aria-hidden="true"></span>
		{#each sections as section (section.id)}
			<a
				href={`#${section.id}`}
				data-sveltekit-replacestate
				data-spatial-element-tab-id={section.id}
				data-spatial-element-tab-label={section.title}
				aria-current={currentSectionId === section.id ? 'location' : undefined}
				aria-label={section.id === 'overview' ? overviewLabel : undefined}
				use:tooltip={section.id === 'overview' ? overviewLabel : undefined}
				class:overview={section.id === 'overview'}
			>
				{#if section.id === 'overview'}
					<!-- Author-supplied detail-overview.svg; see layout source manifest. -->
					<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
						stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<path d="M12 10.5 L9 13.5 M12 16.5 L12 10.5 M15 13.5 L12 10.5 M2 6.5 L22 6.5" />
						<rect x="2" y="3" width="20" height="18" rx="2" />
					</svg>
				{:else}<span>{section.title}</span>{/if}
			</a>
		{/each}
	</div>
	<OverflowControls target={linksElement} label="sections" />
</nav>

<style>
	.spatial-element-tab-list {
		--spatial-element-tab-font-size: 16px;
		--spatial-element-tab-highlight-top-radius: var(
			--spatial-element-tabs-dock-top-radius,
			var(--spatial-element-control-radius, 12px)
		);
		--spatial-element-tab-highlight-bottom-radius: var(
			--spatial-element-tabs-dock-bottom-radius,
			var(--spatial-element-control-radius, 12px)
		);

		position: relative;
		display: flex;
		align-items: center;
		box-sizing: border-box;
		width: max-content;
		max-width: 100%;
		height: 100%;
		min-width: 0;
		color: var(--spatial-element-navigation-ink, var(--spatial-element-ink));
		pointer-events: auto;
	}

	.spatial-element-tab-list:global([data-spatial-element-tab-list-hidden]) {
		opacity: 0;
		visibility: hidden;
		pointer-events: none;
	}

	.spatial-element-tab-links {
		display: flex;
		position: relative;
		align-items: center;
		height: 100%;
		min-width: 0;
		overflow-x: auto;
		overflow-y: hidden;
		overscroll-behavior-inline: contain;
		scrollbar-width: none;
	}

	.spatial-element-tab-links::-webkit-scrollbar {
		display: none;
	}

	.spatial-element-tab-selection {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 0;
		z-index: 0;
		width: var(--spatial-element-tab-active-width, 0px);
		border-radius:
			calc(var(--spatial-element-tab-round-left, 0) * var(--spatial-element-tab-highlight-top-radius))
			calc(var(--spatial-element-tab-round-right, 0) * var(--spatial-element-tab-highlight-top-radius))
			calc(var(--spatial-element-tab-round-right, 0) * var(--spatial-element-tab-highlight-bottom-radius))
			calc(var(--spatial-element-tab-round-left, 0) * var(--spatial-element-tab-highlight-bottom-radius));
		background: var(--spatial-element-tab-background);
		transform: translate3d(var(--spatial-element-tab-active-left, 0px), 0, 0);
		pointer-events: none;
		will-change: border-radius;
	}

	.spatial-element-tab-selection::after {
		position: absolute;
		bottom: 3px;
		left: 50%;
		width: 24px;
		height: 3px;
		border-radius: 3px 3px 0 0;
		background: var(--spatial-element-accent);
		transform: translateX(-50%);
		content: '';
		visibility: hidden;
	}

	.spatial-element-tab-links:global([data-spatial-element-tab-indicator-ready]) .spatial-element-tab-selection::after {
		visibility: visible;
	}

	.spatial-element-tab-list a {
		display: grid;
		position: relative;
		z-index: 1;
		flex: 0 0 auto;
		place-items: center;
		box-sizing: border-box;
		height: 100%;
		padding: 0 16px;
		border-radius: 0;
		color: var(--spatial-element-navigation-ink, var(--spatial-element-ink));
		background: transparent;
		font-size: var(--spatial-element-tab-font-size);
		font-weight: 400;
		line-height: 1;
		text-decoration: none;
		white-space: nowrap;
		transition: background-color 180ms ease;
	}

	.spatial-element-tab-list a:first-of-type {
		border-start-start-radius: var(--spatial-element-tab-highlight-top-radius);
		border-end-start-radius: var(--spatial-element-tab-highlight-bottom-radius);
	}

	.spatial-element-tab-list a:last-of-type {
		border-start-end-radius: var(--spatial-element-tab-highlight-top-radius);
		border-end-end-radius: var(--spatial-element-tab-highlight-bottom-radius);
	}

	a::before,
	a > span {
		grid-area: 1 / 1;
	}

	a::before {
		font-weight: 650;
		content: attr(data-spatial-element-tab-label);
		visibility: hidden;
	}
	a.overview { width: 48px; padding: 0 12px; }
	a.overview::before { content: none; }

	.spatial-element-tab-list:global([data-mouse-hover]) a:hover:not([aria-current='location']) {
		background: color-mix(in srgb, var(--spatial-element-body) 8%, transparent);
	}

	.spatial-element-tab-list a[aria-current='location'] {
		font-weight: 650;
	}
	a.overview svg { opacity: 0.55; }
	a.overview[aria-current='location'] svg { opacity: 1; }

	.spatial-element-tab-links:not([data-spatial-element-tab-indicator-ready]) a[aria-current='location'] {
		background: var(--spatial-element-tab-background);
	}

	.spatial-element-tab-links:not([data-spatial-element-tab-indicator-ready]) a[aria-current='location']::after {
		position: absolute;
		bottom: 3px;
		left: 50%;
		width: 24px;
		height: 3px;
		border-radius: 3px 3px 0 0;
		background: var(--spatial-element-accent);
		transform: translateX(-50%);
		content: '';
	}

	a:focus-visible {
		outline: 2px solid var(--spatial-element-accent);
		outline-offset: -2px;
	}

	@media (width < 840px) {
		.spatial-element-tab-list {
			--spatial-element-tab-highlight-top-radius: 0px;
			--spatial-element-tab-highlight-bottom-radius: 0px;
			width: 100%;
		}
		.spatial-element-tab-links { flex: 1; }
	}

	@media (max-width: 620px) {
		.spatial-element-tab-list {
			--spatial-element-tab-font-size: 15px;
		}

		a {
			padding-inline: 12px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		a,
		.spatial-element-tab-links:global([data-spatial-element-tab-indicator-ready]) .spatial-element-tab-selection {
			transition: none;
		}
	}
</style>
