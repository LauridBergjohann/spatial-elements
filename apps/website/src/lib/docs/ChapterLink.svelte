<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import { documents } from '../catalog';
	let { href, label }: { href: string; label: string } = $props();
	const doc = $derived(documents.find((d) => d.href === href));
</script>

<a {href}>
	<strong>{label} <ArrowRight size={16} aria-hidden="true" /></strong>
	{#if doc}<small>{doc.description}</small>{/if}
</a>

<style>
	a {
		display: block;
		border: 1px solid var(--ps-border);
		border-radius: var(--ps-radius);
		padding: 1.1rem;
		text-decoration: none;
		background: var(--ps-section-standard);
		height: 100%;
		box-sizing: border-box;
	}
	a:hover,
	a:focus-visible {
		border-color: var(--ps-accent);
	}
	strong {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	small {
		display: block;
		color: var(--ps-body);
		font-size: 0.95rem;
		line-height: 1.45;
		margin-top: 0.5rem;
	}
</style>
