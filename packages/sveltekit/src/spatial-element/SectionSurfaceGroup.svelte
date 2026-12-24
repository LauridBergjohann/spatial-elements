<script lang="ts">
	import { SectionSurfaceGroup } from '@page-sections/svelte';
	import type { PageKind } from '@page-sections/core';
	import { getContext, setContext, type Snippet } from 'svelte';
	import { innerWidth } from 'svelte/reactivity/window';
	import { SECTION_PAGE_KIND } from '@spatial-elements/core/spatial-element/spatialElementSectionRegistry';
	import { SECTION_SURFACE_KIND, sectionSurfaceKind } from '@spatial-elements/core/spatial-element/sectionBackground';

	let { children }: { children?: Snippet } = $props();
	const page = getContext<PageKind>(SECTION_PAGE_KIND) ?? 'detail';
	const surface = $derived(sectionSurfaceKind(page, innerWidth.current));
	setContext(SECTION_SURFACE_KIND, () => surface);
</script>

<SectionSurfaceGroup pageKind={surface}>{@render children?.()}</SectionSurfaceGroup>
