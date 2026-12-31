<script lang="ts">
	import type { HeroResolver, HeroTransitionEvent } from './heroNavigation.js';
	import { HeroNavigation } from './heroNavigation.js';
	import { HtmlNavigation, hasHtmlTransition, registerHtmlStage } from './htmlTransition.js';
	import { PortalNavigation, portalReturnContext, type RegisterReturn } from './portalJourney.js';
	import { spatialHeroFrom, type SpatialScene } from '@spatial-elements/core/spatial-element/spatialContent';
	import { withSharedPanelShadow, observePanelShadowStyles } from './panelShadowStyle.js';
	import { isSpaceMouseDesktop, type SpaceMouseState } from '@spatial-elements/core/stage/spaceMousePlatform';
	import { hasUsableWebGPU } from '@spatial-elements/core/stage/webgpuSupport';
	import type { SpatialElementLodPair } from '@spatial-elements/core/catalog/spatialElementLodPair';
	import { DEFAULT_BACKGROUND } from '@spatial-elements/core/stage/stageConstants';
	import { onMount, setContext, tick } from 'svelte';
	import {
		observeSpaceMousePermission,
		rememberSpaceMouseConnection,
		rememberSpaceMouseDisabled,
		shouldReconnectSpaceMouse,
		type SpaceMousePermission
	} from '@spatial-elements/core/stage/spaceMousePermission';
	import { linkedHero } from '@spatial-elements/core/spatial-element/spatialHero';
	import { ResponsiveViewportMetrics } from '@spatial-elements/core/spatial-element/ResponsiveViewportMetrics';
	import { SPATIAL_PRESENTATION_OWNER, type SpatialPresentationOwner } from '../spatial-element/spatialPresentationOwner.js';
	import type { SpatialSummaryHostController } from '../spatial-element/spatialSummaryHost.svelte.js';
	import type { Snippet } from 'svelte';
	import type {
		BackgroundSettings,
		StageCameraSettings,
		StageExperience,
		StageInteractionTheme,
		StageModelSettings,
		StagePanelTarget,
		StageRenderSettings,
		StageVisualTestView,
		StageViewportTarget,
		StageZoomFocusState
	} from '@spatial-elements/core/stage/StageExperience';
	import {
		isStageVisualTestMode,
		type StageVisualTestController
	} from '@spatial-elements/core/stage/stageVisualTest';
	import { resolveStageRenderSettings } from '@spatial-elements/core/stage/renderSettings';
	import { VirtualScrollController } from '@spatial-elements/core/stage/VirtualScrollController';
	import { StageFullscreenController } from '@spatial-elements/core/stage/StageFullscreenController';
	import { createStagedDomReveal } from '../catalog/stagedDomReveal.js';
	import ScrollNavigationBridge from '../catalog/ScrollNavigationBridge.svelte';
	import type { startStagedCatalogNavigation as StartStagedCatalogNavigation, InterruptedCatalogPresentation } from '../catalog/stagedCatalogNavigation.js';
	import { prepareCatalogSummaryTransfer } from '../catalog/catalogSummaryTransfer.js';
	import type { EarlyNavigationCancelReason } from '@spatial-elements/core/catalog/EarlyNavigationCoordinator';
	import { NavigationFeedback } from '@spatial-elements/core/catalog/NavigationFeedback';
	import { CatalogTransition } from '@spatial-elements/core/catalog/CatalogTransition';
	import {
		CATALOG_ENDPOINTS,
		CatalogEndpointRegistry
	} from '@spatial-elements/core/catalog/CatalogEndpointRegistry';
	import '../catalog/catalogTransition.css';
	import { createStageSpatialElementAssetManifest } from '@spatial-elements/core/catalog/spatialElementAssets';
	import { CATALOG_ITEMS, CatalogItems } from '@spatial-elements/core/catalog/catalogItems';
	import {
		CATALOG_SECTIONS,
		CatalogSections
	} from '@spatial-elements/core/catalog/CatalogSections';
	import type { SpatialListItem, SpatialElementMediaItem } from '@spatial-elements/core/spatial-element/types';
	import type { CatalogPage } from '@spatial-elements/core/catalog/catalogPage';
	import {
		SpatialPageRegistry,
		type SpatialPage
	} from '@spatial-elements/core/catalog/SpatialPageRegistry';
	import {
		getSpatialElementScene,
		hasSpatialElementScene
	} from '@spatial-elements/core/spatial-element/spatialElementScene';
	import { SPATIAL_PAGE } from '../spatial-element/spatialPageContext.js';
	import { reserveNavigation } from './navigationState.js';
	import { preloadSpatialRoute, loadsRouteData } from './preload.js';
	import type { OnNavigate } from '$app/navigation';
	import {
		STAGE_CONTEXT_KEY,
		STAGE_PANEL_LAYOUT_EVENT,
		type StageContext,
		type StagePanelRegistration,
		type StageViewportRegistration
	} from '@spatial-elements/core/stage/panelContext';

	interface Props {
		/** Resolve a local hero lazily on intent or during a cold navigation. */
		resolveHero?: HeroResolver;
		/** Return false for non-spatial destinations that unmount this shell. Kit then owns scrolling. */
		retainsStage?: (url: URL, routeId: string | null) => boolean;
		/** Observe resolution and the lifetime of a shared-object flight. */
		onHeroTransition?: (event: HeroTransitionEvent) => void;
		/** Show frame statistics and explain skipped hero transitions in the console. */
		diagnostics?: boolean;
		deviceOrientation?: boolean;
		/** Namespace for automatic ContentPage/SpatialElementPage registration. Supplied by BrandStageShell. */
		brandId?: string;
		renderSettings?: StageRenderSettings;
		dracoDecoderPath?: string;
		ariaLabel?: string;
		background?: BackgroundSettings;
		/** Theme overrides applied after each element's HDR background settings. */
		sceneBackground?: Partial<BackgroundSettings>;
		pageBackground?: string;
		hdr?: string;
		glb?: string;
		lodPair?: SpatialElementLodPair;
		model?: StageModelSettings;
		camera?: StageCameraSettings;
		interactionTheme?: Partial<StageInteractionTheme>;
		/** @deprecated Low-level manual adapter. BrandStageShell manages catalog state from its pages. */
		catalog?: CatalogPage;
		children?: Snippet;
	}

	let {
		deviceOrientation = false,
		brandId,
		ariaLabel = 'WebGPU 3D stage',
		renderSettings, resolveHero, retainsStage, onHeroTransition, diagnostics,
		dracoDecoderPath,
		pageBackground = '#ffffff',
		background: standaloneBackground,
		sceneBackground,
		hdr: standaloneHdr,
		glb: standaloneGlb,
		lodPair: standaloneLodPair,
		model: standaloneModel,
		camera: standaloneCamera,
		interactionTheme,
		catalog: explicitCatalog,
		children
	}: Props = $props();

	let readPage = $state.raw<(() => SpatialPage) | undefined>();
	setContext(
		SPATIAL_PAGE,
		new SpatialPageRegistry((read) => {
			readPage = read;
		})
	);
	const activePage = $derived(readPage?.());
	const resolvedPageBackground = $derived(activePage?.kind === 'content' ? activePage.background ?? pageBackground : pageBackground);
	const surfaceInk = $derived.by(() => {
		const color = interactionTheme?.outlineColor;
		if (typeof color === 'number') return '#' + color.toString(16).padStart(6, '0');
		return typeof color === 'string' ? color : color?.getStyle();
	});
	const activeElement = $derived(activePage?.kind === 'detail' ? activePage.element : undefined);
	const activeScene = $derived(activeElement ? getSpatialElementScene(activeElement) : undefined);
	const catalog = $derived<CatalogPage | undefined>(
		brandId
			? {
					brandId,
					view: activeElement ? 'detail' : 'content',
					spatialElementId: activeElement?.id,
					spatialElementStage: activeScene,
					spatialElements: []
				}
			: explicitCatalog
	);
	let displayedSpatialElements = $state<SpatialListItem[]>([]);
	setContext(CATALOG_ITEMS, new CatalogItems((items) => (displayedSpatialElements = items)));
	setContext(CATALOG_SECTIONS, new CatalogSections());
	const catalogSpatialElements = $derived(
		displayedSpatialElements.length ? displayedSpatialElements : (catalog?.spatialElements ?? [])
	);
	const background = $derived({ ...DEFAULT_BACKGROUND, ...(brandId ? activeElement?.background : standaloneBackground), ...sceneBackground });
	const hdr = $derived(brandId
		? (activePage?.kind === 'content' ? activePage.hdr : activeScene?.hdr ?? '')
		: standaloneHdr);
	const detailEnvironment = $derived(activeScene?.environment ? {
		environment: activeScene.environment, environmentOptions: activeScene.environmentOptions
	} : undefined);
	const glb = $derived(brandId ? (activeScene?.glb ?? '') : standaloneGlb);
	const lodPair = $derived(brandId ? activeScene?.lodPair : standaloneLodPair);
	const model = $derived(brandId ? activeElement?.model : standaloneModel);
	const camera = $derived(brandId ? activeElement?.camera : standaloneCamera);

	const registeredPanels: StagePanelRegistration[] = [];
	const catalogEndpoints = new CatalogEndpointRegistry();
	setContext(CATALOG_ENDPOINTS, catalogEndpoints);
	let registeredViewport: StageViewportRegistration | undefined;
	let stage: HTMLDivElement;
	let virtualScrollSpacer: HTMLDivElement;
	let domLayer: HTMLDivElement;
	let status = $state('Loading stage');
	let showStatus = $state(false);
	let isEnhanced = $state(false);
	// The device survives navigation; the destination still needs its own first
	// submitted frame before its detail and minimap posters can fade away.
	let isPageReady = $state(false);
	import { hasVisibleSplitModel } from '@spatial-elements/core/spatial-element/spatialSplitSection';
	const splitModelVisible = () => hasVisibleSplitModel(readDetailSections?.());
	function detailModelVisible() {
		return !catalog?.spatialElementId || splitModelVisible() ||
			catalogEndpoints.getComposition({ brandId: catalog.brandId, spatialElementId: catalog.spatialElementId }) !== 'dock';
	}
	let readDetailSections: (() => import('@spatial-elements/core/spatial-element/spatialSplitSection').DetailSectionFrame | undefined) | undefined;
	$effect(() => { experience?.setDetailSectionsReader(() => readDetailSections?.()); });
	let fullscreen = $state(false);
	let sectionFullscreenId = $state<string>();
	let fullscreenController: StageFullscreenController | undefined;
	let isFallback = $state(true);
	let domLayerHidden = $state(false);
	let domLayerOpacity = $state(1);
	let sample = $state.raw<import('@spatial-elements/core').StageDiagnostics>();
	let idle = $state(false);
	$effect(() => {
		if (!diagnostics || !isEnhanced || !experience) return;
		let timer: ReturnType<typeof setTimeout>;
		const stop = experience.observeFrames(value => {
			sample = value;
			idle = false;
			clearTimeout(timer);
			timer = setTimeout(() => { idle = true; }, 650);
		});
		experience.refreshHero();
		return () => { clearTimeout(timer); stop(); sample = undefined; };
	});
	let experience = $state<StageExperience | null>(null);
	function canWarmHero() {
		return !document.hidden && !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
	}
	const portals = new PortalNavigation();
	const html = new HtmlNavigation();
	onMount(() => registerHtmlStage(stage, () => experience));
	let returnRoom = $state.raw<SpatialScene>();
	setContext<RegisterReturn>(portalReturnContext, (room) => {
		returnRoom = room;
		return () => { if (returnRoom === room) returnRoom = undefined; };
	});
	$effect(() => {
		if (!isEnhanced || !experience || !returnRoom?.href) return;
		const driver = experience, room = returnRoom;
		const url = new URL(returnRoom.href, location.href);
		if (url.origin !== location.origin) return;
		const allowed = matchMedia('(prefers-reduced-motion: no-preference)');
		const prepare = () => {
			if (!allowed.matches || !canWarmHero()) return;
			if (!document.documentElement.hasAttribute('data-spatial-portal'))
				void preloadSpatialRoute(url.href).catch(() => {});
			driver.preparePortal(spatialHeroFrom(room));
		};
		prepare();
		allowed.addEventListener('change', prepare);
		document.addEventListener('visibilitychange', prepare);
		return () => {
			allowed.removeEventListener('change', prepare);
			document.removeEventListener('visibilitychange', prepare);
			// A synchronous route commit gets first pick of the prepared room.
			queueMicrotask(() => { if (!returnRoom) driver.releasePortalRoom(); });
		};
	});
	const heroNavigation = new HeroNavigation(
		() => ({ resolveHero, onHeroTransition, diagnostics }),
		(scene, url) => {
			if (!canWarmHero()) return;
			if (!loadsRouteData(resolveHero)) void preloadSpatialRoute(url.href).catch(() => {});
			experience?.prefetchHero(scene);
		}
	);
	onMount(() => {
		const intent = (event: Event) => {
			if (!isEnhanced || !heroRegistration || !canWarmHero() || !(event.target instanceof Element)) return;
			const a = event.target.closest('a');
			if (!(a instanceof HTMLAnchorElement) || !a.href || a.download || a.hasAttribute('download') ||
				(a.target && a.target !== '_self') || (event instanceof MouseEvent && event.relatedTarget instanceof Node && a.contains(event.relatedTarget))) return;
			if ((a.dataset.portalTrigger || hasHtmlTransition(a)) && a.origin === location.origin) {
				void preloadSpatialRoute(a.href).catch(() => {});
				return;
			}
			if (resolveHero) heroNavigation.prepare(new URL(location.href), new URL(a.href));
		};
		const events = ['pointerover', 'pointerdown', 'focusin'];
		for (const type of events) document.addEventListener(type, intent);
		return () => {
			for (const type of events) document.removeEventListener(type, intent);
			heroNavigation.register();
			portals.cancel();
			heroNavigation.end(false);
		};
	});
	let heroRegistration = $state.raw<import('@spatial-elements/core/spatial-element/spatialHero').SpatialHeroRegistration>();
	$effect(() => {
		if (!experience || !isEnhanced) return;
		const active = experience;
		active.setSpatialHero(heroRegistration);
		return () => active.setSpatialHero(undefined);
	});
	let spaceMouseEnabled = $state(false);
	let spaceMousePermission = $state<SpaceMousePermission>('unknown');
	let spaceMouseDisabledByUser = false;
	let spaceMouseDesktop = $state(false);
	let spaceMouseState = $state<SpaceMouseState>('idle');
	onMount(() => {
		spaceMouseDesktop = isSpaceMouseDesktop(navigator);
		if (!spaceMouseDesktop) return;
		let first = true;
		return observeSpaceMousePermission((state) => {
			const newlyGranted = state === 'granted' && spaceMousePermission !== 'granted';
			spaceMousePermission = state;
			if (
				(first || newlyGranted) && shouldReconnectSpaceMouse(state) &&
				!spaceMouseDisabledByUser && !spaceMouseEnabled
			) {
				spaceMouseEnabled = true;
				experience?.setSpaceMouseEnabled(true);
			} else if (state === 'denied' && spaceMouseEnabled) {
				spaceMouseEnabled = false;
				experience?.setSpaceMouseEnabled(false);
				spaceMouseState = 'permission-required';
			}
			first = false;
		});
	});
	let layoutMetrics: ResponsiveViewportMetrics | undefined;
	let presentationHost: SpatialSummaryHostController | undefined;
	setContext<SpatialPresentationOwner>(SPATIAL_PRESENTATION_OWNER, {
		register(host) {
			presentationHost = host;
			return () => { if (presentationHost === host) presentationHost = undefined; };
		}
	});
	let readDetailMedia = $state.raw<(() => SpatialElementMediaItem['kind']) | undefined>();
	let detailMediaOwner: symbol | undefined;
	const detailMedia = $derived(readDetailMedia?.() ?? 'minimap');
	let stageState = $state<'loading' | 'enhanced' | 'fallback'>('loading');
	let zoomFocusState = $state<StageZoomFocusState>({
		focus: 0,
		uiFocus: 0,
		uiOpacity: 1,
		minimapFocus: 0
	});
	let visualTestController: StageVisualTestController | undefined;
	let virtualScroll = $state<VirtualScrollController>();
	let transition: CatalogTransition | undefined;
	let startStagedCatalogNavigation: typeof StartStagedCatalogNavigation | undefined;
	let earlyTransition: ReturnType<typeof StartStagedCatalogNavigation>;
	let interruptedPresentation: InterruptedCatalogPresentation | undefined;
	let summaryTransfer: ReturnType<typeof prepareCatalogSummaryTransfer>;
	let lastEarlyTimings: NonNullable<typeof earlyTransition>['timings'] | undefined;
	let initialized: Promise<void> | undefined;
	let navigationGeneration = 0;
	let navigationFeedback: NavigationFeedback | undefined;
	let destroyed = false;
	let nextPageBinding: Promise<void> | undefined;
	let releasePageBinding: (() => void) | undefined;
	let pageBindingConsumed = false;
	let reuseCatalogPage = false;
	let retainedPageSignature: string | undefined;
	const pageSignature = () =>
		JSON.stringify([
			renderSettings,
			resolvedPageBackground,
			background,
			hdr,
			detailEnvironment,
			glb,
			lodPair,
			model,
			camera,
			interactionTheme
		]);
	const restingZoomFocus: StageZoomFocusState = {
		focus: 0,
		uiFocus: 0,
		uiOpacity: 1,
		minimapFocus: 0
	};

	let modelSequenceState = $state<{ key?: string; state?: import('@spatial-elements/core').SpatialModelSequenceState }>({});
	const sequenceOptions = () => activeElement?.modelSequence ? { ...activeElement.modelSequence, key: `${catalog?.brandId}:${activeElement.id}` } : undefined;
	setContext<StageContext>(STAGE_CONTEXT_KEY, {
		get deviceOrientation() { return deviceOrientation; },
		registerScenePreview(registration) {
			return experience?.registerScenePreview(registration) ?? (() => {});
		},
		registerHero(registration) {
			const bound = heroNavigation.register(registration);
			heroRegistration = bound;
			return () => { if (heroRegistration === bound) heroRegistration = heroNavigation.register(); };
		},
		prepareHeroLink(href) {
			if (resolveHero && canWarmHero() && URL.canParse(href, location.href))
				heroNavigation.prepare(new URL(location.href), new URL(href, location.href));
		},
		prefetchHero: (scene) => experience?.prefetchHero(scene),
		refreshHero: () => experience?.refreshHero(),
		getModelSequence: (key) => modelSequenceState.key === key ? modelSequenceState.state : undefined,
		setModelSequenceStep: (key, step) => experience?.setModelSequenceStep(key, step) ?? false,
		refreshDetailSections: () => experience?.refreshDetailSections(),
		navigateToSection: (id) => virtualScroll?.navigateToSection(id) ?? false,
		revealSection: (id, onlyIfClipped) => {
			if (sectionFullscreenId) return;
			const owner = virtualScroll;
			void tick().then(() => requestAnimationFrame(() => {
				if (owner === virtualScroll && !sectionFullscreenId) owner?.revealSection(id, onlyIfClipped);
			}));
		},
		registerDetailSections(read) {
			const release = () => { if (readDetailSections === read) readDetailSections = undefined; };
			readDetailSections = read;
			return release;
		},
		registerDetailMedia(read) {
			const owner = Symbol(); detailMediaOwner = owner; readDetailMedia = read;
			return () => { if (detailMediaOwner === owner) { detailMediaOwner = undefined; readDetailMedia = undefined; } };
		},
		getLayoutMetrics: (mode) => layoutMetrics?.read(mode),
		isEnhanced: () => isEnhanced,
		isSpaceMouseEnabled: () => spaceMouseState === 'connected',
		isSpaceMouseDesktop: () => spaceMouseDesktop,
		getSpaceMouseState: () => spaceMouseState,
		getSpaceMousePermission: () => spaceMousePermission,
		setSpaceMouseEnabled(enabled) {
			if (!spaceMouseDesktop) return;
			if (!enabled) rememberSpaceMouseDisabled();
			experience?.setSpaceMouseEnabled(false);
			spaceMouseState = enabled ? 'connecting' : 'idle';
			spaceMouseDisabledByUser = !enabled;
			spaceMouseEnabled = enabled;
			experience?.setSpaceMouseEnabled(enabled);
		},
		updatePanelAppearance: scheduleAppearanceUpdate,
		prefetchSpatialElement: (config) => experience?.prefetchSpatialElement(config),
		registerPanel(panel) {
			registeredPanels.push(panel);

			return () => {
				const index = registeredPanels.indexOf(panel);
				if (index >= 0) registeredPanels.splice(index, 1);
			};
		},
		registerViewport(viewport) {
			registeredViewport = viewport;

			return () => {
				if (registeredViewport === viewport) registeredViewport = undefined;
			};
		},
		resetView() {
			experience?.resetView();
		},
		isFullscreen: () => fullscreen,
		sectionFullscreenId: () => sectionFullscreenId,
		getZoomFocus: () => zoomFocusState.focus,
		getZoomUiFocus: () => zoomFocusState.uiFocus,
		setFullscreen: (active) => fullscreenController?.setFullscreen(active)
	});

	onMount(() => {
		layoutMetrics = new ResponsiveViewportMetrics(stage);
		layoutMetrics.start();
		// The semantic page is already usable. Only announce unusually slow enhancement.
		const statusTimer = window.setTimeout(() => {
			if (stageState === 'loading') showStatus = true;
		}, 1000);
		fullscreenController = new StageFullscreenController(stage, (active) => {
			fullscreen = active;
			experience?.setFullscreen(active);
			sectionFullscreenId = experience?.sectionFullscreenId;
			stage.toggleAttribute('data-stage-section-fullscreen', Boolean(sectionFullscreenId));
		}, () => catalog?.view === 'detail');
		document.documentElement.classList.add('stage-route');
		document.body.classList.add('stage-route');
		virtualScroll = new VirtualScrollController(stage, domLayer, virtualScrollSpacer);
		// Native fallback pages keep native document scrolling and browser anchor behavior.
		// Start virtual scrolling only after the WebGPU capability probe.
		navigationFeedback = new NavigationFeedback(stage);
		transition = new CatalogTransition(stage, catalogEndpoints, {
			createHeroReveal: reverse => createStagedDomReveal(stage, reverse),
			diagnose: reason => { if (visualTestController) stage.dataset.catalogTransitionDecision = reason; },
			captureContentGeometry: (endpoint, secondary) =>
				experience?.captureContentGeometry(endpoint.spatialElementId, secondary) ?? false,
			prepareContentParticipants: (pairs) => experience?.prepareContentParticipants(pairs),
			adoptContentParticipants: (pairs) => experience?.adoptContentParticipants(pairs),
			promoteContentParticipant: (source) => experience?.promoteContentParticipant(source) ?? false,
			geometryPoint: () => experience?.getCatalogGeometryPoint() ?? null,
			adoptGeometry: (destination) => experience?.adoptCatalogPresentation(destination) ?? false,
			beginMotion: () => experience?.beginCatalogMotion() ?? 'asynchronous',
			backgroundPrepared: () => experience?.isCatalogBackgroundPrepared() ?? false,
			// A direct visit has no remembered origin. The parent breadcrumb is
			// a candidate only. The mounted hero still has to present the same id.
			isHeroDestination: (id, url) => {
				const parent = activeElement?.breadcrumbs?.at(-2)?.href;
				return Boolean(activeElement?.id === id && detailEnvironment && parent &&
					new URL(parent, location.href).pathname === url.pathname);
			},
			getHeroEndpoint: id => experience?.getHeroEndpoint(id),
			startHeroApproach: (id, history) => experience?.startHeroApproach(id, history) ?? false,
			advanceHeroApproach: progress => experience?.advanceHeroApproach(progress),
			splitModelVisible,
			captureGeometry: (source, spatialHero) => experience?.captureGeometry(source, spatialHero) ?? false,
			prepareDestination: (destination) =>
				experience?.prepareGeometryDestination(destination) ?? false,
			setGeometryProgress: (progress) => experience?.setCatalogGeometryProgress(progress),
			flushFrame: () => {
				if (stage.dataset.catalogTransition === 'animating') navigationFeedback?.end();
				experience?.flushCatalogFrame();
			},
			finishGeometry: () => {
				try {
					experience?.finishCatalogGeometry();
				} finally {
					if (pageBindingConsumed) releasePageBinding?.();
				}
			},
			setPresentation: (presentation) => experience?.setCatalogTransitionPresentation(presentation),
			resolveSurface: (element) => experience?.resolvePanelSurface(element) ?? element,
			captureSurface: (element) => experience!.capturePanelSurface(element),
			captureElement: (element) => experience?.capturePanelElement(element)
		});

		let disposed = false;
		setZoomFocusState(restingZoomFocus);

		const init = async () => {
			await tick();
			if (disposed) return;
			if (!await hasUsableWebGPU()) {
				stageState = 'fallback';
				showStatus = false;
				return;
			}

			if (disposed) return;
			const [{ StageExperience }, navigationModule] = await Promise.all([
				import('@spatial-elements/core/stage/StageExperience'),
				import('../catalog/stagedCatalogNavigation.js')
			]);
			startStagedCatalogNavigation = navigationModule.startStagedCatalogNavigation;
			if (disposed) return;
			virtualScroll?.start();
			const panels = getPanelTargets();
			const viewport = getViewportTarget();
			const instance = new StageExperience(stage, {
				detailMedia,
				readLayoutMetrics: (mode) => layoutMetrics?.read(mode),
				deviceOrientation,
				renderSettings,
				dracoDecoderPath,
				catalog: Boolean(catalog),
				heroIsPresented: detailModelVisible,
				background,
				pageBackground: resolvedPageBackground,
				hdr,
				detailEnvironment,
				spatialElementId: activeElement?.id,
				glb,
				lodPair,
				modelSequence: sequenceOptions(),
				model,
				camera,
				interactionTheme,
				panels,
				viewport,
				enableSpaceMouse: spaceMouseEnabled,
				onSpaceMouseStateChange: (state) => {
					if (disposed) return;
					if (state === 'connected') rememberSpaceMouseConnection();
					if (state === 'permission-required' || state === 'unavailable') {
						// A failed attempt must not keep reconnecting on every route change.
						spaceMouseEnabled = false;
						instance.setSpaceMouseEnabled(false);
					}
					spaceMouseState = state;
				},
				onDeviceLost: () => {
					if (disposed || experience !== instance) return;
					fullscreenController?.setFullscreen(false);
					navigationFeedback?.end();
					navigationGeneration += 1;
					earlyTransition?.cancel('error');
					transition?.cancel();
					experience = null;
					try {
						instance.dispose();
					} finally {
						setZoomFocusState(restingZoomFocus);
						isEnhanced = false;
						isFallback = true;
						virtualScroll?.destroy();
						stageState = 'fallback';
						showStatus = false;
					}
				},
				onZoomFocusChange: (focusState) => {
					setZoomFocusState(focusState);
				},
				onModelSequenceChange: (key, state) => { modelSequenceState = { key, state }; }
			});
			instance.onHeroJourney = (id, finished) => id ? heroNavigation.start(id) : heroNavigation.end(!!finished);
			experience = instance;
			await instance.init();

			if (disposed || experience !== instance) {
				instance.dispose();
				if (experience === instance) experience = null;
				return;
			}

			// Paint the prepared scene before posters and fallback surfaces start fading.
			instance.flushCatalogFrame();
			isPageReady = true;
			isEnhanced = true;
			isFallback = false;
			showStatus = false;
			stageState = 'enhanced';
			registerSpatialElements();
			if (catalog) void instance.setCatalogSpatialElements(catalog.brandId, catalogSpatialElements);

			if (isStageVisualTestMode()) {
				visualTestController = createVisualTestController();
				window.__stageVisualTest = visualTestController;
			}
		};

		initialized = init().catch((error: unknown) => {
			if (disposed) return;
			console.error(error);
			experience?.dispose();
			experience = null;
			status = error instanceof Error ? error.message : 'Unable to initialize WebGPU stage';
			virtualScroll?.destroy();
			isEnhanced = false;
			isFallback = true;
			stageState = 'fallback';
			setZoomFocusState(restingZoomFocus);
			showStatus = false;
		});

		return () => {
			window.clearTimeout(statusTimer);
			layoutMetrics?.destroy();
			layoutMetrics = undefined;
			fullscreenController?.dispose();
			fullscreenController = undefined;
			virtualScroll?.destroy();
			virtualScroll = undefined;
			destroyed = true;
			releasePageBinding?.();
			navigationGeneration += 1;
			navigationFeedback?.end();
			earlyTransition?.cancel('destroyed');
			interruptedPresentation?.cancel(); interruptedPresentation = undefined;
			summaryTransfer?.cancel(); summaryTransfer = undefined;
			transition?.dispose();
			document.documentElement.classList.remove('stage-route');
			document.body.classList.remove('stage-route');
			disposed = true;
			const retiring = experience;
			html.releaseStage(() => retiring?.dispose());
			experience = null;
			setZoomFocusState(restingZoomFocus);
			if (window.__stageVisualTest === visualTestController) {
				delete window.__stageVisualTest;
			}
		};
	});

	$effect(() => { experience?.setDetailMedia(detailMedia); });
	$effect(() => {
		void resolvedPageBackground; void background; void isEnhanced;
		Object.values(interactionTheme ?? {});
		scheduleAppearanceUpdate();
	});
	onMount(() => observePanelShadowStyles(stage, scheduleAppearanceUpdate));
	let appearanceUpdatePending = false;
	function scheduleAppearanceUpdate() {
		if (appearanceUpdatePending) return;
		appearanceUpdatePending = true;
		void tick().then(() => {
			appearanceUpdatePending = false;
			if (!destroyed && isEnhanced) experience?.updateAppearance({
				pageBackground: resolvedPageBackground, background, interactionTheme, panels: getPanelTargets()
			});
		});
	}
	$effect(() => {
		const spatialElements = catalogSpatialElements;
		if (experience && catalog && isEnhanced) {
			registerSpatialElements();
			void experience.setCatalogSpatialElements(catalog.brandId, spatialElements);
		}
	});
	function registerSpatialElements() {
		if (!catalog || !experience) return;
		for (const spatialElement of catalogSpatialElements) {
			if (hasSpatialElementScene(spatialElement))
				experience.spatialElements.setManifest(
					createStageSpatialElementAssetManifest(
						catalog.brandId,
						spatialElement.id,
						getSpatialElementScene(spatialElement)
					)
				);
		}
		if (catalog.spatialElementId && catalog.spatialElementStage) {
			experience.spatialElements.setManifest(
				createStageSpatialElementAssetManifest(
					catalog.brandId,
					catalog.spatialElementId,
					catalog.spatialElementStage
				)
			);
		}
	}

	let sceneLink: HTMLAnchorElement | undefined;
	let heroPair: { from: string; to: string; id: string; inward: boolean } | undefined;
	function heroRoute(from: URL, to: URL, type: string, anchor?: HTMLAnchorElement) {
		if (!heroRegistration || to.hash || from.origin !== to.origin || from.pathname === to.pathname) return;
		if (anchor?.hasAttribute('data-hero-custom')) {
			const target = linkedHero(heroRegistration.read(), heroRegistration.destinations?.(), from, to);
			return { index: Number(anchor.dataset.heroLink), destination: anchor.dataset.heroTarget ?? target?.scene.id, inward: false };
		}
		// Retrace the actual picked placement even if the return page has no
		// corresponding link. Forward repeats the original direction.
		if (type === 'popstate' && heroPair) {
			if (heroPair.from === to.href && heroPair.to === from.href)
				return { id: heroPair.id, inward: !heroPair.inward };
			if (heroPair.to === to.href && heroPair.from === from.href)
				return { id: heroPair.id, inward: heroPair.inward };
		}
		const target = linkedHero(heroRegistration.read(), heroRegistration.destinations?.(), from, to);
		if (target) return { id: target.id, destination: target.scene.id, inward: target.inward };
	}
	let sceneOrigin: { listing: string; hero: string; occurrence: string } | undefined;
	function interruptNavigation() {
		html.cancelPending();
		portals.cancel();
		heroNavigation.end(false);
		experience?.cancelHeroJourney();
		experience?.cancelScenePreview();
		sceneLink = undefined;
		earlyTransition?.cancel('cancelled');
		interruptedPresentation?.cancel(); interruptedPresentation = undefined;
		navigationFeedback?.end();
		navigationGeneration += 1;
		reuseCatalogPage = false;
		transition?.cancel();
		if (pageBindingConsumed) releasePageBinding?.();
	}

	function interruptCommittedNavigation(reason: EarlyNavigationCancelReason) {
		if (!earlyTransition) return false;
		// The destination owns the route already. Release only the visual source;
		// restoreNavigation must keep its generation and finish updatePage normally.
		interruptedPresentation = earlyTransition.cancelCommitted(reason);
		navigationFeedback?.end();
		if (pageBindingConsumed) releasePageBinding?.();
		return true;
	}

	function supersedeNavigation(destination: URL) {
		html.cancelPending();
		portals.cancel();
		heroNavigation.end(false);
		experience?.cancelHeroJourney();
		experience?.cancelScenePreview();
		sceneLink = undefined;
		if (earlyTransition?.destination !== destination.href) earlyTransition?.cancel('superseded');
		interruptedPresentation?.cancel(); interruptedPresentation = undefined;
		summaryTransfer?.cancel(); summaryTransfer = undefined;
		navigationFeedback?.end();
		navigationGeneration += 1;
		transition?.supersede(destination);
		if (pageBindingConsumed) releasePageBinding?.();
	}

	let navigationTimings = { dataReady: 0, captured: 0, restoring: 0, bound: 0 };
	function startEarlyNavigation(source: URL, target: URL, clickTime: number) {
		recordNavigationPage(source);
		// The opt-in is temporary while production frame/ownership gates are verified.
		if (visualTestController) stage.dataset.catalogStagedDecision = `gate:${isEnhanced}:${Boolean(experience)}:${Boolean(presentationHost)}`;
		if (!new URL(location.href).searchParams.has('stagedNavigation') || !isEnhanced || !experience || !presentationHost) return;
		const metrics = layoutMetrics?.read();
		if (!metrics) return;
		earlyTransition?.cancel('superseded');
		const candidate = startStagedCatalogNavigation?.({ root: stage, source, target, clickTime, endpoints: catalogEndpoints,
			host: presentationHost, experience, metrics, items: catalogSpatialElements, diagnostics: Boolean(visualTestController),
			onFinish() {
				if (earlyTransition) lastEarlyTimings = earlyTransition.timings;
				earlyTransition = undefined;
				navigationFeedback?.end();
			}
		});
		earlyTransition = candidate;
		return candidate?.handle;
	}
	function captureNavigation(navigation: OnNavigate, anchor?: HTMLAnchorElement, portal = false): Promise<void> | undefined {
		try {
			if (navigation.from && !destroyed) recordNavigationPage(navigation.from.url);
			navigationTimings = { dataReady: performance.now(), captured: 0, restoring: 0, bound: 0 };
			const generation = ++navigationGeneration;
			if (earlyTransition?.phase === 'held' && navigation.to?.url.href === earlyTransition.destination) {
				earlyTransition.commit();
				reuseCatalogPage = false;
				navigationTimings.captured = performance.now();
				experience?.releasePage();
				setZoomFocusState(restingZoomFocus);
				return;
			}
			// Snapshot the still-mounted source synchronously. Waiting for feedback to
			// paint here would hold Kit after its URL update but before its DOM commit.
			// Feedback stays nonblocking; destination/GPU preparation follows commit.
			if (destroyed || generation !== navigationGeneration) return;
			summaryTransfer?.cancel();
			const source = sceneLink;
			sceneLink = undefined;
			const from = navigation.from?.url;
			const to = navigation.to?.url;
			// The history entry retains the full URL. A breadcrumb may omit a
			// listing's search or fragment, so still require the same path and
			// let the concrete occurrence and physical scene guard the handoff.
			const history = navigation.type === 'popstate';
			const back = sceneOrigin && from && to &&
				new URL(sceneOrigin.hero).pathname === from.pathname &&
				((history && sceneOrigin.listing === to.href) ||
				 (navigation.type === 'link' && new URL(sceneOrigin.listing).pathname === to.pathname))
				? sceneOrigin : undefined;
			const shellReturn = !history && !to?.hash && Boolean(heroRegistration?.read().sceneId) &&
				anchor?.closest('.breadcrumbs, [data-spatial-shell-menu]');
			const occurrence = source?.dataset.sceneSource;
			const forward = occurrence && from && to && source?.href === to.href && navigation.type === 'link'
				? { listing: from.href, hero: to.href, occurrence }
				: history && sceneOrigin?.listing === from?.href && sceneOrigin?.hero === to?.href ? sceneOrigin : undefined;
			// A placement override still belongs to the native link. Only retain
			// an open hero for a local route change, never for a fragment.
			const custom = anchor?.hasAttribute('data-hero-custom');
			const route = from && to && heroRoute(from, to, navigation.type, anchor);
			let travelling: string | undefined;
			if (from && to && route) {
				travelling = experience?.captureHeroJourney(route.index, route.id, route.destination, route.inward);
				if (!travelling) experience?.cancelHeroJourney();
				else if (!history) heroPair = { from: from.href, to: to.href, id: travelling, inward: route.inward };
			}
			if (portal || custom || travelling ||
				(experience && ((forward && experience.captureScenePreview(forward.occurrence)) ||
				((back || shellReturn) && experience.captureSceneReturn(history ? back?.occurrence : undefined))))) {
				if (forward) sceneOrigin = forward;
				reuseCatalogPage = false;
				transition?.cancel();
				experience?.releasePage();
				setZoomFocusState(restingZoomFocus);
				navigationTimings.captured = performance.now();
				return portal ? undefined : experience?.firstJourneyPaint;
			}
			const hero = Boolean(navigation.from && navigation.to &&
				transition?.isHeroJourney(navigation.from.url, navigation.to.url, navigation.type, anchor?.hasAttribute('data-hero-link')));
			summaryTransfer = !hero && navigation.from && navigation.to && presentationHost
				? prepareCatalogSummaryTransfer({ from: navigation.from.url, to: navigation.to.url,
					type: navigation.type, endpoints: catalogEndpoints, host: presentationHost }) : undefined;
			reuseCatalogPage = Boolean(
				navigation.from &&
				navigation.to &&
				transition?.capture(navigation.from.url, navigation.to.url, navigation.type, hero)
			);
			navigationTimings.captured = performance.now();
			if (reuseCatalogPage) {
				summaryTransfer?.cancel(); summaryTransfer = undefined;
				retainedPageSignature = pageSignature();
				return;
			}
			summaryTransfer?.hold();
			experience?.releasePage();
			setZoomFocusState(restingZoomFocus);
			return transition?.firstHeroPaint;
		} finally {
			if (!reuseCatalogPage) isPageReady = false;
			// Leaving fullscreen refits the live camera and restores source DOM/scroll.
			// Retain its visible pose and release page bindings before that mutation.
			fullscreenController?.setFullscreen(false);
		}
	}

	async function settleInterruptedPresentation(generation: number, rebind = false) {
		const pending = interruptedPresentation;
		if (!pending) return;
		await pending.finished;
		if (interruptedPresentation === pending) interruptedPresentation = undefined;
		if (destroyed || generation !== navigationGeneration || !rebind) return;
		experience?.updateAppearance({ pageBackground: resolvedPageBackground, background, interactionTheme, panels: getPanelTargets() });
		window.dispatchEvent(new Event(STAGE_PANEL_LAYOUT_EVENT));
		experience?.flushCatalogFrame();
	}

	function recordNavigationPage(url: URL) {
		const current = catalog;
		const items = catalogSpatialElements;
		catalogEndpoints.navigation.record(url,
			current?.spatialElementId ? { kind: 'detail', brandId: current.brandId, spatialElementId: current.spatialElementId } :
			current && items.length ? { kind: 'content', brandId: current.brandId, elements: items.map(item => item.id) } : { kind: 'ordinary' },
			current ? items.map(item => ({ brandId: current.brandId, spatialElementId: item.id, href: item.href })) : []);
	}

	async function restoreNavigation() {
		navigationTimings.restoring = performance.now();
		const generation = navigationGeneration;
		await tick();
		if (destroyed || generation !== navigationGeneration) return;
		recordNavigationPage(new URL(location.href));
		if (!heroRegistration) {
			experience?.cancelScenePreview(true);
			experience?.cancelHeroJourney();
		}
		// Preserve the real Svelte instance before page binding measures the new
		// summary. This also applies when GPU motion is disabled or declined.
		const transferredSlot = summaryTransfer?.adopt(); summaryTransfer = undefined;
		if (transferredSlot) {
			await tick();
			if (destroyed || generation !== navigationGeneration) return;
			transferredSlot.dispatchEvent(new Event('spatial-summary-measure'));
			await tick();
		}
		await initialized;
		await tick();
		if (destroyed || generation !== navigationGeneration || !experience) return;
		try {
			if (reuseCatalogPage) {
				reuseCatalogPage = false;
				if (retainedPageSignature === pageSignature()) {
					await transition?.play();
					return;
				}
				isPageReady = false;
				transition?.cancel();
			}
			if (nextPageBinding) {
				const pending = nextPageBinding;
				nextPageBinding = undefined;
				pageBindingConsumed = true;
				await pending;
				if (destroyed || generation !== navigationGeneration) return;
			}
			if (interruptedPresentation) await settleInterruptedPresentation(generation);
			if (destroyed || generation !== navigationGeneration) return;
			registerSpatialElements();
			const catalogReady = catalog
				? experience.setCatalogSpatialElements(catalog.brandId, catalogSpatialElements)
				: undefined;
			await experience.updatePage({
				renderSettings,
				catalog: Boolean(catalog),
				heroIsPresented: detailModelVisible,
				deferDetailPreparation: !detailModelVisible(),
				background,
				pageBackground: resolvedPageBackground,
				hdr,
				detailEnvironment,
				spatialElementId: activeElement?.id,
				glb,
				lodPair,
				modelSequence: sequenceOptions(),
				model,
				camera,
				interactionTheme,
				panels: getPanelTargets(),
				viewport: getViewportTarget()
			});
			if (destroyed || generation !== navigationGeneration) return;
			if (interruptedPresentation) await settleInterruptedPresentation(generation, true);
			if (destroyed || generation !== navigationGeneration) return;
			// Related cards need their destination projection even on a detail page.
			if (experience.getSpatialCapture() && (!catalog?.spatialElementId || experience.returnDestinationReady)) {
				await Promise.race([
					// A warm hero says nothing about readiness of a card on the same page.
					experience.returnDestinationReady ?? catalogReady,
					new Promise<void>((resolve) => setTimeout(resolve, 500))
				]);
				if (destroyed || generation !== navigationGeneration) return;
			}
			isPageReady = true;
			isEnhanced = true;
			isFallback = false;
			stageState = 'enhanced';
			navigationTimings.bound = performance.now();
			if (earlyTransition?.phase === 'held') {
				await earlyTransition.reveal(() => experience?.updateAppearance({
					pageBackground: resolvedPageBackground, background, interactionTheme, panels: getPanelTargets()
				}));
			} else await transition?.play();
			if (interruptedPresentation) await settleInterruptedPresentation(generation, true);
		} catch (error) {
			if (destroyed || generation !== navigationGeneration) return;
			interruptedPresentation?.cancel(); interruptedPresentation = undefined;
			transition?.cancel();
			earlyTransition?.cancel('error');
			try {
				experience.discardFailedPage();
			} catch (cleanupError) {
				// Even a GPU cleanup failure must reveal the semantic fallback page.
				console.error('Unable to release failed catalog presentation', cleanupError);
			}
			console.error('Unable to bind catalog presentation', error);
			setZoomFocusState(restingZoomFocus);
			isEnhanced = false;
			isFallback = true;
			stageState = 'fallback';
		} finally {
			if (generation === navigationGeneration) navigationFeedback?.end();
		}
	}

	function setZoomFocusState(focusState: StageZoomFocusState) {
		const clampedFocus = clampFinite(focusState.focus, 0);
		const minimapFocus = clampFinite(focusState.minimapFocus, 0);
		const domOpacity = clampFinite(focusState.uiOpacity, 1);

		domLayerOpacity = domOpacity;
		domLayerHidden = domOpacity <= 0.001;
		zoomFocusState = {
			focus: clampedFocus,
			uiFocus: clampFinite(focusState.uiFocus, 0),
			uiOpacity: domOpacity,
			minimapFocus
		};
		// Focus diagnostics remain in data attributes. Do not publish unused inherited
		// CSS variables here: updating them invalidates styles throughout the page.
	}

	// Keep the changing zoom alpha local to its surfaces. Inheriting it from
	// the Stage invalidates styles throughout the document on every zoom step.
	$effect(() => {
		const opacity = domLayerOpacity;
		if (!stage) return;
		for (const surface of stage.querySelectorAll<HTMLElement>('[data-stage-dom-content]')) {
			if (opacity === 1) surface.style.removeProperty('--spatial-zoom-alpha');
			else surface.style.setProperty('--spatial-zoom-alpha', String(opacity));
		}
	});

	function createVisualTestController(): StageVisualTestController {
		const settle = async (frames = 12) => {
			experience?.advanceVisualTestFrames(frames);
			await Promise.resolve();
		};

		const setView = async (view: StageVisualTestView, frames = 18) => {
			experience?.setVisualTestView(view);
			await settle(frames);
		};
		const setSpaceMouseZoom = async (zoom: number) => {
			experience?.setVisualTestSpaceMouseZoom(zoom);
			await settle(120);
		};
		const driveSpaceMouseZoom = async (zoom: number, frames = 60) => {
			experience?.driveVisualTestSpaceMouseZoom(zoom, frames);
			await Promise.resolve();
		};
		const stopSpaceMouse = async () => {
			experience?.stopVisualTestSpaceMouseMotion();
			await settle(120);
		};

		return {
			loseDevice: () => experience?.loseDeviceForTest(),
			getCarouselStats: () => experience?.getCarouselStats() ?? null,
			getCatalogStats: () => experience?.assets.getStats() ?? null,
			getRenderActivity: () => experience?.getVisualTestRenderActivity() ?? null,
			getCatalogEndpoints: () => catalogEndpoints.getSnapshot(),
			getCatalogOwnership: () => transition?.getOwnership() ?? null,
			getNavigationTimings: () => ({ ...navigationTimings, early: earlyTransition?.timings ?? lastEarlyTimings }),
			captureHeroPresentation: () => experience?.captureHeroPresentation() ?? false,
			getSpatialCapture: () => experience?.getSpatialCapture() ?? null,
			getDetailProjection: kind => experience?.getVisualTestDetailProjection(kind) ?? null,
			getDetailPose: () => experience?.getVisualTestDetailPose(),
			getInspection: () => experience?.getVisualTestInspection() ?? null,
			getSequence: () => experience?.getVisualTestSequence(),
			getOutlinePose: () => experience?.getVisualTestOutlinePose() ?? null,
			releaseSpatialCapture: () => experience?.releaseSpatialCapture(),
			registerCatalogEndpoint: (address, element) => catalogEndpoints.register(address, element),
			getCatalogPresentation: () => experience?.getCatalogPresentation() ?? null,
			holdNextPageBinding: () => {
				releasePageBinding?.();
				pageBindingConsumed = false;
				nextPageBinding = new Promise<void>((resolve) => {
					releasePageBinding = () => {
						nextPageBinding = undefined;
						pageBindingConsumed = false;
						releasePageBinding = undefined;
						resolve();
					};
				});
			},
			releasePageBinding: () => releasePageBinding?.(),
			setView,
			setSpaceMouseZoom,
			driveSpaceMouseZoom,
			stopSpaceMouse,
			getMinimapRect: () => experience?.getVisualTestMinimapRect() ?? null,
			getPanelRect: (frame) => experience?.getVisualTestPanelRect(frame) ?? null,
			getModelRect: () => experience?.getVisualTestModelRect() ?? null,
			getMinimapModelRect: () => experience?.getVisualTestMinimapModelRect() ?? null,
			getMinimapViewportRect: () => experience?.getVisualTestMinimapViewportRect() ?? null,
			getMinimapOrientation: () => experience?.getVisualTestMinimapOrientation() ?? null,
			getMinimapRenderStats: () =>
				experience?.getVisualTestMinimapRenderStats() ?? {
					overlayCapturePasses: 0,
					modelScale: 0,
					viewportRingVisible: false,
					viewportRingOpacity: 0,
					depthNear: 0,
					depthFar: 0,
					viewportRingInForeground: false
				},
			getRenderTargetStats: () =>
				experience?.getVisualTestRenderTargetStats() ?? {
					pixelRatio: 0,
					renderSettings: resolveStageRenderSettings(renderSettings),
					liveTargets: 0,
					targets: [],
					canvases: [],
					creations: 0,
					resizes: 0,
					warmups: 0,
					inactiveScrollWarmups: 0,
					backgroundOutput: {
						requested: false, initialized: false, mode: 'legacy', held: false,
						targetTextureId: null, implicitBackgroundTarget: null,
						catalogProfile: null, catalogProfileCurrent: false
					},
					activeScale: 0
				},
			previewEnvironmentMode: (mode: 'keep' | 'background' | 'isolate') => experience?.previewEnvironmentMode(mode),
			setHeroOrbit: (...pose) => experience?.setVisualTestHeroOrbit(...pose),
			getVisibilityStats: () =>
				experience?.getVisualTestVisibilityStats() ?? {
					stageViewportVisible: false,
					visiblePanels: 0,
					visibleMinimaps: 0,
					stageModelRenderPasses: 0,
					panelBlurRenderPasses: 0,
					panelSceneRenderPasses: 0,
					minimapSceneRenderPasses: 0
				},
			reset: () => setView({ zoom: 0 }),
			settle,
			getState: () => ({ ...zoomFocusState })
		};
	}

	function clampFinite(value: number, fallback: number) {
		return Number.isFinite(value) ? Math.min(Math.max(value, 0), 1) : fallback;
	}
	function getViewportTarget(): StageViewportTarget | undefined {
		const element = registeredViewport?.getElement();
		return element ? { element } : undefined;
	}

	function getPanelTargets() {
		const targets: StagePanelTarget[] = [];

		registeredPanels.forEach((panel) => {
			const frame = panel.getFrameElement();
			const content = panel.getElement();
			const surfaceElement = panel.getSurfaceElement();
			if (!frame || !content || !surfaceElement) return;

			targets.push({
				content,
				contentInset: panel.getContentInset(),
				frame,
				getMinimapDockProgress: panel.getMinimapDockProgress,
				getMinimapModelScale: panel.getMinimapModelScale,
				getMinimapModelTop: panel.getMinimapModelTop,
				getMinimapModelCenterY: panel.getMinimapModelCenterY,
				getMinimapModelLeft: panel.getMinimapModelLeft,
				getSurfaceOpacity: panel.getSurfaceOpacity,
				getVisible: panel.getVisible,
				getPresentationOpacity: panel.getPresentationOpacity,
				getMinimapSelected: panel.getMinimapSelected,
				getFocusAnchor: panel.getFocusAnchor,
				updateNativeLayout: panel.updateNativeLayout,
				nativeContent: panel.getNativeContent?.() ?? false,
				minimap: panel.getMinimapOptions(),
				options: panel.getSurface() === 'glass' ? withSharedPanelShadow(surfaceElement, panel.getOptions()) : panel.getOptions(),
				surface: panel.getSurface(),
				surfaceElement,
				pointerReactive: panel.getPointerReactive(),
				focusReactive: panel.getFocusReactive?.() ?? true
			});
		});

		return targets;
	}
</script>

{#if catalog}
	<!-- Activate history/focus subscriptions once the controller has started. -->
	<ScrollNavigationBridge
		getStage={() => stage}
		controller={isEnhanced ? virtualScroll : undefined}
		onEarlyStart={startEarlyNavigation}
		onStart={(navigation, anchor) => {
			if (!isEnhanced) return;
			if (navigation) sceneLink = anchor?.hasAttribute('data-scene-source') ? anchor : undefined;
			experience?.cancelHeroHighlight();
			if (navigation?.from && navigation.to) {
				const { from, to, type } = navigation;
				const htmlFlight = html.begin(navigation, anchor, experience, stage);
				if (htmlFlight ||
					portals.begin({ from: from.url, to: to.url, type }, stage)) {
					if (htmlFlight || portals.reserved) reserveNavigation(navigation, htmlFlight ? 'html' : 'portal');
					navigationFeedback?.end();
					transition?.cancel();
					return;
				}
				const custom = anchor?.hasAttribute('data-hero-custom');
				if (heroNavigation.begin(from.url, to.url, !!heroRoute(from.url, to.url, type, anchor)))
					reserveNavigation(navigation, 'hero');
				const route = heroRoute(from.url, to.url, type, anchor);
				if (route && experience?.rememberHeroPick(route.index, route.id)) {
					const generation = navigationGeneration;
					void navigation.complete.catch(() => {
						if (generation === navigationGeneration) experience?.cancelHeroJourney();
					});
					return;
				}
				recordNavigationPage(from.url);
				if (!custom) transition?.startHero(from.url, to.url, type, anchor?.hasAttribute('data-hero-link'));
			}
			navigationFeedback?.begin();
		}}
		handlesNavigation={(navigation) =>
			navigation.from?.url.origin === navigation.to?.url.origin && !html.capture(navigation, stage, experience) &&
			!!navigation.to && (retainsStage?.(navigation.to.url, navigation.to.route.id) ?? true)}
		onCapture={(navigation, anchor) => {
			const { from, to, type } = navigation;
			if (!from || !to) return captureNavigation(navigation, anchor);
			if (portals.capture(stage, experience ?? undefined, navigation.complete)) {
				captureNavigation(navigation, anchor, true);
				return;
			}
			return heroNavigation.capture(to.url, !!heroRoute(from.url, to.url, type, anchor),
				() => captureNavigation(navigation, anchor));
		}}
		onSupersede={supersedeNavigation}
		onInterrupt={interruptNavigation}
		onInterruptCommitted={interruptCommittedNavigation}
		onRestored={async () => {
			const generation = navigationGeneration;
			await restoreNavigation();
			if (!destroyed && generation === navigationGeneration) portals.restore();
		}}
	/>
{/if}

{#if diagnostics && sample}
	<aside class="stage-meter" aria-label="Spatial Elements diagnostics" data-stage-diagnostics>
		<strong>{idle ? 'Idle' : sample.reason}{sample.frameMs && !idle ? ' · ' + (1000 / sample.frameMs).toFixed(0) + ' fps · ' + sample.frameMs.toFixed(1) + ' ms' : ''}</strong>
		<span>CPU {sample.cpuMs.toFixed(1)} ms · GPU {sample.gpuMs == null ? '—' : sample.gpuMs.toFixed(1) + ' ms'}</span>
		<span>{sample.drawCalls} draws · {sample.triangles.toLocaleString('en')} triangles</span>
		<span>Assets ≈ {(sample.residentBytes / 1048576).toFixed(1)} MiB · {sample.cached} cached · {sample.pending} loading</span>
		<span>First draw {sample.firstFrameMs.toFixed(0)} ms{sample.lastLoadMs == null ? '' : ' · Last asset ' + sample.lastLoadMs.toFixed(0) + ' ms'}</span>
		{#if sample.levels.length}
			<span>{sample.shadows} shadow lights · {sample.levels.join(' · ')}</span>
		{/if}
	</aside>
{/if}

<div
	bind:this={stage}
	style:--stage-page-background={resolvedPageBackground}
	style:--spatial-surface-ink={surfaceInk}
	class="stage"
	class:stage-enhanced={isEnhanced}
	class:stage-fallback={isFallback}
	data-stage-state={stageState}
	data-stage-page-ready={isEnhanced && isPageReady ? '' : undefined}
	data-stage-focus={zoomFocusState.focus.toFixed(3)}
	data-stage-ui-focus={zoomFocusState.uiFocus.toFixed(3)}
	data-stage-minimap-focus={zoomFocusState.minimapFocus.toFixed(3)}
	data-stage-dom-opacity={zoomFocusState.uiOpacity.toFixed(3)}
	aria-label={ariaLabel}
>
	<div bind:this={virtualScrollSpacer} class="stage-virtual-scroll-spacer" aria-hidden="true"></div>

	<div class="stage-virtual-viewport" inert={fullscreen}>
		<div
			bind:this={domLayer}
			class="stage-dom-layer"
			class:stage-dom-hidden={domLayerHidden}
			aria-hidden={domLayerHidden}
		>
			{@render children?.()}
		</div>
	</div>

	{#if showStatus}
		<div class="stage-status">{status}</div>
	{/if}
</div>

<style>
	:global([data-portal-copy]), :global([data-portal-copy] *),
	:global([data-portal-flight]), :global([data-portal-flight] *) {
		pointer-events: none !important;
	}
	/* Suppress incoming content even on the first frame of the route swap.
	   The portal timeline overrides this opacity only near arrival. */
	:global(html[data-spatial-portal] .stage-dom-layer [data-spatial-hero-placeholder] ~ *) {
		opacity: 0;
	}
	/* Keep the destination measurable while the inert source holds the frame. */
	:global(html[data-spatial-portal] [data-spatial-hero]:not([data-portal-copy],[data-portal-room],[data-portal-destination])) {
		opacity: 0 !important;
	}
	/* At exact zero Chromium culls the destination, deferring raster and
	   shader compilation to each individual reveal. Prime it over the
	   frozen source at less than one alpha step, then scrub from zero. */
	:global(html[data-portal-direction="forward"] [data-spatial-hero]:not([data-portal-copy],[data-portal-room],[data-portal-destination])) {
		opacity: 0.003 !important;
		z-index: 23 !important;
	}
	:global([data-spatial-hero][data-portal-copy]) {
		z-index: 21 !important;
		background: transparent !important;
	}
	:global([data-spatial-hero][data-portal-destination]) {
		overflow: visible !important;
		background: transparent !important;
	}
	:global([data-spatial-hero][data-portal-copy][data-portal-room]) {
		z-index: 19 !important;
	}
	:global([data-portal-room] > .scene > canvas.loaded) {
		opacity: var(--portal-bezel, 1) !important;
	}
	:global([data-portal-destination] > .copy),
	:global([data-portal-destination] > .scan),
	:global([data-portal-destination] > .scroll),
	:global([data-portal-destination] > .scene > [data-portal-tint]),
	:global([data-portal-destination] > .scene > [data-portal-reveal=""]) {
		opacity: var(--portal-reveal, var(--portal-amount, 0)) !important;
	}
	.stage-meter {
		position: fixed; bottom: 1rem; left: 1rem; z-index: 2147483646;
		display: grid; gap: .15rem; max-width: min(27rem, 90vw);
		padding: .75rem 1rem; border-radius: .5rem; pointer-events: none;
		color: #f5fafc; background: #10191ef0; font: 12px/1.45 ui-monospace, monospace;
		overflow-wrap: anywhere;
	}
	.stage-meter strong { color: #87e9cd; }
	/* Apply the same document metrics before hydration; the class remains useful
	 * to hosts that do not support :has(). */
	:global(html:has(.stage)),
	:global(body:has(.stage)),
	:global(html.stage-route),
	:global(body.stage-route) {
		margin: 0;
		min-width: 100%;
		min-height: 100%;
		background: #ffffff;
	}

	:global(body:has(.stage)),
	:global(body.stage-route) {
		overflow-x: hidden;
	}

	.stage {
		position: relative;
		min-height: 100vh;
		width: 100%;
		overflow: visible;
		background: var(--stage-page-background, #ffffff);
	}

	.stage:global([data-stage-fullscreen]) {
		z-index: 2147483000;
		isolation: isolate;
	}
	.stage:global([data-stage-fullscreen]) .stage-virtual-viewport {
		visibility: hidden;
		pointer-events: none;
	}
	.stage:global([data-stage-fullscreen]) .stage-virtual-viewport :global(*) {
		visibility: hidden !important;
		pointer-events: none !important;
	}
	/* Docked document overlays live outside the virtual viewport. Scrolling
	   fullscreen must not let them cover the persistent viewer controls. */
	.stage:global([data-stage-fullscreen]) :global([data-stage-fixed-overlay]),
	.stage:global([data-stage-fullscreen]) :global([data-stage-fixed-overlay] *) {
		visibility: hidden !important;
		pointer-events: none !important;
	}

	.stage-virtual-scroll-spacer {
		display: none;
		width: 1px;
		min-height: 100vh;
		pointer-events: none;
	}

	.stage-virtual-viewport {
		position: relative;
		z-index: 3;
	}

	.stage:global(.stage-virtual-scroll-active) .stage-virtual-scroll-spacer {
		display: block;
	}
	.stage:global(.stage-virtual-scroll-active) {
		/* The shared scroll frame owns visual positioning. Native anchoring must
		 * not counteract moving/portaled panels or scrollspy typography changes. */
		overflow-anchor: none;
	}

	.stage:global(.stage-virtual-scroll-active) .stage-virtual-viewport {
		position: fixed;
		inset: 0;
		/* Clip without creating a second, programmatically scrollable container. */
		overflow: clip;
		pointer-events: none;
	}

	.stage :global(.stage-webgpu-background),
	.stage :global(.stage-webgpu-carousel-rear),
	.stage :global(.stage-webgpu-foreground) {
		position: fixed;
		inset: 0;
		display: block;
		width: 100vw;
		height: 100vh;
	}

	.stage :global(.stage-webgpu-background) {
		z-index: 0;
		touch-action: pan-y;
	}

	.stage :global(.stage-webgpu-carousel-rear) {
		z-index: 2;
		pointer-events: none;
	}

	.stage :global(.stage-webgpu-background),
	.stage :global(.stage-webgpu-carousel-rear),
	.stage :global(.stage-webgpu-foreground) {
		opacity: 0;
		transition: opacity 240ms ease;
	}

	.stage.stage-enhanced :global(.stage-webgpu-background),
	.stage.stage-enhanced :global(.stage-webgpu-carousel-rear),
	.stage.stage-enhanced :global(.stage-webgpu-foreground) {
		opacity: 1;
	}

	.stage :global(.stage-webgpu-foreground) {
		/* Keep rendered minimaps above the fixed element header (z-index 20). */
		z-index: 21;
		pointer-events: none;
	}

	.stage :global(.stage-css3d),
	.stage :global(.stage-css3d-flat) {
		z-index: 5;
	}

	.stage :global(.stage-panel-native) {
		z-index: 4;
	}

	/* Carousel surfaces must be below the rear canvas while live summaries stay above it. */
	.stage :global(.stage-carousel-surface) {
		position: fixed;
		left: 0;
		top: 0;
		z-index: 1;
		pointer-events: none;
		visibility: hidden;
	}
	.stage.stage-enhanced :global(.stage-carousel-surface) { visibility: visible; }
	.stage.stage-enhanced :global([data-carousel-surface-projected]) { visibility: hidden; }
	.stage:global([data-stage-fullscreen]) :global(.stage-carousel-surface) { visibility: hidden; }

	.stage-dom-layer {
		position: relative;
		z-index: 1;
		pointer-events: none;
	}

	.stage:global(.stage-virtual-scroll-active) .stage-dom-layer {
		position: absolute;
		top: 0;
		left: 0;
		width: 100%;
		min-height: 100vh;
		will-change: transform;
	}

	/*
	 * Fade ordinary page surfaces individually. Keeping opacity off this shared
	 * ancestor lets nested backdrop filters sample the WebGPU canvas at z-index 0.
	 */
	.stage :global([data-stage-dom-content]) {
		opacity: var(--stage-dom-opacity, var(--spatial-zoom-alpha, 1));
	}

	.stage-dom-layer.stage-dom-hidden :global([data-stage-dom-content]) {
		visibility: hidden;
		pointer-events: none !important;
	}

	.stage-dom-layer.stage-dom-hidden
		:global([data-stage-panel-fallback]:not([data-stage-panel-minimap])) {
		pointer-events: none !important;
	}

	:global(.stage.stage-enhanced [data-stage-panel-fallback][data-stage-panel-bound]:not([data-stage-panel-native-content])) {
		visibility: hidden !important;
		opacity: 0 !important;
		pointer-events: none !important;
	}

	:global(.stage.stage-enhanced [data-stage-panel-native-content][data-stage-panel-bound][data-stage-panel-surface='glass'] > .stage-panel-surface::before),
	:global(.stage.stage-enhanced [data-stage-panel-native-content][data-stage-panel-bound][data-stage-panel-surface='glass'] > .stage-panel-surface::after) {
		display: none;
	}

	/* A failed binding may leave pixels in either canvas; the poster owns fallback paint. */
	.stage.stage-fallback :global(.stage-webgpu-background),
	.stage.stage-fallback :global(.stage-webgpu-carousel-rear),
	.stage.stage-fallback :global(.stage-webgpu-foreground) {
		visibility: hidden !important;
		pointer-events: none !important;
	}

	.stage-status {
		position: fixed;
		left: 16px;
		bottom: 16px;
		z-index: 3;
		max-width: min(420px, calc(100vw - 32px));
		padding: 8px 10px;
		border: 1px solid rgb(255 255 255 / 0.18);
		border-radius: 6px;
		color: #f5f7fb;
		background: rgb(5 6 9 / 0.72);
		font:
			13px/1.35 system-ui,
			sans-serif;
	}

	@media (prefers-reduced-motion: reduce) {
		.stage :global(.stage-webgpu-background),
		.stage :global(.stage-webgpu-carousel-rear),
		.stage :global(.stage-webgpu-foreground) {
			transition: none;
		}
	}
</style>
