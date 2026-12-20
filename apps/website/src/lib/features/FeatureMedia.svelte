<script lang="ts">
	import { Comparison } from '@page-sections/svelte';
	import VideoDemo from './VideoDemo.svelte';
	import { medium, type MediaId } from './media';
	let { id }: { id: MediaId } = $props();
	const item = $derived(medium(id));
</script>

{#if item.kind === 'video'}
	<VideoDemo clip={item} />
{:else if item.kind === 'comparison'}
	<div class="comparison" data-comparison={id}>
		<Comparison comparison={item.data} />
	</div>
{:else if item.kind === 'image'}
	<img {...item.image} loading="lazy" />
{/if}

<style>
	.comparison :global(.ps-comparison) {
		margin-bottom: 0;
	}
	.comparison {
		max-width: 42rem;
	}
	[data-comparison='surfaces'] {
		max-width: 31rem;
	}
	[data-comparison='part-focus'] {
		max-width: none;
	}
	img {
		display: block;
		max-width: 100%;
		height: auto;
		max-height: 25rem;
		object-fit: contain;
		border-radius: var(--ps-radius);
	}
</style>
