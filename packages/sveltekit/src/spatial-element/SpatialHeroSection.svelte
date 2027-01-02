<script lang="ts">
	import { useSpatialMessages } from './messagesContext.js';
	const readMessages = useSpatialMessages();
	const copyLabels = $derived(readMessages().hero);
	import ScanSearch from '@lucide/svelte/icons/scan-search';
	import { HeroHighlight } from '@spatial-elements/core/stage/HeroHighlight';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { tooltip } from '@page-sections/svelte';
	import { getContext, setContext, onMount, tick, untrack, type Snippet } from 'svelte';
	import { surfaceContext, type RegisterSurface } from './surfaceContext.js';
	import { STAGE_CONTEXT_KEY, type StageContext } from '@spatial-elements/core/stage/panelContext';
	import {
		subscribeStageScrollFrame,
		STAGE_SCROLL_PRIORITY
	} from '@spatial-elements/core/stage/scrollFrame';
	import {
		linkedHero,
		resolveHeroLink,
		heroScanEnabled,
		spatialHeroCompactHeight,
		spatialHeroHeightCSS,
		fitHeroLayout,
		heroLayoutMode,
		sampleSpatialHero,
		type SpatialHeroRegistration,
		type SpatialHeroSectionOptions
	} from '@spatial-elements/core/spatial-element/spatialHero';
	import { getSharedPanelBoxShadow } from '@spatial-elements/core/stage/panelShadow';
	import { useSpatialTheme } from './brandContext.js';
	import { useCatalogNavigation } from '../catalog/catalogNavigation.js';

	const readTheme = useSpatialTheme();
	const scanPanel = $derived(readTheme().panelTheme);
	const scanTint = $derived.by(() => {
		const tint = scanPanel.tint;
		if (typeof tint === 'number') return '#' + tint.toString(16).padStart(6, '0');
		return typeof tint === 'string' ? tint : tint?.getStyle();
	});
	const shadow = $derived(
		getSharedPanelBoxShadow(
			readTheme().dockedPanelTheme.shadowIntensity,
			readTheme().dockedPanelTheme.shadowColor
		)
	);

	interface Props extends SpatialHeroSectionOptions {
		backdrop?: Snippet;
		/** Named foreground layers, also available above the live 3D canvas. */
		planes?: Snippet;
		surfaces?: Snippet;
		actions?: Snippet;
		brand?: Snippet;
	}
	let {
		sceneId,
		preloadScenes,
		section,
		title,
		eyebrow,
		description,
		contentAlignment,
		contentVerticalAlignment,
		height,
		layout: recipe,
		showBreadcrumbs = false,
		highlight = false,
		environment,
		elements,
		camera,
		portraitCamera,
		compactCamera,
		fallbackImage,
		portraitFallbackImage,
		darkFallbackImage,
		darkPortraitFallbackImage,
		overlayTone = 'dark',
		titleVisibility = 'always',
		overlay = 'gradient',
		scrollHeader = true,
		scrollIndicatorLabel = copyLabels.scroll,
		backdrop,
		planes,
		surfaces,
		actions,
		brand
	}: Props = $props();
	const stage = getContext<StageContext | undefined>(STAGE_CONTEXT_KEY);
	const displays: NonNullable<SpatialHeroRegistration['surfaces']> = { entries: new Map(), revision: 0 };
	let interactive = $state(0);
	function refreshSurfaces() {
		displays.revision++;
		interactive = Array.from(displays.entries.values()).filter(({ options }) =>
			options.interactive && options.visible !== false && options.opacity !== 0
		).length;
		if (!backdrop) stage?.refreshHero?.();
	}
	setContext<RegisterSurface>(surfaceContext, (binding) => {
		const { id } = binding.options;
		if (!id || displays.entries.has(id)) throw new Error('Expected a unique SpatialSurface id: ' + id);
		displays.entries.set(id, binding);
		refreshSurfaces();
		return () => {
			displays.entries.delete(id);
			refreshSurfaces();
		};
	});
	const { prepare, prepareScene } = useCatalogNavigation();
	const links = $derived(elements.map(resolveHeroLink));
	function prepareModel(index: number) {
		const link = links[index];
		if (!link) return;
		if (link.detail) return prepare(elements[index].element);
		const destination = preloadScenes?.find(scene => scene.href === link.href);
		if (ready && progress === 0) {
			if (destination) prepareScene(destination);
			else stage?.prepareHeroLink?.(link.href);
		}
	}
	let placeholder: HTMLElement, visual: HTMLDivElement, canvas = $state<HTMLCanvasElement>()!;
	let ready = $state(false),
		progress = $state(0);
	let controls: Parameters<NonNullable<SpatialHeroRegistration['onHighlightControls']>>[0];
	const scanLabel = $derived(
		(typeof highlight === 'object' && highlight.label) ||
			(interactive ? copyLabels.interactive : copyLabels.highlight)
	);
	const showScan = $derived(
		(ready || !!backdrop) &&
			(heroScanEnabled({ elements, highlight }) || (!!highlight && interactive > 0)) &&
			(typeof highlight !== 'object' || highlight.button !== false)
	);
	let hovered: HTMLAnchorElement | undefined;
	function onHover(index?: number) {
		hovered?.dispatchEvent(new PointerEvent('pointerleave'));
		hovered =
			index === undefined
				? undefined
				: (visual.querySelector<HTMLAnchorElement>(`[data-hero-link="${index}"]`) ?? undefined);
		hovered?.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
	}
	const aligned = $derived(!!recipe || contentAlignment !== undefined || contentVerticalAlignment !== undefined);
	let copy: HTMLDivElement, block: HTMLDivElement, titleBox: HTMLDivElement, heading: HTMLHeadingElement;
	let contentTop = 0,
		start = 0,
		width = 0,
		fullHeight = 0,
		reducedMotion = false;
	const compactHeight = $derived(
		spatialHeroCompactHeight(typeof scrollHeader === 'object' ? scrollHeader.height : undefined)
	);
	const openHeight = $derived(spatialHeroHeightCSS(height, compactHeight));
	const pinTitle = $derived(typeof scrollHeader === 'object' ? scrollHeader.sticky !== false : scrollHeader);
	const topLabel = $derived(
		typeof scrollHeader === 'object'
			? (scrollHeader.backToTopLabel ?? copyLabels.top)
			: copyLabels.top
	);
	const contentOpacity = $derived(Math.max(0, 1 - progress * 2.5));
	const returning = $derived(contentOpacity === 0 && pinTitle);
	const headingId = $props.id();
	function activateTitle(event: MouseEvent) {
		// The heading sits over the full-width control so native selection still works.
		if (
			returning &&
			event.target instanceof Element &&
			event.target.closest('h1') &&
			!window.getSelection()?.toString()
		)
			toTop();
	}
	function toTop() {
		window.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' });
	}
	function nextSection() {
		window.scrollTo({
			top: start + fullHeight - (pinTitle ? compactHeight : navigationHeight),
			behavior: reducedMotion ? 'instant' : 'smooth'
		});
	}
	$effect(() => {
		const page = placeholder.closest<HTMLElement>('.content-page');
		if (!page) return;
		// Native anchors and the virtual document both read the section's scroll margin.
		const previous = page.style.getPropertyValue('--ps-scroll-offset');
		page.style.setProperty('--ps-scroll-offset', pinTitle ? `${compactHeight}px` : 'var(--ps-nav-height, 0px)');
		return () => {
			if (previous) page.style.setProperty('--ps-scroll-offset', previous);
			else page.style.removeProperty('--ps-scroll-offset');
		};
	});
	let navigationHeight = 0;
	let probe: HTMLDivElement;
	let fit: ReturnType<typeof fitHeroLayout> | undefined;
	onMount(() => {
		const host = placeholder.closest<HTMLElement>('.stage-dom-layer');
		if (!host) return;
		const origin = visual.parentNode!,
			sibling = visual.nextSibling;
		const stageElement = host.closest<HTMLElement>('.stage');
		const grid = placeholder.closest<HTMLElement>('.ps-page-frame');
		visual.addEventListener('click', activateTitle);
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		let lastScroll = window.scrollY,
			visualScroll = window.scrollY;
		function update(force = false) {
			const dy = lastScroll - start;
			const sample = scrollHeader
				? sampleSpatialHero(dy, fullHeight, compactHeight)
				: { progress: 0, height: fullHeight };
			const top = scrollHeader ? Math.max(0, -dy) : -dy;
			// A non-sticky scene still uses the same camera and title motion.
			// Let its lower edge follow the next section all the way offscreen.
			const visibleHeight = pinTitle || !scrollHeader ? sample.height : Math.max(0, fullHeight - Math.max(0, dy));
			const docked = pinTitle && sample.progress === 1;
			if (docked && progress === 1 && !force) return;

			// Once docked, keep the same heading outside the translated document.
			// Two opposite transforms can round differently during compositing.
			const parent = docked && stageElement ? stageElement : host!;
			if (visual.parentElement !== parent) {
				if (typeof parent.moveBefore === 'function') parent.moveBefore(visual, null);
				else parent.append(visual);
			}
			progress = sample.progress;
			if (backdrop && progress) controls?.cancel();
			contentTop = Math.max(0, top + visibleHeight);
			const enhanced = !docked && stageElement?.classList.contains('stage-virtual-scroll-active');
			visual.style.position = enhanced ? 'absolute' : 'fixed';
			visual.style.transform = enhanced ? `translateY(${visualScroll}px)` : '';
			visual.style.height = `${visibleHeight}px`;
			visual.style.top = `${top}px`;
			visual.style.setProperty('--hero-full-height', `${fullHeight}px`);
			visual.style.setProperty('--hero-crop', `${-(fullHeight - sample.height) * 0.48}px`);
			stage?.refreshHero?.();
			if (aligned) return;
			// Keep the title above the products on short landscape screens.
			const shortLandscape = showBreadcrumbs && fullHeight < 460 && width > fullHeight;
			const titleY = shortLandscape
				? Math.min(98, Math.max(86, fullHeight * 0.25))
				: Math.min(
						160,
						Math.max(Math.min(fullHeight * 0.38, showBreadcrumbs ? 136 : 106), fullHeight * 0.19)
					);
			visual.toggleAttribute('data-short', fullHeight < 460);
			const shrink = pinTitle ? progress : 0;
			visual.style.setProperty(
				'--hero-title-y',
				docked ? '50%' : `${titleY * (1 - progress) + (compactHeight / 2) * progress}px`
			);
			visual.style.setProperty('--hero-type-progress', String(shrink));
			visual.style.setProperty(
				'--hero-font-size',
				`${reducedMotion ? 28 : Math.min(shortLandscape ? 28 : 64, Math.max(26, fullHeight * 0.093), Math.max(36, width * 0.045)) * (1 - shrink) + 24 * shrink}px`
			);
		}
		function measure() {
			width = host!.clientWidth;
			const rect = placeholder.getBoundingClientRect();
			const frame = host!.getBoundingClientRect();
			const style = getComputedStyle(placeholder);
			const nav = parseFloat(style.getPropertyValue('--ps-nav-height')) || 0;
			navigationHeight = nav;
			start = Math.max(0, rect.top - frame.top - nav);
			reducedMotion = query.matches;
			if (aligned) {
				// The portal leaves the page grid. Carry the actual column and gutter
				// with it, including asymmetric sidebars and the flight overlay.
				visual.style.setProperty('--hero-inset', `${rect.left - frame.left}px`);
				visual.style.setProperty('--hero-column', `${rect.width}px`);
				visual.style.setProperty('--hero-gap', style.getPropertyValue('--ps-grid-gap'));
				// Measure the open layout, never the transformed heading. Neither
				// the column nor the title box changes size while the hero collapses.
				if (recipe) {
					const viewport = Math.min(innerHeight, probe.offsetWidth || innerHeight);
					visual.dataset.composition = heroLayoutMode(recipe, width, viewport);
					const copyEnd = parseFloat(getComputedStyle(copy).paddingTop) + block.getBoundingClientRect().height;
					fit = fitHeroLayout(recipe, {
						width, viewport, preferred: probe.offsetHeight, copyEnd,
						controls: (highlight || scrollIndicatorLabel) ? parseFloat(getComputedStyle(probe).paddingBottom) : 0
					});
					visual.style.setProperty('--spatial-scene-height', fit.sceneHeight + 'px');
					visual.style.setProperty('--spatial-frame-height', fit.height * fit.scale + 'px');
					visual.style.setProperty('--spatial-frame-offset', -fit.height * fit.shift + 'px');
					copy.style.minHeight = fit.height + 'px';
					copy.style.paddingBottom = fit.mode === 'stacked' ? '0px' : '';
				} else if (fit) {
					fit = undefined;
					delete visual.dataset.composition;
					copy.style.removeProperty('min-height');
					copy.style.removeProperty('padding-bottom');
					for (const key of ['scene-height','frame-height','frame-offset'])
						visual.style.removeProperty('--spatial-' + key);
				}
				const area = copy.getBoundingClientRect();
				const title = titleBox.getBoundingClientRect();
				fullHeight = area.height;
				placeholder.style.height = `${fullHeight - nav}px`;
				// Full-bleed copy can opt out of the page's grid inset. Measure
				// the unscaled title in the hero that actually contains it.
				const x = title.left - visual.getBoundingClientRect().left + title.width / 2;
				const y = title.top - area.top + title.height / 2;
				const size = parseFloat(getComputedStyle(titleBox).fontSize);
				// Balanced lines can occupy less than the column. Centre the
				// visible text too, without rewrapping or switching text-align.
				const ink = heading.firstElementChild!.getBoundingClientRect();
				const rendered = heading.getBoundingClientRect();
				const slack = title.width * (1 - ink.width / Math.max(1, rendered.width));
				const direction = contentAlignment === 'left' ? 1 : contentAlignment === 'right' ? -1 : 0;
				visual.style.setProperty('--hero-indent', pinTitle ? `${direction * slack / 2}px` : '0px');
				const scale = Math.min(
					reducedMotion ? 1 : 24 / size,
					(compactHeight - 8) / Math.max(1, title.height),
					Math.max(1, width - 96) / Math.max(1, title.width)
				);
				visual.style.setProperty('--hero-dx', pinTitle ? `${width / 2 - x}px` : '0px');
				visual.style.setProperty('--hero-dy', `${compactHeight / 2 - y}px`);
				visual.style.setProperty('--hero-shrink', pinTitle ? String(1 - scale) : '0');
			} else {
				fullHeight = rect.height + nav;
			}
			grid?.style.setProperty('--hero-sidebar-start', `${fullHeight - nav}px`);
			update(true);
		}
		// Expanding a short hero can resize its host. Coalesce only actual
		// layout changes and keep writes out of ResizeObserver delivery.
		let resizeFrame = 0;
		const resize = new ResizeObserver(() => {
			if (!aligned) return measure();
			if (!resizeFrame) resizeFrame = requestAnimationFrame(() => {
				resizeFrame = 0;
				measure();
			});
		});
		function observeLayout() {
			for (const box of [copy, block, titleBox]) {
				if (aligned) resize.observe(box);
				else resize.unobserve(box);
			}
			measure();
		}

		resize.observe(probe);
		resize.observe(placeholder);
		resize.observe(host);
		const layout = new MutationObserver(observeLayout);
		layout.observe(visual, {
			attributes: true,
			attributeFilter: ['data-align', 'data-vertical', 'data-trail', 'data-hero-layout']
		});
		observeLayout();
		let firstPaint = 0;
		function present() {
			if (!controls || (!ready && !backdrop) || !stageElement) return;
			if (document.hidden || progress > 0) {
				controls.cancel();
				return;
			}
			if (
				stageElement.hasAttribute('data-stage-page-ready') &&
				!stageElement.hasAttribute('data-catalog-transition')
			)
				controls.present();
		}
		const mode = new MutationObserver((records) => {
			if (records.some((record) => record.attributeName === 'class')) update(true);
			if (stageElement?.hasAttribute('data-catalog-transition')) controls?.cancel();
			else if (!firstPaint) present();
		});
		const visibility = () => {
			if (document.hidden) controls?.cancel();
		};
		document.addEventListener('visibilitychange', visibility);
		if (stageElement)
			mode.observe(stageElement, {
				attributes: true,
				attributeFilter: ['class', 'data-stage-page-ready', 'data-catalog-transition']
			});
		query.addEventListener('change', measure);
		const stop = subscribeStageScrollFrame((frame) => {
			lastScroll = frame.targetScrollY;
			visualScroll = frame.scrollY;
			update();
		}, STAGE_SCROLL_PRIORITY.dock);
		// Menu links can live outside the hero, including in a header portal.
		function prepareLinkedHero(event: Event) {
			if (!ready || progress !== 0 || reducedMotion || !preloadScenes?.length) return;
			const link = event.target instanceof Element ? event.target.closest('a') : null;
			if (!(link instanceof HTMLAnchorElement) || !link.href || link.hasAttribute('data-hero-link') ||
				link.hasAttribute('download') || (link.target && link.target !== '_self') ||
				(event instanceof PointerEvent && event.pointerType === 'touch') ||
				(event instanceof MouseEvent && event.relatedTarget instanceof Node && link.contains(event.relatedTarget))) return;
			const target = linkedHero({ sceneId, environment, elements, camera }, preloadScenes, new URL(location.href), new URL(link.href));
			if (target) prepareScene(target.scene);
		}
		document.addEventListener('pointerover', prepareLinkedHero);
		document.addEventListener('focusin', prepareLinkedHero);
		// A backdrop has no 3D render loop. Drive the same scan only while
		// it is visible, including the static hold for reduced motion.
		let scanFrame = 0;
		if (backdrop && highlight) {
			const frame = () => ({ progress, reducedMotion: query.matches });
			const sweep = new HeroHighlight(frame, () => {
				if (scanFrame || !sweep.active) return;
				scanFrame = requestAnimationFrame(() => {
					scanFrame = 0;
					sweep.tick(frame(), performance.now());
				});
			}, () => Array.from(displays.entries.values())
				.filter(({ options, element }) => options.interactive && options.opacity !== 0 && !element.inert)
				.map(({ element }) => ({ element, rect: element.getBoundingClientRect() }))
				.filter(({ rect }) => rect.width && rect.height)
				.sort((a,b) => a.rect.left - b.rect.left)
				.map(({ element }) => element));
			controls = {
				present: () => sweep.present(highlight),
				play: () => sweep.play(),
				cancel: () => sweep.cancel(),
				focus() {}
			};
			firstPaint = requestAnimationFrame(() => { firstPaint = 0; present(); });
		}
		const release = backdrop ? undefined : stage?.registerHero?.({
			canvas,
			surfaces: displays,
			destinations: () => preloadScenes,
			read: () => ({ sceneId, environment, elements, camera, portraitCamera, compactCamera, highlight }),
			onHighlightControls: (value) => {
				controls = value;
				// Registration runs inside the stage effect. Scrolling must not rebind the scene.
				if (document.hidden || untrack(() => progress) > 0) controls?.cancel();
			},
			frame: () => ({
				width, height: fullHeight, contentTop, progress, reducedMotion,
				shift: fit?.shift, viewScale: fit?.scale,
				portraitMix: fit && fit.mode !== 'overlay' ? Number(fit.mode === 'stacked') : undefined
			}),
			onReady: (value, syncLinks) => {
				if (value && !ready && syncLinks) void tick().then(syncLinks);
				if (value !== ready && controls) {
					cancelAnimationFrame(firstPaint);
					firstPaint = value
						? requestAnimationFrame(() => {
								firstPaint = 0;
								present();
							})
						: 0;
				}
				ready = value;
			},
			onHover
		});
		return () => {
			stop();
			document.removeEventListener('pointerover', prepareLinkedHero);
			document.removeEventListener('focusin', prepareLinkedHero);
			visual.removeEventListener('click', activateTitle);
			release?.();
			if (backdrop) controls?.cancel();
			cancelAnimationFrame(scanFrame);
			cancelAnimationFrame(resizeFrame);
			resize.disconnect();
			layout.disconnect();
			grid?.style.removeProperty('--hero-sidebar-start');
			mode.disconnect();
			cancelAnimationFrame(firstPaint);
			document.removeEventListener('visibilitychange', visibility);
			query.removeEventListener('change', measure);
			// Returning the portal briefly reconnects the poster. Release both
			// viewport listeners after removal so neither the source nor the image
			// can retain the detached hero and its canvas.
			const poster = visual.querySelector('.scene > picture');
			origin.insertBefore(visual, sibling);
			queueMicrotask(() => {
				const source = poster?.querySelector('source');
				source?.removeAttribute('media');
				source?.remove();
			});
		};
	});
</script>

<section
	bind:this={placeholder}
	id={section.id}
	data-spatial-hero-placeholder
	data-hero-sticky-menu={!pinTitle ? '' : undefined}
	data-hero-breadcrumbs={showBreadcrumbs || undefined}
	data-hero-trail-tone={showBreadcrumbs ? overlayTone : undefined}
	data-ps-section
	aria-labelledby={headingId}
	style:height={aligned ? undefined : `calc(${openHeight} - var(--ps-nav-height, 0px))`}
>
	<div
		bind:this={visual}
		class="spatial-hero"
		data-spatial-hero
		data-hero-layout={recipe && JSON.stringify(recipe)}
		data-stage-fixed-overlay={pinTitle && progress === 1 ? '' : undefined}
		data-overlay-tone={overlayTone}
		class:withTrail={showBreadcrumbs}
		class:aligned
		data-align={aligned ? contentAlignment ?? 'center' : undefined}
		data-vertical={aligned ? contentVerticalAlignment ?? 'center' : undefined}
		data-trail={showBreadcrumbs || undefined}
		class:compact={pinTitle && progress >= 0.95}
		class:returning
		class:compactTitle={titleVisibility === 'compact'}
		class:noGradient={overlay === 'none'}
		data-catalog-transition-dom="exit"
		data-progress={progress.toFixed(3)}
		data-ready={ready}
		style:--hero-open-height={openHeight}
		style:--hero-progress={progress}
		style:--spatial-docked-default-shadow={shadow}
	>
		<div class="scene" style:filter={progress ? `blur(${progress * 5}px)` : undefined}>
			{#if backdrop}
				{@render backdrop()}
			{:else if darkFallbackImage}
				<!-- CSS selects just one resource, including during server-rendered startup. -->
				<div
					class="poster"
					class:loaded={ready}
					style:--poster-day={`url(${JSON.stringify(fallbackImage)})`}
					style:--poster-night={`url(${JSON.stringify(darkFallbackImage)})`}
					style:--poster-day-tall={`url(${JSON.stringify(portraitFallbackImage ?? fallbackImage)})`}
					style:--poster-night-tall={`url(${JSON.stringify(darkPortraitFallbackImage ?? darkFallbackImage)})`}
				></div>
			{:else}
				<picture class:loaded={ready}>
					{#if portraitFallbackImage}
						<source media="(orientation: portrait)" srcset={portraitFallbackImage} />
					{/if}
					<img src={fallbackImage} alt="" fetchpriority="high" />
				</picture>
			{/if}
			{#if !backdrop}<canvas bind:this={canvas} aria-hidden="true" class:loaded={ready}></canvas>{/if}
			{@render planes?.()}
			{#if surfaces}
				<!-- A departing hero keeps the complete display until it leaves the
				     viewport. A pinned title still fades the controls out of its way. -->
				<div class="surfaces" style:opacity={pinTitle ? contentOpacity : undefined}
					style:visibility={pinTitle && contentOpacity === 0 ? 'hidden' : undefined}
					inert={contentOpacity === 0}>
					{@render surfaces()}
				</div>
			{/if}
			{#if ready}
				<nav
					aria-label={copyLabels.models}
					class="model-links"
					style:opacity={contentOpacity}
					inert={contentOpacity === 0}
				>
					{#each elements as placement, index (placement.placementId ?? index)}
						{@const link = links[index]}
						{#if link}
							<a
								href={link.href}
								data-hero-custom={!link.detail || undefined}
								data-hero-target={!link.detail ? preloadScenes?.find(scene => scene.href === link.href)?.id : undefined}
								data-hero-link={index}
								data-hero-placement={placement.placementId}
						data-spatial-image-target={placement.transition?.target}
						data-spatial-media-id={placement.transition?.mediaId}
								onpointerenter={() => prepareModel(index)}
								onfocusin={(event) => {
									if (!event.currentTarget.hasAttribute('data-catalog-restoring-focus')) {
										prepareModel(index);
										if (event.currentTarget.matches(':focus-visible')) controls?.focus(index);
									}
								}}
								onfocusout={() => controls?.focus()}
								use:tooltip={link.label}
							>
								{link.label}
							</a>
						{/if}
					{/each}
				</nav>
			{/if}
		</div>
		<div class="measure" aria-hidden="true" bind:this={probe}></div>
		<div class="shade"></div>
		{#if returning}
			<button type="button" class="top" aria-label={topLabel} onclick={toTop}>
				<ChevronUp size={24} aria-hidden="true" />
				<ChevronUp size={24} aria-hidden="true" />
			</button>
		{/if}
		<div class="copy" bind:this={copy} style:opacity={pinTitle ? undefined : Math.min(1, (1 - progress) * 2)}>
			<div class="block" bind:this={block}>
				{#if aligned && eyebrow}
					<p class="eyebrow" style:opacity={contentOpacity} inert={contentOpacity === 0}>{eyebrow}</p>
				{/if}
				<div class="title" bind:this={titleBox}>
					<h1 bind:this={heading} id={headingId}><span>{title ?? section.title}</span></h1>
				</div>
				<div class="support" style:opacity={contentOpacity} inert={contentOpacity === 0}>
					{#if !aligned && eyebrow}<p class="eyebrow">{eyebrow}</p>{/if}
					{#if description}<p>{description}</p>{/if}
					{#if actions}<div class="actions">{@render actions()}</div>{/if}
				</div>
			</div>
		</div>
		{#if brand && pinTitle}<div class="brand" style:opacity={progress} inert={progress < 0.95}>
				{@render brand()}
			</div>{/if}
		{#if showScan}
			<button
				type="button"
				class="scan"
				data-position={typeof highlight === 'object' ? highlight.buttonPosition : undefined}
				style:--scan-tint={scanTint}
				style:--scan-opacity={`${(scanPanel.tintOpacity ?? 0.65) * 100}%`}
				style:--scan-blur={`${scanPanel.backdropBlur ?? 8}px`}
				style:--scan-shadow={getSharedPanelBoxShadow(
					scanPanel.shadowIntensity ?? 0.2,
					scanPanel.shadowColor
				)}
				aria-label={scanLabel}
				use:tooltip={scanLabel}
				onclick={() => {
					if (!visual.closest('[data-catalog-transition]')) controls?.play();
				}}
				style:opacity={contentOpacity}
				inert={contentOpacity === 0}
			>
				<ScanSearch size={22} />
			</button>
		{/if}
		{#if scrollIndicatorLabel}<button
				type="button"
				class="scroll"
				aria-label={scrollIndicatorLabel}
				onclick={nextSection}
				style:opacity={contentOpacity}
				inert={contentOpacity === 0}
			>
				<ChevronDown size={24} aria-hidden="true" />
			</button>{/if}
	</div>
</section>

<style>
	.spatial-hero:global([data-scene-entering]) {
		visibility: hidden;
	}

	section {
		grid-column: 1 / -1;
		min-height: 0;
	}
	.spatial-hero {
		position: absolute;
		inset: 0 0 auto;
		height: var(--hero-open-height, 100svh);
		width: 100%;
		overflow: clip;
		z-index: 20;
		--paper: var(--spatial-element-section-standard, light-dark(#fff, #202328));
		--ink: var(--spatial-element-ink, light-dark(#16181c, #fff));
		--light: light-dark(var(--paper), var(--ink));
		--dark: light-dark(var(--ink), var(--paper));
		--hero-shade: var(--dark);
		--hero-text: var(--light);
		color: var(--hero-text);
		font-family: var(--ps-font-family, system-ui, sans-serif);
		pointer-events: none;
		isolation: isolate;
		background: var(--hero-shade);
	}
	[data-overlay-tone='light'] {
		--hero-shade: var(--light);
		--hero-text: var(--dark);
	}
	[data-overlay-tone='auto'] {
		--hero-shade: var(--paper);
		--hero-text: var(--ink);
	}
	.spatial-hero.compact {
		box-shadow: var(
			--ps-panel-shadow,
			var(--spatial-element-docked-panel-box-shadow, var(--spatial-docked-default-shadow))
		);
	}
	.spatial-hero[data-progress='1.000'] .scene {
		visibility: hidden;
	}
	:global(html[data-spatial-flight]) .spatial-hero {
		background: transparent !important;
	}
	:global(html[data-spatial-flight]) .scene {
		visibility: hidden !important;
	}
	.scene {
		position: absolute;
		inset: 0 0 auto;
		height: var(--hero-full-height, var(--hero-open-height, 100svh));
		transform: translateY(var(--hero-crop, 0px));
	}
	.surfaces {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	[data-ready='false'] .surfaces:not(:has(> :global([data-surface-poster]))) {
		visibility: hidden;
	}
	@property --portal-height {
		syntax: '<length>';
		inherits: false;
		initial-value: 0px;
	}
	.spatial-hero:global([data-portal-room]) {
		height: var(--portal-height) !important;
	}
	.spatial-hero:global([data-portal-room]) .scene {
		height: 100% !important;
	}
	/* The portal lens already uses the expanding CSS aspect. Cover would crop
	   the fixed-size drawing buffer again and separate the bezel from the SVG. */
	.spatial-hero:global([data-portal-room]) canvas {
		object-fit: fill;
	}
	.spatial-hero:global([data-portal-room]) :is(.copy, .scroll, .scan) {
		opacity: var(--portal-copy, 1) !important;
	}
	.spatial-hero:global([data-portal-room]) .surfaces > :global([data-spatial-surface]) {
		opacity: var(--portal-copy, 1) !important;
	}
	picture,
	img,
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.poster {
		position: absolute;
		inset: 0;
		--poster-light: var(--poster-day);
		--poster-dark: var(--poster-night);
		background: center / cover no-repeat var(--spatial-hero-poster, var(--poster-light));
	}
	:global([data-ps-theme='dark']) .poster {
		--spatial-hero-poster: var(--poster-dark);
	}
	@media (orientation: portrait) {
		.poster {
			--poster-light: var(--poster-day-tall);
			--poster-dark: var(--poster-night-tall);
		}
	}
	.poster.loaded {
		display: none;
	}
	picture.loaded {
		visibility: hidden;
	}
	canvas {
		opacity: 0;
		touch-action: pan-y;
		pointer-events: auto;
	}
	canvas.loaded {
		opacity: 1;
	}
	.spatial-hero:global([data-spatial-dragging]) canvas.loaded {
		cursor: grabbing !important;
	}
	.spatial-hero:global(:not(.returning)) canvas.loaded:global([data-spatial-rotatable]) {
		cursor: grab;
	}
	.noGradient .shade::before {
		display: none;
	}
	.compactTitle:not(.returning) .copy h1 {
		clip-path: inset(50%);
		pointer-events: none;
	}
	.shade {
		position: absolute;
		inset: 0;
		background-color: color-mix(
			in srgb,
			var(--hero-shade) calc(var(--hero-progress) * 100%),
			transparent
		);
	}
	.shade::before {
		content: '';
		position: absolute;
		inset: 0;
		opacity: calc(1 - var(--hero-progress));
		background-image: linear-gradient(
			color-mix(in srgb, var(--hero-shade) 60%, transparent),
			color-mix(in srgb, var(--hero-shade) 50%, transparent) 22%,
			transparent 48%
		);
	}
	.withTrail .shade::before {
		background-image: linear-gradient(
			color-mix(in srgb, var(--hero-shade) 60%, transparent),
			color-mix(in srgb, var(--hero-shade) 46%, transparent) 16%,
			transparent 36%
		);
	}
	.withTrail .copy {
		--hero-min-y: 136px;
		width: calc(100% - 44px);
	}
	.model-links:has(a:focus-visible) {
		display: flex;
		justify-content: center;
		flex-wrap: wrap;
		gap: 4px;
		position: absolute;
		inset: auto 10px 64px;
	}
	.model-links a:focus-visible {
		position: static;
		width: auto;
		height: auto;
		padding: 6px 10px;
		border-radius: 8px;
		font-size: 13px;
		color: var(--hero-text);
		background: var(--hero-shade);
	}
	.copy h1,
	.copy p {
		touch-action: pan-y;
		pointer-events: auto;
		user-select: text;
		-webkit-user-select: text;
		cursor: text;
		color: inherit;
	}
	.copy h1 {
		width: fit-content;
		max-width: 100%;
		margin-inline: auto;
	}
	/* History restoration focuses the heading for assistive technology. */
	.copy h1:focus {
		outline: none;
		box-shadow: none;
	}
	.returning .copy h1,
	.returning .copy h1 span {
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
		cursor: pointer;
	}
	.copy {
		/* Preserve the text layer across the 1 → fractional → 1 opacity boundary. */
		will-change: opacity;
		position: absolute;
		top: var(--hero-title-y, clamp(var(--hero-min-y, 106px), calc(var(--hero-open-height) * .19), 160px));
		left: 50%;
		width: calc(100% - 112px);
		max-width: 1050px;
		transform: translate(-50%, -50%);
		text-align: center;
	}
	h1 {
		margin: 0;
		font-size: calc(var(--spatial-hero-title-size, var(--hero-font-size, clamp(36px, 4.5vw, 64px))) * (1 - var(--hero-type-progress, 0)) + var(--spatial-hero-compact-size, var(--hero-font-size, 24px)) * var(--hero-type-progress, 0));
		line-height: var(--spatial-hero-title-leading, 1.1);
		font-weight: 650;
		letter-spacing: -0.035em;
		text-wrap: balance;
	}
	.support {
		position: absolute;
		top: 100%;
		width: 100%;
		padding-top: 20px;
		font-size: var(--spatial-hero-text-size, clamp(14px, 1.35vw, 20px));
		line-height: var(--spatial-hero-text-leading, 1.5);
	}
	p {
		margin: 0 auto;
		max-width: 740px;
		text-wrap: balance;
	}
	.eyebrow {
		font-size: 12px;
		letter-spacing: 0.15em;
		margin-bottom: 8px;
	}
	.actions {
		margin-top: 20px;
		pointer-events: auto;
	}
	.block,
	.title {
		display: contents;
	}

	/* Before the portal mounts, let the same open layout size the section
	   around the poster. The page grid already accounts for navigation. */
	section:has(> .aligned) {
		display: flow-root;
	}
	section > .aligned {
		position: relative;
		height: auto;
		width: auto;
		margin: calc(-1 * var(--ps-nav-height, 0px)) calc(-1 * var(--ps-frame-right, 0px))
			0 calc(-1 * var(--ps-frame-left, 0px));
	}
	section > .aligned .scene {
		height: 100%;
	}
	.measure {
		display: none;
		position: absolute;
		visibility: hidden;
		pointer-events: none;
		box-sizing: border-box;
		width: 100svh;
		height: var(--spatial-hero-preferred-height, var(--hero-open-height));
		padding-bottom: max(76px, calc(env(safe-area-inset-bottom) + 56px));
	}
	[data-hero-layout] > .measure { display: block; }
	.spatial-hero:global([data-composition='stacked']) .copy { justify-content: flex-start; }
	.spatial-hero:global([data-composition='stacked']) .block { width: 100%; }
	.spatial-hero:global([data-composition='split']) .block { width: 44%; }
	.spatial-hero:global([data-composition='split']):not([data-align='right']) .copy { align-items: flex-start; }
	.spatial-hero:global([data-composition='overlay']) .block { width: min(100%, 1050px); }
	.spatial-hero:global([data-composition='stacked']) :is(picture, .poster) {
		inset: calc(50% + var(--spatial-frame-offset, 0px)) 0 auto;
		height: var(--spatial-frame-height, 100%);
		translate: 0 -50%;
	}
	.aligned .copy {
		--trail: 0px;
		--bottom: max(76px, calc(env(safe-area-inset-bottom) + 56px));
		position: relative;
		inset: auto;
		transform: none;
		box-sizing: border-box;
		width: var(--hero-column, auto);
		max-width: none;
		margin-left: var(--hero-inset, var(--ps-frame-left, 0px));
		margin-right: var(--ps-frame-right, 0px);
		padding: calc(var(--ps-nav-height, 0px) + var(--trail) + 16px)
			var(--hero-gap, var(--ps-grid-gap, 24px)) var(--bottom);
		min-height: var(--hero-open-height);
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
	}
	.aligned.withTrail .copy {
		--trail: var(--ps-breadcrumb-height, 40px);
	}
	[data-vertical='top'] .copy {
		justify-content: flex-start;
	}
	[data-vertical='bottom'] .copy {
		justify-content: flex-end;
	}
	[data-align='left'] .copy {
		text-align: left;
		align-items: flex-start;
	}
	[data-align='right'] .copy {
		text-align: right;
		align-items: flex-end;
	}
	.aligned .block {
		display: block;
		isolation: isolate;
		position: relative;
		width: min(100%, 1050px);
		overflow-wrap: anywhere;
	}
	@media (min-width: 840px) {
		:is([data-align='left'], [data-align='right']) .block {
			width: 44%;
		}
	}
	.aligned .title {
		display: block;
		width: fit-content;
		max-width: 100%;
		font-size: var(--spatial-hero-title-size, clamp(32px, min(4.5vw, var(--hero-open-height) * 0.093), 64px));
	}
	@media (prefers-reduced-motion: reduce) {
		.aligned .title {
			font-size: var(--spatial-hero-title-size, 28px);
		}
	}
	.aligned h1 {
		font-size: inherit;
		transform: translate(
			calc(var(--hero-dx, 0px) * var(--hero-progress)),
			calc(var(--hero-dy, 0px) * var(--hero-progress))
		) scale(calc(1 - var(--hero-shrink, 0) * var(--hero-progress)));
	}
	.aligned h1 span {
		position: relative;
		left: calc(var(--hero-indent, 0px) * var(--hero-progress));
	}
	/* Keep the supporting copy attached to the moving baseline without
		feeding its translation back into the open layout measurement. */
	.aligned .support,
	.aligned .eyebrow {
		translate: 0 calc(var(--hero-dy, 0px) * var(--hero-progress));
	}
	.aligned .support {
		position: static;
		padding: 0;
	}
	.aligned .support p {
		margin-top: 16px;
		text-wrap: pretty;
	}
	.aligned p {
		width: fit-content;
		max-width: min(100%, 740px);
	}
	.aligned :is(p, .title, .actions) {
		margin-inline: auto;
	}
	[data-align='left'] :is(p, .title, .actions) {
		margin-left: 0;
	}
	[data-align='right'] :is(p, .title, .actions) {
		margin-right: 0;
	}
	.aligned .actions {
		width: fit-content;
		max-width: 100%;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 12px;
		pointer-events: none;
	}
	.aligned .actions > :global(*) {
		pointer-events: auto;
	}
	[data-align='left'] .actions {
		justify-content: flex-start;
	}
	[data-align='right'] .actions {
		justify-content: flex-end;
	}
	/* Keep the contrast wash behind the actual copy, clear of the subject. */
	.aligned .block::before {
		content: '';
		position: absolute;
		inset: -70% -40%;
		background: radial-gradient(ellipse, var(--hero-shade) 32%, transparent 72%);
		opacity: calc(0.7 * (1 - var(--hero-progress)));
		z-index: -1;
	}
	button {
		padding: 0;
		border: 0;
		background: transparent;
		cursor: pointer;
		pointer-events: auto;
		color: inherit;
	}
	@keyframes reveal-up {
		from { opacity: 0; }
	}
	.top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding-inline: clamp(10px, 2vw, 32px);
		color: var(--hero-text);
		animation: reveal-up 180ms ease-out;
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	@media (prefers-reduced-motion: reduce) {
		.top { animation: none; }
	}
	.scroll,
	.scan {
		position: absolute;
		touch-action: pan-y;
		display: grid;
		place-items: center;
		border-radius: 50%;
		width: 44px;
		height: 44px;
		color: var(--spatial-element-accent, currentColor);
		bottom: max(18px, env(safe-area-inset-bottom));
	}
	.scroll {
		left: calc(50% - 22px);
	}
	[data-overlay-tone='dark'] .scroll {
		color: var(--hero-text);
	}
	.scan {
		left: max(18px, env(safe-area-inset-left));
		/* Keep this control in the hero overlay so its panel fades and clips with it. */
		box-sizing: border-box;
		border-radius: var(--spatial-element-control-radius, 12px);
		border: 1px solid var(--ps-border, transparent);
		color: var(--ink);
		background: color-mix(in srgb, var(--scan-tint, var(--paper)) var(--scan-opacity), transparent);
		backdrop-filter: blur(var(--scan-blur));
		box-shadow: var(--ps-panel-shadow, var(--scan-shadow));
	}
	.scan[data-position='bottom-right'] {
		left: auto;
		right: max(18px, env(safe-area-inset-right));
	}
	@media (hover: hover) {
		.scan:hover {
			background: color-mix(in srgb, var(--spatial-element-body, var(--ink)) 8%, var(--paper));
		}
	}
	.scan[inert],
	.scroll[inert] {
		pointer-events: none;
		visibility: hidden;
	}
	@media (orientation: landscape) and (max-height: 460px) {
		.scan,
		.scroll {
			bottom: max(4px, env(safe-area-inset-bottom));
		}
	}
	.scroll:hover {
		background: color-mix(in srgb, currentColor 12%, transparent);
	}
	.brand {
		position: absolute;
		top: 20px;
		left: 20px;
		pointer-events: auto;
	}
	.model-links {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.model-links a {
		position: absolute;
		left: 50%;
		top: 60%;
		width: 1px;
		height: 1px;
		overflow: hidden;
		color: transparent;
	}
	.model-links a:focus-visible {
		outline: 3px solid var(--spatial-element-accent, #98deff);
		outline-offset: 4px;
		border-radius: 50%;
	}
	:global(.stage[data-catalog-direction='return']) .spatial-hero {
		--catalog-content-opacity: var(--catalog-enter-opacity, 0);
	}
	button:focus-visible {
		outline: 2px solid var(--spatial-element-accent, currentColor);
		outline-offset: -3px;
	}
	@media (max-width: 600px) {
		.copy {
			width: calc(100% - 100px);
		}
		.support {
			padding-top: 16px;
		}
	}
	.spatial-hero:not(.aligned):global([data-short]) .support {
		display: none;
	}
	/* Both navigation rails share the hero's grid row. Start them below
	   the full-width scene and leave the compact bar clear when sticky. */
	:global(.content-page .ps-page-frame:has([data-spatial-hero-placeholder]) > aside) {
		margin-top: var(--hero-sidebar-start, 0px);
		--ps-sidebar-header-offset: var(--ps-scroll-offset, 0px);
	}
	:global(.content-page .ps-page-frame:has([data-spatial-hero-placeholder]) .ps-content-menu-slot > .mobile) {
		top: calc(var(--ps-sidebar-header-offset) + 12px);
	}
	:global(.content-page:has([data-hero-breadcrumbs])) {
		isolation: auto;
	}
	:global(.content-page:has([data-hero-breadcrumbs]) > .ps-page-frame > .breadcrumbs) {
		margin-top: 0;
		inset-inline: var(--ps-frame-left, 0px) var(--ps-frame-right, 0px);
		max-width: var(--ps-content-max, 1536px);
		margin-inline: auto;
		position: absolute;
		width: auto;
		/* Let pointer motion through the full-width breadcrumb gutter. Links opt back in below. */
		pointer-events: none;
		z-index: 21;
	}
	/* The fixed hero moves outside the page frame. Its placeholder retains the tone. */
	:global(.content-page:has([data-hero-trail-tone='dark']) > .ps-page-frame > .breadcrumbs nav) {
		color: light-dark(var(--spatial-element-section-standard, white), var(--spatial-element-ink, white));
	}
	:global(.content-page:has([data-hero-breadcrumbs]) > .ps-page-frame > .breadcrumbs nav) {
		pointer-events: none;
	}
	:global(.content-page:has([data-hero-breadcrumbs]) > .ps-page-frame > .breadcrumbs a) {
		pointer-events: auto;
	}

	:global(
		.content-page:has([data-spatial-hero-placeholder]:not([data-hero-breadcrumbs]))
			> .ps-page-frame
			> .breadcrumbs
	) {
		display: none;
	}
</style>
