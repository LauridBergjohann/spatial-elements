<script lang="ts">
	import { useSpatialMessages } from './messagesContext.js';
	const readMessages = useSpatialMessages();
	import { messageText } from './messagesContext.js';
	const copyLabels = $derived(readMessages().carousel);
	import { tooltip as pageTooltip } from '@page-sections/svelte';
	import { catalogViewLink } from '@spatial-elements/core/catalog/catalogViewLink';
	import { focusCatalogLink, isCatalogActivationFocus } from '@spatial-elements/core/catalog/catalogActivationFocus';
	import { resolveSpatialThemeRadii } from '@spatial-elements/core/spatial-element/spatialTheme';
	import SpatialSummarySlot from './SpatialSummarySlot.svelte';
	import { getContext } from 'svelte';
	import { getSharedPanelBoxShadow } from '@spatial-elements/core/stage/panelShadow';
	import { mouseHover } from '@spatial-elements/core/stage/mouseHover';
	import type { SpatialCollectionItem } from '@spatial-elements/core/spatial-element/spatialContent';
	import SpatialSceneMedia from './SpatialSceneMedia.svelte';
	import { CATALOG_ITEMS, type CatalogItems } from '@spatial-elements/core/catalog/catalogItems';
	import { carouselKey } from '@spatial-elements/core/catalog/carouselSelection';
	import { carouselPose, carouselResident } from '@spatial-elements/core/catalog/catalogPose';
	import type { CarouselLayout, CarouselPresentation, CarouselEmphasis } from '@spatial-elements/core/catalog/catalogPose';
	import { useCatalogNavigation } from '../catalog/catalogNavigation.js';
	import { createCatalogEndpointAction } from '../catalog/catalogEndpointAction.js';
	import {
		CATALOG_ENDPOINTS,
		type CatalogEndpointRegistry,
		type CatalogEndpointRole
	} from '@spatial-elements/core/catalog/CatalogEndpointRegistry';
	import { CATALOG_SECTIONS, type CatalogSections } from '@spatial-elements/core/catalog/CatalogSections';
	import { useSpatialTheme } from './brandContext.js';
	let {
		spatialElement,
		sectionId,
		presentation,
		layout,
		index,
		count,
		phase,
		emphasis,
		focus,
		windowPhase,
		selected,
		interactive,
		onselect,
		canActivate
	}: {
		spatialElement: SpatialCollectionItem;
		sectionId: string;
		presentation?: CarouselPresentation;
		layout: CarouselLayout;
		index: number;
		count: number;
		phase: number;
		emphasis?: CarouselEmphasis;
		focus: number;
		windowPhase: number;
		selected: boolean;
		interactive: boolean;
		onselect: () => void;
		canActivate: () => boolean;
	} = $props();
	const items = getContext<CatalogItems | undefined>(CATALOG_ITEMS);
	const endpoints = getContext<CatalogEndpointRegistry | undefined>(CATALOG_ENDPOINTS);
	const sections = getContext<CatalogSections | undefined>(CATALOG_SECTIONS);
	const readTheme = useSpatialTheme();
	const brand = $derived(readTheme());
	const radii = $derived(resolveSpatialThemeRadii(brand));
	const contentInset = $derived(brand.panelShape.contentInset ?? Math.max(16, Math.round(brand.panelShape.radius * 0.7)));
	const catalogEndpoint = createCatalogEndpointAction();
	function address(role: CatalogEndpointRole) {
		return !spatialElement.scene && interactive &&
			resident &&
			pose.visible &&
			(selected || role === 'geometry' || role === 'container')
			? {
					brandId: brand.id,
					spatialElementId: spatialElement.id,
					occurrence,
					slot: selected ? ('carousel.front' as const) : ('carousel.neighbour' as const),
					role
				}
			: undefined;
	}
	const { href, prepare, pending } = useCatalogNavigation();
	let busy = $state(false);
	$effect(() => {
		const target = pending();
		busy = false;
		if (!selected || !target || new URL(href(spatialElement.href), target).pathname !== target.pathname)
			return;
		const timer = setTimeout(() => (busy = true), 150);
		return () => clearTimeout(timer);
	});
	const occurrence = $derived(JSON.stringify([sectionId, carouselKey(spatialElement)]));
	const tooltip = $derived(spatialElement.title);
	const pose = $derived(carouselPose(index, phase, count, presentation, layout, emphasis, focus));
	const compact = $derived(layout.framing?.compact ?? false);
	const modelFrameSize = $derived(layout.framing ? Math.min(layout.framing.fit.width, layout.framing.fit.height) : Math.min(layout.width, layout.height));
	const resident = $derived(carouselResident(index, windowPhase, count, presentation, layout));
	function activate(event: MouseEvent) {
		if (spatialElement.scene) {
			focusCatalogLink(event.currentTarget as HTMLAnchorElement,event);
			return;
		}
		endpoints?.prefer(brand.id, spatialElement.id, occurrence, 'carousel.front');
		sections?.activate({
			brandId: brand.id,
			spatialElementId: spatialElement.id,
			occurrence,
			slot: 'carousel.front'
		});
		focusCatalogLink(event.currentTarget as HTMLAnchorElement, event);
	}
	$effect(() => {
		if (spatialElement.scene || !interactive || !resident) return;
		return items?.register({
			...spatialElement,
			occurrence,
			pose: { kind: 'carousel', read: () => carouselPose(index, phase, count, presentation, layout, emphasis, focus) }
		});
	});
</script>

<article
	id={`carousel-${sectionId}-${index}`}
	use:catalogEndpoint={address('container')}
	class="carousel-spatial-element"
	class:selected
	class:interactive
	hidden={interactive && !resident}
	data-carousel-spatial-element
	data-catalog-order={index}
	data-carousel-visible={interactive && pose.visible ? '' : undefined}
	data-carousel-item={carouselKey(spatialElement)}
	data-carousel-surface={brand.panelTheme.surface ?? 'glass'}
	data-carousel-theme={JSON.stringify({
		...brand.panelTheme,
		radius: radii.panel,
		tintOpacity: Math.max(0, Math.min(brand.panelTheme.tintOpacity ?? 0.28, 1))
	})}
	data-catalog-occurrence={occurrence}
>
	<div
		use:catalogEndpoint={address('geometry')}
		class="spatial-element-visual"
		data-catalog-geometry
		data-spatial-element-id={spatialElement.id}
		data-catalog-occurrence={occurrence}
		style={interactive
			? `--carousel-poster-x:${pose.x * 100}%;--carousel-poster-y:${pose.y * 100}%;--carousel-poster-width:${pose.size * modelFrameSize}px;--carousel-poster-opacity:${pose.opacity}`
			: undefined}
	>
		<div data-carousel-fit-anchor aria-hidden="true"></div>
		<a
			use:mouseHover
			use:catalogViewLink={{ spatialElementId: spatialElement.scene ? undefined : spatialElement.id, targetPresentation: spatialElement.targetPresentation }}
			draggable="false"
			class="spatial-element-target"
			class:scene-seat={!!spatialElement.scene}
			style:opacity={interactive && spatialElement.scene ? pose.opacity : undefined}
			style:filter={interactive && spatialElement.scene && pose.blur ? 'blur(' + pose.blur + 'px)' : undefined}
			data-scene-source={spatialElement.scene ? occurrence : undefined}
			use:pageTooltip={tooltip}
			hidden={interactive && !pose.visible}
			href={spatialElement.href ? href(spatialElement.href) : undefined}
			role={interactive && !selected ? 'button' : undefined}
			aria-label={messageText(interactive && !selected ? copyLabels.select : copyLabels.more, { title: tooltip })}
			aria-pressed={interactive && !selected ? false : undefined}
			aria-busy={selected && busy || undefined}
			data-catalog-focus-key={`catalog-geometry:${occurrence}`}
			onpointerenter={() => { if (selected && spatialElement.href) prepare(spatialElement); }}
			onfocusin={(event) => {
				// A click can assign focus itself. The router already owns that load.
				if (selected && spatialElement.href && !isCatalogActivationFocus(event) &&
					!event.currentTarget.hasAttribute('data-catalog-restoring-focus')) prepare(spatialElement);
			}}
			onpointerdown={() => { if (selected && spatialElement.href) prepare(spatialElement); }}
			onkeydown={(event) => {
				if (interactive && !selected && event.key === ' ') {
					event.preventDefault();
					event.currentTarget.click();
				}
			}}
			onclick={(event) => {
				if (!canActivate()) { event.preventDefault(); return; }
				if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
				if (interactive && !selected) { event.preventDefault(); onselect(); return; }
				activate(event);
			}}
			style:z-index={interactive ? Math.max(1, Math.round(1200 / (1 + Math.max(0, -pose.depth) / 1000))) : undefined}
		>
			{#if spatialElement.scene && (!interactive || (resident && pose.visible))}
				<SpatialSceneMedia scene={spatialElement.scene} {occurrence} />
			{:else if !spatialElement.fallbackImage}<span>{spatialElement.eyebrow}</span>{/if}
		</a>
		{#if !spatialElement.scene && spatialElement.fallbackImage}<img
					hidden={interactive && !pose.visible}
					class="spatial-element-poster"
					draggable="false"
					src={spatialElement.fallbackImage}
					alt={`${brand.name} ${spatialElement.title}`}
					style:--carousel-depth-blur={interactive && pose.blur ? `blur(${pose.blur}px)` : 'blur(0px)'}
					width="320"
					height="320"
				/>{/if}
	</div>
	<div
		class="summary"
		class:has-eyebrow={Boolean(spatialElement.eyebrow)}
		style:--summary-content-inset={`${contentInset}px`}
		hidden={interactive && pose.panelOpacity < 0.001}
		inert={interactive && !selected}
		aria-hidden={interactive && !selected}
		style:--carousel-panel-opacity={(interactive ? pose.panelOpacity : 1) *
			(brand.panelTheme.opacity ?? 1)}
		style:--carousel-panel-shadow={getSharedPanelBoxShadow(brand.panelTheme.shadowIntensity ?? 0.28, brand.panelTheme.shadowColor)}
		style:--carousel-panel-tint={typeof brand.panelTheme.tint === 'number'
			? '#' + brand.panelTheme.tint.toString(16).padStart(6, '0')
			: typeof brand.panelTheme.tint === 'object'
				? brand.panelTheme.tint.getStyle()
				: (brand.panelTheme.tint ?? '#ffffff')}
		style:--carousel-panel-tint-opacity={Math.max(0, Math.min(brand.panelTheme.tintOpacity ?? 0.28, 1)) *
			100 +
			'%'}
		style:--carousel-panel-backdrop={brand.panelTheme.surface === 'solid' ? 'none' : `blur(${Math.max(0, Math.min(brand.panelTheme.backdropBlur ?? 5, 100))}px)`}
		style:--carousel-focus-blur={interactive && pose.panelOpacity < 1 ? `blur(${(1 - pose.panelOpacity) * 6}px)` : 'none'}
		style:--carousel-panel-radius={radii.panel + 'px'}
		use:catalogEndpoint={address('summary-surface')}
	>
		{#if spatialElement.scene || !spatialElement.href}
			<div class="scene-summary">
				{#if !compact && spatialElement.eyebrow}<small>{spatialElement.eyebrow}</small>{/if}
				<h3>
					{#if spatialElement.href}
						<a href={href(spatialElement.href)} data-scene-source={occurrence}
							data-catalog-focus-key={'scene-summary:' + occurrence}>{spatialElement.title}</a>
					{:else}{spatialElement.title}{/if}
				</h3>
				{#if !compact && spatialElement.description}<p>{spatialElement.description}</p>{/if}
			</div>
		{:else}
		<SpatialSummarySlot instanceKey={`carousel:${brand.id}:${occurrence}`}
   context={{ spatialElement: { id: spatialElement.id, brandId: brand.id, eyebrow: spatialElement.eyebrow, title: spatialElement.title,
    features: spatialElement.summary?.features ?? spatialElement.features.map((label) => ({ label })), action: spatialElement.summary?.action },
    contentInset, heading: 'h3', mode: 'carousel', detailHref: href(spatialElement.href), address,
    carousel: { item: spatialElement, occurrence, compact } }} />
		{/if}
	</div>
</article>

<style>
	.spatial-element-target.scene-seat {
		border-radius: var(--spatial-element-control-radius, 14px);
		aspect-ratio: 1.28;
		overflow: hidden;
	}
	.scene-summary {
		box-sizing: border-box;
		padding: var(--summary-content-inset);
		border-radius: inherit;
		background: color-mix(in srgb, var(--carousel-panel-tint) 88%, transparent);
		box-shadow: var(--carousel-panel-shadow);
		opacity: var(--carousel-panel-opacity);
		overflow: auto;
		max-height: var(--spatial-carousel-fit-height);
	}
	.scene-summary h3 { margin: 0.3em 0; overflow-wrap: anywhere; }
	.scene-summary a { color: inherit; }
	.scene-summary p { margin: 0; }
	@media (width < 840px) {
		.scene-summary { padding: .5rem; text-align:center; max-height: 100%; }
	}
	.carousel-spatial-element {
		display: block;
		position: relative;
		min-width: 0;
		height: calc(var(--spatial-carousel-panel-reserve) + var(--spatial-carousel-fit-height));
		min-height: 0;
		padding: 0;
		box-sizing: border-box;
		scroll-snap-align: start;
		scroll-snap-stop: always;
		scroll-margin-top: 100px;
	}
	.interactive {
		grid-area: 1 / 1;
		pointer-events: none;
	}
	.spatial-element-visual {
		position: absolute;
		inset: 0;
		display: block;
		place-items: center;
		touch-action: manipulation;
	}
	.interactive .spatial-element-visual {
		/* The native rail owns horizontal panning; vertical page scroll and zoom stay native. */
		touch-action: manipulation;
	}
	.interactive[hidden] {
		/* Keep known summary dimensions measurable without painting or registering GPU actors. */
		display: grid;
		visibility: hidden;
	}
	.interactive .summary {
		z-index: 1400;
		transform-origin: 0 0;
	}
	/* Keep only the selected source's compositing layers ready before navigation.
	 * Promoting its rounded/frosted surface at the click can compile a new browser
	 * raster shader during motion even when all WebGPU passes are already warm. */
	.interactive.selected .summary,
	.interactive.selected .summary :global(.spatial-summary-island) {
		will-change: transform;
	}
	.spatial-element-target,
	.spatial-element-poster {
		position: absolute;
		left: var(--carousel-poster-x, calc(var(--spatial-carousel-fit-left) + var(--spatial-carousel-fit-width) / 2));
		top: var(--carousel-poster-y, calc(var(--spatial-carousel-title-reserve) + var(--spatial-carousel-fit-height) / 2));
		width: var(--carousel-poster-width, calc(min(var(--spatial-carousel-fit-width), var(--spatial-carousel-fit-height)) * 0.82));
		max-width: none;
		transform: translate(-50%, -50%);
		aspect-ratio: 1;
	}
	.spatial-element-target {
		display: block;
		color: inherit;
		text-decoration: none;
		border: none;
		background: transparent;
		cursor: pointer;
		pointer-events: auto;
		padding: 0;
		aspect-ratio: 1;
	}
	.spatial-element-target[hidden] {
		display: none;
	}
	.spatial-element-target:focus-visible {
		outline: 2px solid var(--spatial-element-accent);
		outline-offset: 4px;
		border-radius: var(--spatial-element-control-radius);
	}
	/* Enhanced geometry already has a silhouette focus outline in the renderer. */
	.interactive:global([data-catalog-model-ready]) .spatial-element-target:focus-visible {
		outline: none;
	}
	img {
		opacity: var(--carousel-poster-opacity, 1);
		height: auto;
		pointer-events: none;
		object-fit: contain;
		filter: var(--carousel-hover-blur, var(--carousel-depth-blur, blur(0px))) var(--carousel-hover-shadow, drop-shadow(0 0 0 transparent));
		transition: filter 180ms ease, opacity 240ms ease;
	}
	.spatial-element-target:global([data-mouse-hover]) + img,
	.spatial-element-target:focus-visible + img {
		--carousel-hover-blur: blur(0px);
		--carousel-hover-shadow: drop-shadow(0 0 3px var(--spatial-element-accent));
	}
	.interactive:global([data-catalog-model-ready]) img {
		opacity: 0;
		/* The GPU replaces the poster in this frame. Fading it would draw a second
		   product beneath the moving model when a return transition releases it. */
		transition: filter 180ms ease;
	}
	.summary {
		position: absolute;
		left: var(--spatial-carousel-summary-left);
		top: calc(var(--spatial-carousel-fit-height) - var(--spatial-carousel-compact-overlap));
		width: var(--spatial-carousel-summary-width);
		height: var(--spatial-carousel-compact-height);
		min-height: 0;
		margin: 0;

		box-sizing: border-box;

		border-radius: var(--carousel-panel-radius, 14px);
		padding: 0;

		color: color-mix(in srgb, var(--spatial-element-ink) 92%, transparent);
		pointer-events: auto;
	}
	.summary[hidden] {
		display: block;
		visibility: hidden;
	}

	[data-carousel-fit-anchor] { position: absolute; left: var(--spatial-carousel-fit-left); top: var(--spatial-carousel-title-reserve); width: var(--spatial-carousel-fit-width); height: var(--spatial-carousel-fit-height); pointer-events: none; }
	@media (min-width: 840px) {
		.summary { top: calc(var(--spatial-carousel-fit-height) / 2); height: auto; max-height: var(--spatial-carousel-fit-height); padding: 0; transform: translateY(-50%); }
	}
	@media (prefers-reduced-motion: reduce) {
		img { transition: none; }
	}
</style>
