<script lang="ts">
	import { useSpatialMessages } from './messagesContext.js';
	const readMessages = useSpatialMessages();
	const copyLabels = $derived(readMessages().navigation);
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	let {
		target,
		responsive = false,
		label,
		hidden = false
	}: {
		target?: HTMLElement;
		responsive?: boolean;
		label: string;
		hidden?: boolean;
	} = $props();
	let vertical = $state(false);
	let before = $state(false);
	let after = $state(false);
	$effect(() => {
		if (!target) return;
		const element = target;
		const breakpoint = matchMedia('(min-width: 840px)');
		const measure = () => {
			vertical = responsive && breakpoint.matches;
			const position = vertical ? element.scrollTop : element.scrollLeft;
			const size = vertical ? element.clientHeight : element.clientWidth;
			const extent = vertical ? element.scrollHeight : element.scrollWidth;
			before = position > 1;
			after = position + size < extent - 1;
		};
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		for (const child of element.children) observer.observe(child);
		element.addEventListener('scroll', measure, { passive: true });
		breakpoint.addEventListener('change', measure);
		measure();
		return () => {
			observer.disconnect();
			element.removeEventListener('scroll', measure);
			breakpoint.removeEventListener('change', measure);
		};
	});
	function move(direction: number) {
		if (!target) return;
		const amount = direction * (vertical ? target.clientHeight : target.clientWidth) * 0.8;
		target.scrollBy({
			left: vertical ? 0 : amount,
			top: vertical ? amount : 0,
			behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
		});
	}
</script>

<div class="ps-shadow-navigation overflow-controls" class:vertical class:hidden data-overflow-controls={label}>
	{#if before}<button
			class="before"
			type="button"
			aria-label={label === 'sections' ? copyLabels.previousSections : copyLabels.previousMedia}
			onclick={() => move(-1)}
			tabindex={hidden ? -1 : 0}
		>
			{#if vertical}<ChevronUp size={18} />{:else}<ChevronLeft size={18} />{/if}
		</button>{/if}
	{#if after}<button
			class="after"
			type="button"
			aria-label={label === 'sections' ? copyLabels.nextSections : copyLabels.nextMedia}
			onclick={() => move(1)}
			tabindex={hidden ? -1 : 0}
		>
			{#if vertical}<ChevronDown size={18} />{:else}<ChevronRight size={18} />{/if}
		</button>{/if}
</div>

<style>
	.overflow-controls {
		position: absolute;
		inset: 0;
		z-index: 3;
		pointer-events: none;
	}
	.hidden {
		visibility: hidden;
	}
	button {
		position: absolute;
		top: 0;
		display: grid;
		place-items: center;
		width: 28px;
		height: 100%;
		padding: 0;
		border: 1px solid var(--ps-border, transparent);
		--scroll-button-radius: var(--spatial-element-control-radius, 12px);
		background: var(--ps-section-standard, #fff);
		color: var(--spatial-element-navigation-ink, var(--spatial-element-ink));
		box-shadow: var(--ps-navigation-shadow, var(--ps-default-navigation-shadow));
		cursor: pointer;
		pointer-events: auto;
	}
	.before {
		left: 0;
		border-radius: 0 var(--scroll-button-radius) var(--scroll-button-radius) 0;
	}
	.after {
		right: 0;
		border-radius: var(--scroll-button-radius) 0 0 var(--scroll-button-radius);
	}
	.vertical button {
		left: 0;
		right: auto;
		width: 100%;
		height: 28px;
	}
	.vertical .before {
		top: 0;
		border-radius: 0 0 var(--scroll-button-radius) var(--scroll-button-radius);
	}
	.vertical .after {
		top: auto;
		bottom: 0;
		border-radius: var(--scroll-button-radius) var(--scroll-button-radius) 0 0;
	}
	button:focus-visible {
		outline: 2px solid var(--spatial-element-accent);
		outline-offset: 2px;
	}
</style>
