<script lang="ts">
	import { getContext, type Snippet } from 'svelte';
	import type { SpatialSurfaceBinding, SpatialSurfaceOptions } from '@spatial-elements/core/spatial-element/spatialHero';
	import { surfaceContext, type RegisterSurface } from './surfaceContext.js';

	let { children, ...options }: SpatialSurfaceOptions & { children: Snippet } = $props();
	const register = getContext<RegisterSurface>(surfaceContext);
	let element: HTMLDivElement;
	let binding: SpatialSurfaceBinding | undefined;

	/** The last visible pose, including the display's parent transforms. */
	export function getWorldMatrix() {
		return binding?.worldMatrix;
	}

	$effect(() => {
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
	style:width={options.resolution[0] + 'px'}
	style:height={options.resolution[1] + 'px'}
	style:opacity={options.opacity ?? 1}
	hidden
	inert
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
	div[hidden] {
		display: none;
	}
	div[inert] {
		pointer-events: none;
	}
</style>
