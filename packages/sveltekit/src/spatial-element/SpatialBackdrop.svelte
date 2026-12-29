<script lang="ts">
	import { emitPortal } from '../stage/portalEvents.js';
	import { getContext, onMount, type Snippet } from 'svelte';
	import type { SpatialSurfaceOptions } from '@spatial-elements/core/spatial-element/spatialHero';
	import type { BackdropCamera } from '@spatial-elements/core/spatial-element/backdropOrbit';
	import { backdropPlanes } from './backdropPlanes.js';
	import { type BackdropLayout } from '@spatial-elements/core/spatial-element/backdrop';
	import { backdropProjection, compositions, type BackdropComposition } from './backdropProjection.js';
	import type { SpatialScene } from '@spatial-elements/core/spatial-element/spatialContent';
	import { portalReturnContext, type RegisterReturn } from '../stage/portalJourney.js';
	import { surfaceContext, type RegisterSurface } from './surfaceContext.js';

	import { STAGE_CONTEXT_KEY, type StageContext } from '@spatial-elements/core/stage/panelContext';
	import { heroSensorTarget } from '@spatial-elements/core/stage/HeroHighlight';
	import {
		getListDevicePitch, getListDeviceYaw, retainListDeviceOrientation, subscribeListDeviceYaw
	} from '@spatial-elements/core/catalog/listDeviceOrientation';

	interface Props {
		/** A pending task holds the portal at its poster, up to the normal readiness deadline. */
		prepare?: (host: HTMLElement, signal: AbortSignal) => Promise<void>;
		id: string;
		layout: BackdropLayout;
		surface?: Pick<SpatialSurfaceOptions, 'target' | 'placementId' | 'position'>;
		segments?: number;
		/** A display scene to prepare for navigation back from a direct visit. */
		returnScene?: SpatialScene;
		/** Logical width and height of the visible panel when these differ from the artwork. */
		displayResolution?: readonly [number, number];
		/** Resolve named SVG groups to proportional poses for the current crop and portal progress. */
		compose?: BackdropComposition;
		/** Shared perspective for centred sibling elements marked data-spatial-plane. */
		camera?: (width: number, height: number) => BackdropCamera;
		/** Named SVG layers drawn above sibling windows on the destination. Requires compose. */
		foreground?: Snippet;
		children: Snippet;
	}

	let { id, prepare, layout, surface, returnScene, compose, camera, displayResolution, segments = 1, foreground, children }: Props = $props();
	const stage = getContext<StageContext | undefined>(STAGE_CONTEXT_KEY);
	const register = getContext<RegisterSurface>(surfaceContext);
	const registerReturn = getContext<RegisterReturn | undefined>(portalReturnContext);
	$effect(() => {
		if (!surface && returnScene) return registerReturn?.(returnScene);
	});
	const uid = $props.id();
	const symbol = 'art-' + uid;
	const count = $derived(Math.min(48, Math.max(1, Math.floor(segments))));
	const [width, height] = $derived((surface && displayResolution) || layout.resolution);
	const span = $derived(width / count);
	// Match backdropPose on the server-rendered page, before the first
	// ResizeObserver delivery. Older engines use the measured transform.
	const initial = $derived(
		`translate(var(--initial-anchor-x, ${layout.anchor[0]*100}cqw), var(--initial-anchor-y, ${layout.anchor[1]*100}cqh)) ` +
		`scale(calc(max(100cqw / ${width}px, 100cqh / ${height}px) * ${layout.scale ?? 1})) ` +
		`translate(${-layout.focus[0]}px, ${-layout.focus[1]}px)`
	);
	let host: HTMLDivElement, frame: HTMLDivElement;
	let pending = $state(false);
	$effect(() => {
		const task = prepare;
		pending = !!task;
		if (!task) return;
		const controller = new AbortController();
		const { signal } = controller;
		const settle = () => { if (!signal.aborted) pending = false; };
		// Read reactive theme inputs synchronously. A failed decode keeps the poster.
		try { void task(host, signal).then(settle, settle); }
		catch { settle(); }
		return () => controller.abort();
	});

	$effect(() => {
		if (!surface) return;
		const releases = Array.from(host.querySelectorAll<HTMLElement>('[data-backdrop-strip]'), (element, i) =>
			register({ element, options: {
				...surface, id: id + ':' + i, resolution: [span, height],
				region: [i / count, 0, 1 / count, 1]
			} }));
		return () => releases.forEach(release => release());
	});

	$effect(() => {
		const project = backdropProjection(host, compose);
		if (compose) compositions.set(host, compose);
		const resize = () => {
			const { width: x, height: y } = host.getBoundingClientRect();
			if (x && y) project({ x, y }, surface ? 0 : 1);
		};
		resize();
		const observer = new ResizeObserver(resize);
		if (!surface) observer.observe(host);
		return () => {
			compositions.delete(host);
			observer.disconnect();
		};
	});

	onMount(() => {
		if (surface) return;
		// The artwork and its sibling windows share a single pointer sample.
		const scene = host.closest<HTMLElement>('.scene') ?? host;
		const hero = scene.closest<HTMLElement>('[data-spatial-hero]') ?? scene;
		const media = matchMedia('(prefers-reduced-motion: reduce)');
		let frame = 0, last = 0, x = 0, y = 0, goalX = 0, goalY = 0;
		let project: ReturnType<typeof backdropPlanes> | undefined;
		const resize = () => {
			if (!camera || !scene.clientWidth || !scene.clientHeight) return;
			const lens = camera(scene.clientWidth, scene.clientHeight);
			host.dataset.backdropCamera = JSON.stringify(lens);
			project = backdropPlanes(scene, lens);
			project(x, y);
		};
		const observer = camera && new ResizeObserver(resize);
		if (observer) {
			resize();
			observer.observe(scene);
			for (const node of scene.querySelectorAll('[data-spatial-plane]')) observer.observe(node);
		}
		const clamp = (v: number) => Math.max(-1, Math.min(1, v));
		const draw = (now: number) => {
			frame = 0;
			if (document.documentElement.hasAttribute('data-spatial-portal')) return;
			// A single damped camera avoids relative drift between independently
			// transitioning windows. Store its actual pose for a reverse flight.
			const weight = media.matches ? 1 : 1 - Math.exp(-Math.min(50, Math.max(1, now - last)) / 74);
			last = now;
			x += (goalX - x) * weight;
			y += (goalY - y) * weight;
			if (Math.abs(goalX - x) + Math.abs(goalY - y) < 0.001) {
				x = goalX;
				y = goalY;
			} else frame = requestAnimationFrame(draw);
			scene.style.setProperty('--backdrop-x', String(x));
			scene.style.setProperty('--backdrop-y', String(y));
			project?.(x, y);
			emitPortal(scene, 'spatialbackdropmove', { x, y });
		};
		const aim = (u: number, v: number) => {
			if (document.documentElement.hasAttribute('data-spatial-portal')) return;
			goalX = media.matches ? 0 : clamp(u);
			goalY = media.matches ? 0 : clamp(v);
			if (!frame && (goalX !== x || goalY !== y)) {
				last = performance.now() - 12;
				frame = requestAnimationFrame(draw);
			}
		};
		const move = (event: PointerEvent) => {
			if (event.pointerType !== 'mouse') return;
			const rect = hero.getBoundingClientRect();
			if (rect.width && rect.height) aim(
				(event.clientX - rect.left) / rect.width * 2 - 1,
				(event.clientY - rect.top) / rect.height * 2 - 1
			);
		};
		const reset = () => aim(0, 0);
		const leave = (event: PointerEvent) => {
			// A link or menu overlay can take the pointer while it is still
			// over the scene. Hold the pose as the 3D hero does on canvas exit.
			const rect = hero.getBoundingClientRect();
			if (event.relatedTarget && event.clientX >= rect.left && event.clientX < rect.right &&
				event.clientY >= rect.top && event.clientY < rect.bottom) {
				goalX = x;
				goalY = y;
			} else reset();
		};
		const release = stage?.deviceOrientation ? retainListDeviceOrientation(host, () => {}) : undefined;
		const unsubscribe = release && subscribeListDeviceYaw(() =>
			aim(...heroSensorTarget(getListDeviceYaw(), getListDevicePitch())));
		hero.addEventListener('pointermove', move, { passive: true });
		hero.addEventListener('pointerleave', leave);
		hero.addEventListener('pointercancel', reset);
		media.addEventListener('change', reset);
		return () => {
			observer?.disconnect();
			unsubscribe?.();
			release?.();
			cancelAnimationFrame(frame);
			scene.style.removeProperty('--backdrop-x');
			scene.style.removeProperty('--backdrop-y');
			hero.removeEventListener('pointermove', move);
			hero.removeEventListener('pointerleave', leave);
			hero.removeEventListener('pointercancel', reset);
			media.removeEventListener('change', reset);
		};
	});
</script>

<div bind:this={host} data-spatial-backdrop={id} data-layout={JSON.stringify(layout)} data-portal-ready={prepare ? String(!pending) : undefined}
	data-portal-home={surface ? undefined : returnScene?.href}
	data-layered={foreground && compose && !surface ? '' : undefined}
	data-display={surface ? '' : undefined} aria-hidden="true">
	<div bind:this={frame} data-backdrop-frame style:width={width + 'px'} style:height={height + 'px'}
		style:--initial-crop={surface || compose ? undefined : initial}
		style:visibility={surface ? 'hidden' : undefined}>
		<svg {width} {height} overflow="visible" aria-hidden="true">
			<g id={symbol}>{@render children()}</g>
		</svg>
	</div>
	{#if foreground && compose && !surface}
		<svg data-backdrop-foreground {width} {height} overflow="visible" aria-hidden="true">
			{@render foreground()}
		</svg>
	{/if}
	{#if surface}
		{#each Array(count) as _, i (i)}
			<div data-backdrop-strip={i} style:width={span + 'px'} style:height={height + 'px'} hidden inert>
				<!-- The overlap is inside the bezel and covers anti-aliasing along shared edges. -->
				<svg width={span + 1.5} height={height} viewBox={i * span + ' 0 ' + (span + 1.5) + ' ' + height}
					overflow="hidden" aria-hidden="true">
					<use href={'#' + symbol} visibility="visible" />
				</svg>
			</div>
		{/each}
	{/if}
</div>

<style>
	div {
		position: absolute;
		inset: 0;
		transform-origin: 0 0;
		pointer-events: none;
	}
	[data-spatial-backdrop] { overflow: clip; }
	/* Match the hit area of a hero canvas. The projected display stays passive. */
	[data-spatial-backdrop]:not([data-display]) { pointer-events: auto; }
	[data-backdrop-strip] {
		/* Preserve the subpixel overlap between adjacent chords. */
		contain: layout;
		will-change: transform;
	}
	[data-spatial-backdrop]:not([data-display], [data-layered]) { container-type: size; }
	/* Leave the host in the scene stacking context so panels can sit between the two SVGs. */
	[data-backdrop-foreground] {
		position: absolute;
		inset: 0;
		z-index: var(--spatial-foreground-z, 10);
		pointer-events: none;
	}
	[data-spatial-backdrop]:not([data-display]) [data-backdrop-frame] { transform: var(--initial-crop); }
	svg { display: block; }
	[data-backdrop-frame] { will-change: transform; }
</style>
