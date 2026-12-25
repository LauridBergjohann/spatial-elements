<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import { HeadingSection } from '@page-sections/svelte';
	import WebsitePage from './WebsitePage.svelte';
	import { documentTitle } from './catalog';

	let {
		path,
		headingId = 'page-heading',
		heading,
		children,
		...props
	}: Omit<ComponentProps<typeof WebsitePage>, 'page'> & {
		path: string;
		headingId?: string;
		heading?: Snippet<[string, string]>;
	} = $props();
	const title = $derived(documentTitle(path));
</script>

<WebsitePage {...props} page={{ title }}>
	{#if heading}
		{@render heading(headingId, title)}
	{:else}
		<HeadingSection
			section={{ id: headingId, title, headingLevel: 1, background: { color: 'standard' } }}
		/>
	{/if}
	{@render children?.()}
</WebsitePage>
