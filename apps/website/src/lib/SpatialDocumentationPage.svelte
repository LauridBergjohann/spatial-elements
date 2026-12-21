<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { HeadingSection } from '@page-sections/svelte';
	import WebsitePage from './WebsitePage.svelte';
	import { documentTitle } from './catalog';

	let {
		path,
		headingId = 'page-heading',
		children,
		...props
	}: Omit<ComponentProps<typeof WebsitePage>, 'page'> & {
		path: string;
		headingId?: string;
	} = $props();
	const title = $derived(documentTitle(path));
</script>

<WebsitePage {...props} page={{ title }}>
	<HeadingSection
		section={{ id: headingId, title, headingLevel: 1, background: { color: 'standard' } }}
	/>
	{@render children?.()}
</WebsitePage>
