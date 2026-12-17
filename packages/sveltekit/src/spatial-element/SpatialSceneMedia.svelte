<script lang="ts">
	import { getContext } from 'svelte';
	import { STAGE_CONTEXT_KEY, type StageContext } from '@spatial-elements/core/stage/panelContext';
	import {
		spatialHeroFrom,
		type SpatialScene
	} from '@spatial-elements/core/spatial-element/spatialContent';

	let { scene, occurrence }: { scene: SpatialScene; occurrence: string } = $props();
	const stage = getContext<StageContext | undefined>(STAGE_CONTEXT_KEY);
	let host: HTMLDivElement;
	let dark = $state(false);
	$effect(() => {
		if (!scene.darkFallbackImage) return;
		// Follow the local PageShell, including explicit overrides of the OS theme.
		const shell = host.closest('[data-ps-theme], .ps-shell');
		if (!shell) return;
		const sync = () => {
			dark = shell.getAttribute('data-ps-theme') === 'dark';
		};
		sync();
		const observer = new MutationObserver(sync);
		observer.observe(shell, { attributeFilter: ['data-ps-theme'] });
		return () => observer.disconnect();
	});
	$effect(() => {
		if (!stage?.isEnhanced?.() || !stage.registerScenePreview) return;
		const config = spatialHeroFrom(scene);
		const area = host.closest<HTMLElement>('.ps-card, .spatial-element-target')!;
		const copy = area.matches('[data-content-placement="overlay"]')
			? area.querySelector<HTMLElement>('[data-ps-card-part="copy"]')
			: null;
		const canvas = document.createElement('canvas');
		canvas.setAttribute('aria-hidden', 'true');
		host.append(canvas);
		const query = matchMedia('(prefers-reduced-motion: reduce)');
		let width = 0,
			height = 0,
			shift = 0;
		const measure = () => {
			width = host.clientWidth;
			height = host.clientHeight;
			// A fixed composition keeps the live shot aligned to its poster across
			// line wrapping, late font loading and different viewport widths.
			const caption = copy?.offsetHeight ?? 0;
			shift = caption
				? (scene.overlayShift ?? Math.min(0.25, (caption / Math.max(1, height)) * 0.53))
				: 0;
			stage.refreshHero?.();
		};
		measure();
		const resize = new ResizeObserver(measure);
		resize.observe(host);
		if (copy) resize.observe(copy);
		query.addEventListener('change', measure);
		const release = stage.registerScenePreview({
			canvas,
			preview: { occurrence, hitArea: area },
			read: () => config,
			frame: () => ({ width, height, shift, progress: 0, reducedMotion: query.matches }),
			onReady: (ready) => {
				if (canvas.parentElement === host && host.hasAttribute('data-live') !== ready)
					host.toggleAttribute('data-live', ready);
			},
			onHover: () => {}
		});
		return () => {
			resize.disconnect();
			query.removeEventListener('change', measure);
			release();
			if (canvas.parentElement === host) canvas.remove();
			host.removeAttribute('data-live');
		};
	});
</script>

<div class="scene-media" data-scene-preview={scene.id} bind:this={host} aria-hidden="true">
	<img
		src={(dark && scene.darkFallbackImage) || scene.fallbackImage}
		loading="lazy"
		decoding="async"
		draggable="false"
		alt=""
	/>
</div>

<style>
	.scene-media,
	img,
	.scene-media :global(canvas) {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
		border-radius: inherit;
	}
	img {
		object-fit: cover;
		z-index: 1;
	}
	.scene-media:not([data-live]) :global(canvas),
	.scene-media:global([data-receiving]) img {
		visibility: hidden;
	}
	.scene-media:global([data-live]) img {
		opacity: 0;
		visibility: hidden;
	}
	@media (prefers-reduced-motion: no-preference) {
		.scene-media:global([data-live]) img {
			transition:
				opacity 220ms ease-out,
				visibility 0s 220ms;
		}
	}
</style>
