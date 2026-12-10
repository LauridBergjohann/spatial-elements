<script lang="ts">
	import type { SpatialFeatureSectionProps } from './sectionProps.js';
	import SpatialSectionFrame from './SpatialSectionFrame.svelte';
	/** Scroll-directed model view with unrestricted content and optional callout. */
	let props: SpatialFeatureSectionProps = $props();
</script>

<SpatialSectionFrame {...props} />
