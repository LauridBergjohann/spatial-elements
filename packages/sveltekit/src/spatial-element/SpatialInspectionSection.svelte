<script lang="ts">
	import { getContext } from 'svelte';
	import { STAGE_CONTEXT_KEY, type StageContext } from '@spatial-elements/core/stage/panelContext';
	import { SpatialInspectionSession } from '@spatial-elements/core/spatial-element/spatialInspection';
	import {
		SPATIAL_SPLIT_CONTEXT,
		type SpatialSplitContext
	} from '@spatial-elements/core/spatial-element/spatialSplitSection';
	import type { SpatialInspectionSectionProps } from './sectionProps.js';
	import SpatialSectionFrame from './SpatialSectionFrame.svelte';
	let { inspection, children, ...frame }: SpatialInspectionSectionProps = $props();
	const context = getContext<SpatialSplitContext | undefined>(SPATIAL_SPLIT_CONTEXT);
	if (!context) throw new Error('SpatialInspectionSection requires a SpatialElementPage parent.');
	const stage = getContext<StageContext | undefined>(STAGE_CONTEXT_KEY);
	let revision = $state(0);
	const session = $derived.by(() => {
		context.elementKey();
		frame.id;
		return new SpatialInspectionSession(inspection, () => {
			revision++;
			context.refresh();
		}, { reveal: () => stage?.revealSection?.(frame.id, true) });
	});
	const contentState = $derived.by(() => {
		revision;
		return session.state;
	});
	$effect(() => {
		const current = session;
		return () => current.dispose();
	});
</script>

<SpatialSectionFrame {...frame} inspection={session}>
	{@render children(contentState)}
</SpatialSectionFrame>
