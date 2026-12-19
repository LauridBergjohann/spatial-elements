<script lang="ts">
	import { page } from '$app/state';
	import { ContentPage } from '@page-sections/svelte';
	import { resolveNavigation } from '@page-sections/core';
	import { getNavigationTree } from '#lib/navigation.ts';
	import type { Snippet } from 'svelte';
	let { children }: { children: Snippet } = $props();
	const navigation = $derived(
		resolveNavigation(getNavigationTree(page.url), { pathname: page.url.pathname })
	);
	const title = $derived(
		page.url.pathname.endsWith('/detail-pages/') ? 'Detail pages' : 'Features'
	);
</script>

<ContentPage
	class="feature-story"
	page={{ title, pageTitle: title + ' · Spatial Elements', breadcrumbs: navigation.breadcrumbs }}
>
	{@render children()}
</ContentPage>

<style>
	:global(.feature-story) {
		--ps-scroll-offset: 10rem;
		background: var(--ps-section-standard);
	}
	:global(.feature-story .ps-section-content:has(.hero)) {
		max-width: none;
		padding-inline: 0;
	}
	:global(.feature-story .hero.film[data-composition]) {
		grid-template-columns: minmax(0, 37fr) minmax(0, 63fr);
		padding: 0;
		gap: 0;
		min-height: 0;
		border-radius: 0;
		background: var(--ps-section-muted);
	}
	:global(.feature-story .hero.film .image) {
		grid-column: 2;
		grid-row: 1;
		align-self: center;
	}
	:global(.feature-story .hero.film .copy) {
		grid-column: 1;
		grid-row: 1;
		padding: clamp(1.5rem, 3cqw, 3rem);
	}
	:global(.feature-story h1) {
		font-size: clamp(2.4rem, 4.2cqw, 4.7rem);
		line-height: 1.04;
		letter-spacing: -0.05em;
		text-wrap: balance;
	}
	:global(.feature-story h2) {
		font-size: clamp(1.9rem, 2.85cqw, 3.2rem);
		line-height: 1.08;
		letter-spacing: -0.04em;
		text-wrap: balance;
	}
	:global(.feature-story .ps-media-text .text) {
		padding-block: clamp(2rem, 4cqw, 4.5rem);
		gap: 1.1rem;
	}
	:global(.feature-story .hint) {
		font-size: 0.94rem;
		line-height: 1.5;
		margin: 0;
		color: var(--ps-body);
	}
	:global(.feature-story .ps-section .ps-loop) {
		border-radius: 0;
	}
	:global(.feature-story .medium) {
		align-self: center;
	}
	:global(.feature-story .ps-media-text) {
		align-items: center;
	}
	:global(.feature-story #adaptive-layout .enhanced .stage) {
		aspect-ratio: 1.65;
	}
	@media (max-width: 839px) {
		:global(.feature-story .hero.film[data-composition]) {
			grid-template-columns: 100%;
		}
		:global(.feature-story .hero.film .image) {
			grid-column: 1;
			grid-row: 2;
		}
		:global(.feature-story .ps-media-text .text) {
			padding-block: 1.25rem 2.5rem;
		}
		:global(.feature-story .ps-media-text) {
			row-gap: 0;
		}
		:global(.feature-story #adaptive-layout .enhanced .stage) {
			aspect-ratio: 1.1;
		}
	}

	:global(.feature-story #principles .ps-feature) {
		display: grid;
		grid-template-columns: 3rem auto;
		grid-template-rows: auto auto;
		text-align: left;
		column-gap: 1rem;
		align-content: center;
	}
	:global(.feature-story .ps-feature .icon-circle) {
		grid-row: span 2;
		width: 3rem;
		border: none;
		background: none;
	}
	:global(.feature-story .ps-feature .icon-circle svg) {
		width: 74%;
		height: 74%;
	}
	:global(.feature-story .ps-feature .title) {
		margin: 0;
		font-size: 1.04rem;
		line-height: 1.2;
		letter-spacing: normal;
	}
	:global(.feature-story .ps-feature .description) {
		font-size: 0.92rem;
		margin: 0.25rem 0 0;
	}
	:global(.feature-story #principles .ps-features) {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		padding-block: 1.2rem;
	}
	:global(.feature-story .ps-comparison .labels),
	:global(.feature-story .ps-comparison figcaption) {
		padding-inline: var(--ps-grid-gap);
		padding-top: 0.6rem;
	}
	:global(.feature-story .ps-comparison figcaption) {
		font-size: 0.9rem;
	}
	:global(.feature-story .ps-comparison.enhanced .stage) {
		border-radius: 0;
	}
	/* The page has a centred column without sidebars. Extend only the outer
 edge, including before hydration, and cap the size on ultrawide screens. */
	:global(.feature-story .ps-media-text .medium) {
		--edge: calc(-1 * var(--ps-grid-gap) - clamp(0px, 50vw - 768px, 6rem));
	}
	:global(.feature-story .ps-media-text[data-right='false'] .medium) {
		margin-left: var(--edge);
	}
	:global(.feature-story .ps-media-text[data-right='true'] .medium) {
		margin-right: var(--edge);
	}
	@media (max-width: 839px) {
		:global(.feature-story .ps-media-text[data-right] .medium) {
			margin-inline: var(--edge);
		}
	}
	@media (min-width: 1537px) {
		:global(.feature-story .ps-section.ps-hero-section) {
			width: calc(100% + 12rem);
			max-width: 100vw;
			margin-inline: calc(-1 * min(6rem, 50vw - 768px));
		}
	}
	@media (max-width: 839px) {
		:global(.feature-story #principles .ps-features) {
			grid-template-columns: 1fr;
			gap: 1.2rem;
		}
	}
</style>
