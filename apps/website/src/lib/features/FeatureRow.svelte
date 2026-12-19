<script lang="ts">
	import type { Snippet } from 'svelte';
	import { MediaTextSection, Comparison } from '@page-sections/svelte';
	import { features, type FeatureId } from './catalog';
	import { actions, comparisons, movie } from './media';
	let {
		id,
		eyebrow,
		docs,
		right = false,
		children: extra,
		muted = false
	}: {
		children?: Snippet;
		id: FeatureId;
		eyebrow: string;
		docs: string;
		right?: boolean;
		muted?: boolean;
	} = $props();
	const item = $derived(features[id]);
	const section = $derived({
		id,
		title: item.title,
		headline: item.title,
		eyebrow,
		introduction: item.benefit,
		mediaSide: right ? ('right' as const) : ('left' as const),
		mediaWidth: 60 as const,

		spacing: 'none' as const,
		background: {
			color: muted ? ('muted' as const) : ('standard' as const),
			size: 'full' as const
		},
		actions: actions(id, docs)
	});
</script>

{#if comparisons[item.media]}
	<MediaTextSection {section}>
		{#snippet media()}<Comparison comparison={comparisons[item.media]} />{/snippet}
		{#snippet children()}<p class="hint">{item.hint}</p>{/snippet}
	</MediaTextSection>
{:else}
	<MediaTextSection section={{ ...section, media: { kind: 'video', video: movie(id) } }}>
		<p class="hint">{item.hint}</p>
		{@render extra?.()}
		<a class="enlarge" href={movie(id).src}>Open full recording</a>
	</MediaTextSection>
{/if}

<style>
	.enlarge {
		display: none;
	}
	@media (max-width: 839px) and (scripting: enabled) {
		.enlarge {
			display: inline-block;
			width: fit-content;
			font-size: 0.94rem;
			color: var(--ps-accent);
		}
	}
</style>
