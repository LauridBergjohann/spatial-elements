<script lang="ts">
	import { Comparison } from '@page-sections/svelte';
	import Film from '@lucide/svelte/icons/film';
	import VideoDemo from './VideoDemo.svelte';
	import { medium, type MediaId } from './media';
	let { id }: { id: MediaId } = $props();
	const item = $derived(medium(id));
</script>

{#if item.kind === 'video'}
	<VideoDemo clip={item} />
{:else if item.kind === 'comparison'}
	<div class="comparison" data-comparison={id}>
		<p>Interactive · {item.data.mode === 'toggle' ? 'Switch views' : 'Drag to compare'}</p>
		<Comparison comparison={item.data} />
		{#if item.data.mode === 'toggle'}
			<div class="originals">
				Full size
				{#each [item.data.a, item.data.b] as view}<a href={view.image?.src}>{view.label}</a>{/each}
			</div>
		{/if}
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
{:else}
	<div class="planned">
		<Film size={20} aria-hidden="true" /><span>Planned video · {item.motif}</span>
	</div>
{/if}

<style>
	.comparison :global(.ps-comparison) {
		margin-bottom: 0;
	}
	.comparison {
		max-width: 26rem;
	}
	[data-comparison='outlines'] {
		max-width: 23rem;
	}
	[data-comparison='baseline'] {
		max-width: 31rem;
	}
	[data-comparison='layout'] {
		max-width: 36rem;
	}
	[data-comparison='layout'] :global(.ps-comparison) {
		--ratio: 16 / 9 !important;
	}
	.comparison p {
		display: none;
		margin: 0;
		font-size: 0.875rem;
		font-weight: 650;
		color: var(--ps-ink);
	}
	.comparison:has(:global(.enhanced)) p {
		display: block;
	}
	.originals {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem 1rem;
		margin-top: 0.5rem;
		font-size: 0.85rem;
	}
	.planned,
	.states {
		background: var(--ps-section-muted);
		border-radius: var(--ps-radius);
		padding: 1.25rem;
		font-size: 0.9rem;
		display: flex;
		align-items: center;
		gap: 0.8rem;
	}
	.planned :global(svg) {
		flex: none;
	}
	.states {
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
		max-height: 21rem;
		object-fit: contain;
		border-radius: var(--ps-radius);
	}
</style>
