<script lang="ts">
	import { onMount, tick, type Snippet } from 'svelte';
	import { page } from '$app/state';
	import { resolve, asset } from '$app/paths';
	import { BrandStageShell } from '@spatial-elements/sveltekit';
	import {
		resolveSpatialSectionBackgrounds,
		resolveSpatialThemeRadii
	} from '@spatial-elements/core/spatial-element/spatialTheme';
	import ShowcaseSummary from '#lib/showcase/ShowcaseSummary.svelte';
	import { provideShowcaseOrders } from '#lib/showcase/showcaseOrders.svelte.ts';
	const orders = provideShowcaseOrders();
	import { websitePageTheme, websiteTheme } from '#lib/theme.ts';
	import { ButtonGroup, Header, PageShell } from '@page-sections/svelte';
	import Menu from '@lucide/svelte/icons/menu';
	import Settings from '@lucide/svelte/icons/settings';
	import Sun from '@lucide/svelte/icons/sun';
	import Moon from '@lucide/svelte/icons/moon';
	import Github from '#lib/GitHubMark.svelte';
	import BrandMark from '#lib/BrandMark.svelte';
	import SiteSearch from '#lib/SiteSearch.svelte';
	import NavigationIcon from '#lib/NavigationIcon.svelte';
	import { getNavigationTree } from '#lib/navigation.ts';
	import { resolveNavigation } from '@page-sections/core';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import '../app.css';
	import '#lib/showcase/mediaMasks.css';
	let { children }: { children: Snippet } = $props();
	let mode = $state<'light' | 'dark'>('light');
	let ready = $state(false);
	let diagnostics = $state(false);
	// Resolve only routes with a shared pickup. The stage owns warming and history.
	function resolveHero(url: URL) {
		if (url.pathname === '/showcase/consumer/')
			return import('#lib/showcase/segmentHeroes.ts').then((m) => m.segmentScenes.consumer);
		if (url.pathname === '/showcase/playground/')
			return import('#lib/showcase/playgroundHero.ts').then((m) => m.playgroundScene);
	}
	const paired = $derived(
		['/showcase/consumer/', '/showcase/playground/'].includes(page.url.pathname)
	);
	let system = true;
	onMount(() => {
		ready = true;
		diagnostics = new URLSearchParams(location.search).get('diagnostics') === '1';
		const preference = matchMedia('(prefers-color-scheme: dark)');
		const sync = () => {
			if (system) mode = preference.matches ? 'dark' : 'light';
		};
		try {
			const stored = sessionStorage.getItem('spatial-elements-theme');
			system = stored !== 'light' && stored !== 'dark';
			if (stored === 'light' || stored === 'dark') mode = stored;
		} catch {
			/* Storage is optional. */
		}
		sync();
		preference.addEventListener('change', sync);
		void tick().then(() => {
			delete document.documentElement.dataset.initialDark;
		});
		return () => preference.removeEventListener('change', sync);
	});
	function setMode(value: string) {
		if (value !== 'light' && value !== 'dark') return;
		system = false;
		mode = value;
		try {
			sessionStorage.setItem('spatial-elements-theme', value);
		} catch {
			/* The choice still applies in memory. */
		}
	}
	const namespace = $derived(page.url.pathname.startsWith('/docs/') ? 'docs/examples' : 'showcase');
	const exclusive = $derived(/^\/showcase\/exclusive(?:\/|$)/.test(page.url.pathname));
	const industrial = $derived(/^\/showcase\/industrial(?:\/|$)/.test(page.url.pathname));
	const stageTheme = $derived(
		websiteTheme(mode, namespace, exclusive ? 'exclusive' : industrial ? 'industrial' : 'default')
	);
	const sectionBackgrounds = $derived(resolveSpatialSectionBackgrounds(stageTheme));
	const pageTheme = $derived(
		exclusive || industrial
			? {
					...websitePageTheme(mode),
					fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
					background: stageTheme.background,
					standard: sectionBackgrounds.standard,
					muted: sectionBackgrounds.muted,
					ink: stageTheme.colors.ink,
					body: stageTheme.colors.body,
					accent: stageTheme.colors.accent,
					onAccent: stageTheme.colors.onAccent,
					radius: resolveSpatialThemeRadii(stageTheme).panel + 'px',
					footerBackground:
						exclusive || mode === 'dark' ? sectionBackgrounds.standard : stageTheme.colors.accent,
					footerInk:
						exclusive || mode === 'dark' ? stageTheme.colors.ink : stageTheme.colors.onAccent,
					footerBarBackground: sectionBackgrounds.muted,
					footerBarInk: stageTheme.colors.body
				}
			: websitePageTheme(mode)
	);
	// Both Exclusive palettes use dark surfaces.
	const surfaceScheme = $derived(exclusive ? 'dark' : mode);
	const items = $derived(
		resolveNavigation(getNavigationTree(page.url), { pathname: page.url.pathname }).items
	);
</script>

<svelte:head>
	<link rel="canonical" href={'https://spatial-elements.bergjohann.com' + page.url.pathname} />
	<meta property="og:site_name" content="Spatial Elements" />
	<meta property="og:url" content={'https://spatial-elements.bergjohann.com' + page.url.pathname} />
</svelte:head>

{#snippet appearance(iconOnly: boolean)}
	<ButtonGroup
		label="Appearance"
		{iconOnly}
		items={[
			{ id: 'light', label: 'Light', selected: mode === 'light', disabled: !ready },
			{ id: 'dark', label: 'Dark', selected: mode === 'dark', disabled: !ready }
		]}
		onselect={(item) => setMode(item.id)}
	>
		{#snippet icon(item)}{#if item.id === 'light'}<Sun size={18} />{:else}<Moon
					size={18}
				/>{/if}{/snippet}
	</ButtonGroup>
{/snippet}

{#snippet siteNavigation()}
	<div class="website-header">
		<Header scrollBehavior="static" {items} closeKey={page.url.pathname}>
			{#snippet itemIcon(item)}<NavigationIcon name={item.icon} />{/snippet}
			{#snippet brand()}
				<a class="skip-link" href="#main-content">Skip to content</a>
				<a class="site-brand" href={resolve('/')} aria-label="Spatial Elements home">
					<img src={asset('spatial-elements-logo.svg')} width="32" height="32" alt="" />
					<span>Spatial Elements</span>
				</a>
			{/snippet}
			{#snippet menuIcon()}<Menu size={20} aria-hidden="true" />{/snippet}
			{#snippet settingsIcon()}<Settings size={20} aria-hidden="true" />{/snippet}
			{#snippet tools()}
				<div class="header-tools">
					<SiteSearch />
					<a
						class="github-link"
						href="https://github.com/LauridBergjohann/spatial-elements"
						aria-label="Spatial Elements on GitHub"
						title="Source on GitHub"
						target="_blank"
						rel="noopener noreferrer"
					>
						<Github />
					</a>
					<a
						class="github-link"
						href="https://www.npmjs.com/package/@spatial-elements/sveltekit"
						aria-label="Spatial Elements on npm"
						title="Package on npm"
						target="_blank"
						rel="noopener noreferrer"
					>
						<BrandMark kind="npm" />
					</a>
				</div>
			{/snippet}
			{#snippet right()}
				<div class="appearance appearance-expanded">
					<h3>Appearance</h3>
					{@render appearance(false)}
				</div>
				<div class="appearance appearance-compact">{@render appearance(true)}</div>
			{/snippet}
		</Header>
	</div>
{/snippet}
<!-- Keep the source artwork (including fine dimension lines) intact at both rail sizes. -->
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
	<defs>
		<filter
			id="drawing-ink"
			color-interpolation-filters="sRGB"
			x="0%"
			y="0%"
			width="100%"
			height="100%"
		>
			<feColorMatrix values="0 0 0 0 .06  0 0 0 0 .07  0 0 0 0 .08  -1 -1 -1 3 0" />
		</filter>
		<filter
			id="patrol-sky"
			color-interpolation-filters="sRGB"
			x="0%"
			y="0%"
			width="100%"
			height="100%"
		>
			<feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  -3 -3 -3 7 0" />
		</filter>
	</defs>
</svg>
<aside class="capability-notice webgpu-notice" role="status">
	WebGPU is unavailable on your machine. Some interactive features of Spatial Elements are therefore
	not available.
</aside>

<div data-website-theme={exclusive || industrial ? 'showcase' : 'default'}>
	<PageShell mode={surfaceScheme} theme={pageTheme}>
		<BrandStageShell
			theme={stageTheme}
			resolveHero={paired ? resolveHero : undefined}
			{diagnostics}
			colorScheme={surfaceScheme}
			navigation={siteNavigation}
			deviceOrientation
		>
			{#snippet footer()}<SiteFooter />{/snippet}
			{#snippet summary(context)}<ShowcaseSummary
					{...context}
					{orders}
					appearance={surfaceScheme}
				/>{/snippet}
			<div id="main-content" tabindex="-1">{@render children()}</div>
		</BrandStageShell>
	</PageShell>
</div>

<style>
	/* Keep the same glyph metrics across the different showcase typefaces. */
	:global(.brand-stage-shell .breadcrumbs nav) {
		font-family: system-ui, sans-serif;
	}
	.header-tools {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.github-link {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		border-radius: 0.5rem;
		color: var(--ps-ink);
	}
	.github-link:focus-visible {
		outline: 2px solid var(--ps-accent);
		outline-offset: 2px;
	}
	.github-link:hover {
		background: var(--ps-selection, var(--ps-section-muted));
	}
	.github-link :global(svg) {
		width: 24px;
		height: 24px;
	}
	@media (max-width: 599.98px) {
		.github-link {
			display: none;
		}
		.website-header :global(.header) {
			gap: 0.25rem;
		}
		.website-header .site-brand {
			gap: 0.5rem;
			font-size: 0.875rem;
		}
	}
	@media (min-width: 1200px) {
		.website-header :global(.desktop-menu > ul) {
			justify-content: center;
		}
		.website-header :global(.brand) {
			margin-inline-end: 0.75rem;
		}
		.website-header :global(.tools) {
			margin-inline-start: 0.5rem;
		}
	}
	.appearance {
		--ps-radius: var(--spatial-element-control-radius);
	}
	.appearance-expanded {
		display: grid;
		gap: 12px;
	}
	.appearance-expanded h3 {
		margin: 0;
		font-size: 0.875rem;
		font-weight: 500;
	}
	.appearance-compact {
		display: none;
	}
	@media (min-width: 1600px) {
		.appearance-expanded {
			display: none;
		}
		.appearance-compact {
			display: block;
		}
	}
</style>
