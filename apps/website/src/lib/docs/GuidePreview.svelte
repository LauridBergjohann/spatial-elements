<script lang="ts">
	import FeatureMedia from '../features/FeatureMedia.svelte';
	import type { MediaId } from '../features/media';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	let { media, href, label }: { media: MediaId; href: string; label: string } = $props();
</script>

<figure class:portrait={media === 'tilt'}>
	<FeatureMedia id={media} />
	<figcaption><a {href}>{label} <ArrowUpRight size={16} aria-hidden="true" /></a></figcaption>
</figure>

<style>
	figure {
		margin: 1rem auto 1.5rem;
		max-width: 48rem;
	}
	.portrait {
		max-width: 20rem;
	}
	figure :global(video) {
		border-radius: var(--ps-radius);
	}
	figcaption {
		margin-top: 0.65rem;
		font-size: 0.95rem;
		line-height: 1.45;
	}
	a {
		display: inline-flex;
		align-items: center;
		gap: 0.3em;
	}
</style>
