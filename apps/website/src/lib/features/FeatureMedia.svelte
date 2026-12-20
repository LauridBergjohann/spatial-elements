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
{:else if item.kind === 'states'}
	<div class="states">
		{#each [['rail', 'Media rail'], ['header', 'Scroll header'], ['zoom', 'Minimap']] as [name, label]}
			<figure>
				<img
					src={'/assets/features/' + name + '.webp'}
					loading="lazy"
					alt={label + ' showing the Zyklop Speed ratchet'}
				/>
				<figcaption>{label}</figcaption>
			</figure>
		{/each}
	</div>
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
	[data-comparison='outlines'] {
		max-width: 26rem;
	}
	.states {
		background: var(--ps-section-muted);
		border-radius: var(--ps-radius);
		font-size: 0.9rem;
		gap: 0.8rem;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		padding: 1rem 0.75rem;
		align-items: stretch;
	}
	figure {
		margin: 0;
		display: grid;
		grid-template-rows: 1fr auto;
		justify-items: center;
		align-items: center;
		text-align: center;
		gap: 0.75rem;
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
