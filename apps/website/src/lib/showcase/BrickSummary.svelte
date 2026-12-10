<script lang="ts">
	import {
		SpatialElementSummaryContent,
		type SpatialSummaryContext
	} from '@spatial-elements/sveltekit';
	let context: SpatialSummaryContext = $props();
	const assemblyHref = $derived(
		context.mode === 'detail'
			? '#assembly-instructions'
			: (context.detailHref?.split('#')[0] ??
					`/showcase/playground/${context.spatialElement.id}/`) + '#assembly-instructions'
	);
</script>

<SpatialElementSummaryContent {...context}>
	{#snippet beforeAction()}
		<a href={assemblyHref}>View Assembly Instructions</a>
	{/snippet}
</SpatialElementSummaryContent>
