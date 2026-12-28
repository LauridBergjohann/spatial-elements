<script lang="ts">
	import { getContext, type Snippet } from 'svelte';
	import type { SpatialSurfaceBinding, SpatialSurfaceOptions } from '@spatial-elements/core/spatial-element/spatialHero';
	import { surfaceContext, type RegisterSurface } from './surfaceContext.js';

	let { children, ...options }: SpatialSurfaceOptions & { children: Snippet } = $props();
	const register = getContext<RegisterSurface | undefined>(surfaceContext);
	const backdrop = $derived(options.projection === 'backdrop');
	const initial = $derived((backdrop || !!options.poster) && options.visible !== false && (options.opacity ?? 1) > 0);
	let element: HTMLDivElement;
	let binding: SpatialSurfaceBinding | undefined;

	/** The last visible pose, including the display's parent transforms. */
	export function getWorldMatrix() {
		return binding?.worldMatrix;
	}

	$effect(() => {
		if (!register) return;
		const current = { element, options: { ...options } };
		binding = current;
		const release = register(current);
		return () => {
			binding = undefined;
			release();
		};
	});
</script>

<div
	bind:this={element}
	data-spatial-surface={options.id}
	data-surface-poster={options.poster ? '' : undefined}
	class:backdrop
	style:width={backdrop ? '100%' : options.resolution[0] + 'px'}
	style:height={backdrop ? undefined : options.resolution[1] + 'px'}
	style:aspect-ratio={backdrop ? options.resolution.join(' / ') : undefined}
	style:opacity={options.opacity ?? 1}
	hidden={!initial}
	inert={!initial || !options.interactive}
>
	{@render children()}
</div>

<style>
	div {
		position: absolute;
		top: 0;
		left: 0;
		transform-origin: 0 0;
		pointer-events: auto;
	}
	.backdrop {
		position: relative;
		container-type: inline-size;
	}
	div[hidden] {
		display: none;
	}
	div[inert] {
		pointer-events: none;
	}
	/* Outline the content so its border radius and hover transform are preserved. */
	@media (prefers-reduced-motion: reduce) {
		div:not([inert]):global([data-surface-scan]) > :global(*) {
			outline: var(--surface-stroke, 3px) solid
				color-mix(in srgb, var(--spatial-surface-ink, #7db7ff) var(--surface-scan), transparent);
			outline-offset: 0;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		/* Mask just the ring. The links keep their own clipping and highlights. */
		div:not([inert]):global([data-surface-scan])::after {
			--stroke: var(--surface-stroke, 3px);
			--ink: var(--spatial-surface-ink, #7db7ff);
			--edge: calc(var(--scan-unit) * var(--scan-edge));
			--core: calc(var(--scan-unit) * var(--scan-core));
			--center: calc((100% + 2 * var(--edge)) * var(--scan-phase) - var(--edge));
			content: '';
			position: absolute;
			pointer-events: none;
			inset: calc(-1 * var(--stroke));
			border-radius: calc(var(--scan-radius, 0px) + var(--stroke));
			padding: var(--stroke);
			opacity: var(--surface-scan);
			background: linear-gradient(170deg,
				transparent calc(var(--center) - var(--edge)),
				color-mix(in srgb, var(--ink) 16%, transparent) calc(var(--center) - .75 * var(--edge) - .25 * var(--core)),
				color-mix(in srgb, var(--ink) 84%, transparent) calc(var(--center) - .25 * var(--edge) - .75 * var(--core)),
				var(--ink) calc(var(--center) - var(--core)) calc(var(--center) + var(--core)),
				color-mix(in srgb, var(--ink) 84%, transparent) calc(var(--center) + .25 * var(--edge) + .75 * var(--core)),
				color-mix(in srgb, var(--ink) 16%, transparent) calc(var(--center) + .75 * var(--edge) + .25 * var(--core)),
				transparent calc(var(--center) + var(--edge)));
			mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
			mask-composite: exclude;
		}
	}
	div:not([inert]):has(:focus-visible) > :global(*) {
		outline: var(--surface-stroke, 3px) solid var(--spatial-surface-ink, #7db7ff);
		outline-offset: 0;
	}
	@media (hover: hover) {
		:global(html:not([data-spatial-portal])) div:not([inert]):hover > :global(*) {
			outline: var(--surface-stroke, 3px) solid var(--spatial-surface-ink, #7db7ff);
			outline-offset: 0;
		}
	}
</style>
