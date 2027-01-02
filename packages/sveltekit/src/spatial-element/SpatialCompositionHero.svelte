<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { CompositionBox, SpatialCompositionLayer, SpatialHeroSectionOptions } from '@spatial-elements/core';
	import SpatialHeroSection from './SpatialHeroSection.svelte';

	interface Props extends SpatialHeroSectionOptions {
		/** A responsive stack of named HTML, image or custom rendering planes. */
		layers: readonly SpatialCompositionLayer[];
		/** The backdrop may include a SpatialBackdrop with a shared camera and foreground. */
		background?: Snippet;
		/** Register trusted renderers locally. Only their names belong in content. */
		renderers?: Record<string, Snippet<[SpatialCompositionLayer]>>;
		actions?: Snippet;
		brand?: Snippet;
	}
	let { layers, background, renderers, actions, brand, ...hero }: Props = $props();

	function placement(box: CompositionBox, prefix: string) {
		const height = 'var(--spatial-scene-height, 100cqh)';
		const shift = box.horizontalShift;
		const x = shift
			? 'calc(' + box.x + '% + ' + Math.sign(shift[0]) + ' * min(' + Math.abs(shift[0]) + 'cqw,' + Math.abs(shift[1]) + 'cqh))'
			: box.x + '%';
		const y = box.fromBottom ? 'calc(100% - ' + box.y / 100 + ' * ' + height + ')' : box.y + '%';
		const limits = [box.width + 'cqw'];
		if (box.maxWidth) limits.push(box.maxWidth + 'px');
		if (box.heightLimit) limits.push('calc(' + box.heightLimit / 100 + ' * ' + (box.fromBottom ? height : '100cqh') + ')');
		return '--' + prefix + 'x:' + x + ';--' + prefix + 'y:' + y + ';--' + prefix + 'w:min(' + limits.join(',') + ');';
	}
</script>

{#snippet wall()}{@render background?.()}{/snippet}

<SpatialHeroSection {...hero} {actions} {brand} backdrop={hero.elements.length ? undefined : wall}>
	{#snippet planes()}
		{#each layers as layer (layer.id)}
			{@const pose = layer.pose ?? [0, 0, 0, 0]}
			{@const renderer = layer.renderer && renderers && Object.hasOwn(renderers, layer.renderer) ? renderers[layer.renderer] : undefined}
			<div class="plane"
				data-composition-layer={layer.id}
				data-composition-motion={layer.enter || layer.exit ? JSON.stringify({ enter: layer.enter, exit: layer.exit }) : undefined}
				data-spatial-plane={pose.join(' ')}
				data-spatial-eye={layer.eye ? '' : undefined}
				data-portal-motion=""
				data-portal-reveal={layer.enter?.interval.join(' ')}
				style={placement(layer.box,'base') + placement(layer.portrait ?? layer.box,'small') + placement(layer.tablet ?? layer.portrait ?? layer.box,'tall')}
				style:z-index={layer.order}
				style:transform={'translate(-50%, -50%) rotateY(' + pose[1] + 'deg) rotateX(' + pose[2] + 'deg) rotateZ(' + -pose[3] + 'deg)'}>
				{#if renderer}
					{@render renderer(layer)}
				{:else if layer.image}
					<img src={layer.image.src} alt={layer.image.alt} />
				{/if}
			</div>
		{/each}
	{/snippet}
</SpatialHeroSection>

<style>
	:global(.spatial-hero > .scene):has(> .plane) { container-type: size; }
	.plane {
		position: absolute;
		left: var(--basex);
		top: var(--basey);
		width: var(--basew);
	}
	img { display: block; width: 100%; height: auto; }
	@media (orientation: portrait), (max-width: 719px) {
		.plane { left: var(--smallx); top: var(--smally); width: var(--smallw); }
	}
	@media (orientation: portrait) and (min-width: 760px) {
		.plane { left: var(--tallx); top: var(--tally); width: var(--tallw); }
	}
</style>
