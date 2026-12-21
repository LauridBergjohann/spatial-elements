<script lang="ts">
	import type { Snippet } from 'svelte';
	let { label, children }: { label: string; children: Snippet } = $props();
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex (Wide tables need keyboard scrolling.) -->
<div class="table-scroll" tabindex="0" role="region" aria-label={label}>
	{@render children()}
</div>
