<script lang="ts">
	import {
		SpatialElementSummaryContent,
		type SpatialSummaryContext
	} from '@spatial-elements/sveltekit';
	import { PrimaryButton, Dialog } from '@page-sections/svelte';
	import ToyBrick from '@lucide/svelte/icons/toy-brick';
	import { goto } from '$app/navigation';
	import { getContext } from 'svelte';
	import { STAGE_CONTEXT_KEY, type StageContext } from '@spatial-elements/core/stage/panelContext';
	let context: SpatialSummaryContext = $props();
	let open = $state(false);
	const stage = getContext<StageContext | undefined>(STAGE_CONTEXT_KEY);
	function visit(id: string) {
		if (context.mode === 'detail' && stage?.navigateToSection?.(id)) return;
		const path =
			context.mode === 'detail'
				? ''
				: (context.detailHref?.split('#')[0] ??
					`/showcase/playground/${context.spatialElement.id}/`);
		void goto(path + '#' + id);
	}
</script>

<SpatialElementSummaryContent {...context}>
	{#snippet beforeAction()}
		<PrimaryButton onclick={() => (open = true)} data-catalog-secondary>
			<ToyBrick size={21} aria-hidden="true" /> Build now
		</PrimaryButton>
		<Dialog
			bind:open
			title={`Build the ${context.spatialElement.title}`}
			message="Check the parts list to see what you need. You can buy missing pieces on BrickLink.com. When you’re ready, follow the building instructions here in 3D or download the PDF."
			actions={[
				{
					label: 'Go to building instructions',
					variant: 'primary',
					onclick: () => visit('assembly-instructions')
				},
				{ label: 'Go to parts list', variant: 'secondary', onclick: () => visit('parts-list') }
			]}
		/>
	{/snippet}
</SpatialElementSummaryContent>
