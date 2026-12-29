import { AssemblyFocus } from './AssemblyFocus.js';
import { DetailInspection, assemblyOverview } from './DetailInspection.js';
import { ScenePreviews } from './ScenePreviews.js';
import { FrameMeter, type StageDiagnostics } from './stageDiagnostics.js';
import { HeroJourney } from './HeroJourney.js';
import { HeroPreload } from './HeroPreload.js';
import { SpatialHeroScene } from './SpatialHeroScene.js';
import type { Point } from './portalGeometry.js';
import type { SpatialHeroRegistration } from '../spatial-element/spatialHero.js';
import { DetailSectionTimeline, type DetailCameraPose } from './DetailSectionTimeline.js';
import { DetailSectionCallouts } from './DetailSectionCallouts.js';
import { DetailHeroParallax, sampleDetailHeroParallax } from './DetailHeroParallax.js';
import type { DetailSectionFrame, SpatialSectionView } from '../spatial-element/spatialSplitSection.js';
import { ZoomFilterPreparation } from './ZoomFilterPreparation.js';
import { initializeDeviceOrientationMath } from '../catalog/listDeviceOrientation.js';
import { DeviceYawFilter, screenOrientation } from '../catalog/deviceYaw.js';
import type {
	CatalogGeometryEndpoint,
	CatalogGeometryDestination
} from '../catalog/catalogGeometryRequest.js';
import { describeRenderTargets } from './renderTargetInventory.js';
import { DeviceGeometryMotion } from './DeviceGeometryMotion.js';
import { isDeviceOrientationPaused, getListDeviceYaw, getListDevicePitch, getListDeviceRoll, retainListDeviceOrientation, subscribeListDeviceYaw, pauseDeviceOrientationForScroll, holdDeviceOrientationForTransition } from '../catalog/listDeviceOrientation.js';
import { StageRenderPipeline, type DeferredScrollWarmup } from './StageRenderPipeline.js';
import { PanelPresentationController } from './PanelPresentationController.js';
import { MinimapController } from './MinimapController.js';
import { addModelLights, MODEL_ENVIRONMENT_INTENSITY } from './modelLighting.js';
import type { StagePanelRuntime } from './StagePanelRuntime.js';
import { SpatialElementInteractionController } from './SpatialElementInteractionController.js';

import { SpatialElementPresentationController } from './SpatialElementPresentationController.js';
import { PageBindingController, type CachedStageRect } from './PageBindingController.js';
import { resolveStageProfile } from './resolveStageProfile.js';
import type {
	CatalogParticipantEndpoint,
	CatalogParticipantPair
} from '../catalog/catalogJourney.js';

import { PreparationGate } from '../catalog/PreparationGate.js';
import { EnvironmentCache, type PreparedEnvironment } from '../catalog/EnvironmentCache.js';
import { CatalogPreparation, type PreparedHigh } from '../catalog/CatalogPreparation.js';
import { type TransitionMode } from '../catalog/transitionTiming.js';
import type { SpatialElementLodPair } from '../catalog/spatialElementLodPair.js';
import { LiveEnvironmentFlight } from './LiveEnvironmentFlight.js';
import { splitAmount } from './environmentVisibility.js';
import { DetailEnvironment } from './DetailEnvironment.js';
import { acquireWorld } from './SpatialEnvironmentWorld.js';
import * as THREE from 'three/webgpu';
import { sequencePreviewIsMinimap } from './sequencePresentation.js';
import { DetailStoryMotion } from './DetailStoryMotion.js';
import { ModelSequenceController } from './ModelSequenceController.js';
import { SpatialElementAssetManager } from '../catalog/assets/SpatialElementAssetManager.js';
import { SpatialElementEntityStore } from '../catalog/spatialElementAssets.js';
import { CatalogSpatialElementLayer } from '../catalog/CatalogSpatialElementLayer.js';
import {
	SpatialGeometryCapture,
	type SpatialElementProjection,
	captureSpatialElementProjection
} from '../catalog/SpatialGeometryCapture.js';
import { captureCssSurface } from '../catalog/catalogSurfaceCapture.js';
import {
	getCatalogTransitionOpacity,
	normalizeCatalogPresentation,
	RESTING_CATALOG_PRESENTATION,
	type CatalogTransitionPresentation
} from '../catalog/catalogPresentation.js';
import type { SpatialListItem } from '../spatial-element/types.js';
import type { SpatialElementScene } from '../spatial-element/spatialElementScene.js';
import { CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js';

import { uniform } from 'three/tsl';
import type { Mesh, Object3D } from 'three';
import {
	LiquidGlassPanel,
	resolveLiquidGlassPanelOptions,
	type LiquidGlassPanelOptions
} from './LiquidGlassPanel.js';

import { STAGE_PANEL_LAYOUT_EVENT, STAGE_PANEL_VISUAL_EVENT } from './panelContext.js';
import {
	DEFAULT_BACKGROUND,
	DEFAULT_INTERACTION_THEME,
	DEFAULT_PANELS,
	PANEL_CAMERA_FOV,
	PANEL_CONTENT_Z,
	ZOOM_FOCUS_NOTIFY_EPSILON
} from './stageConstants.js';
import { getStagePositionFromRect, isViewportRectVisible } from './stageDom.js';
import {
	STAGE_SCROLL_PRIORITY,
	getStageVisualScrollPosition,
	hasPendingStageScrollFrame,
	subscribeStageScrollFrame,
	type StageScrollFrame
} from './scrollFrame.js';
import {
	getCameraOrbitDirection,
	getBoxCorners,
	getPanelFocusOpacity,
	getPerspectiveDistance,
	getSequencedMinimapFocus,
	getZoomFocusDistanceRange,
	hasPanelGeometryChanged
} from './stageMath.js';
import type { SpaceMouseNavigationUpdate } from './SpaceMouseAdapter.js';
import { disposeMinimapModelMaterials } from './minimap/MinimapModel.js';

import { type CssProjectionQuad } from './minimap/MinimapProjection.js';
import type { StageMinimapState } from './minimap/MinimapState.js';
import { disposeMaterialOnly, getMeshBounds, getMeshMaterials, isMesh } from './stageSceneUtils.js';
import { isOutlineMesh } from './interactionOutline.js';
import { sectionFullscreenLayout, resolveDetailLayout, resolveZoomLayout } from '../spatial-element/responsiveLayout.js';
import type { LayoutRect } from '../spatial-element/responsiveLayout.js';
import { detailCameraFit, detailCameraFitDistance } from '../catalog/stagedDetailGeometry.js';
import type { StagedDockTargetOptions } from '../catalog/stagedDockGeometry.js';
import type { SpatialElementMediaItem } from '../spatial-element/types.js';
import type {
	BackgroundSettings,
	StageCameraSettings,
	StageExperienceOptions,
	StageInteractionTheme,
	StageMinimapOptions,
	StageModelSettings,
	StagePanelTarget,
	StageVisualTestView,
	StageZoomFocusState
} from './stageTypes.js';

export type {
	BackgroundSettings,
	StageCameraSettings,
	StageExperienceOptions,
	StageInteractionTheme,
	StageMinimapOptions,
	StageModelSettings,
	StagePanelSurface,
	StagePanelTarget,
	StageRenderSettings,
	StageVisualTestView,
	StageViewportTarget,
	StageZoomFocusState
} from './stageTypes.js';

const SCROLL_SETTLE_DELAY = 120;

const VIEWPORT_CULL_MARGIN = 96;

/** Shared spatial state for both WebGPU glass and DOM-backed panel surfaces. */

/**
 * Coordinates the WebGPU element scene, glass panels, accessible CSS3D content,
 * pointer interaction, camera controls, and optional element minimaps.
 *
 * Rendering helpers and deterministic calculations live in focused modules; this
 * class remains the public lifecycle facade consumed by the Svelte component.
 */
export class StageExperience {
	private spatialHero?: SpatialHeroScene;
	private readonly previews = new ScenePreviews(
		registration => new SpatialHeroScene(registration, () => this.scheduleRender(), this.assets,
			this.environments, this.interactionTheme, this.deviceOrientationEnabled, this.isDarkRoom),
		() => this.scheduleRender()
	);
	registerScenePreview(registration: SpatialHeroRegistration) { return this.previews.register(registration); }
	captureScenePreview(occurrence: string) { return this.previews.capture(occurrence); }
	captureSceneReturn(occurrence?: string) {
		if (!this.spatialHero || !this.previews.captureReturn(this.spatialHero, occurrence)) return false;
		this.spatialHero = undefined;
		return true;
	}
	cancelScenePreview(keepReturn = false) { this.previews.cancel(keepReturn); }
	private readonly heroPreload = new HeroPreload();
	prefetchHero(config: ReturnType<SpatialHeroRegistration['read']>, parked?: NonNullable<ReturnType<HeroJourney['close']>>) {
		if (this.disposed || !this.spatialHero || this.journey) return parked?.hero.dispose();
		this.heroPreload.start(config, this.spatialHero, (registration, shared) =>
			new SpatialHeroScene(registration, () => this.scheduleRender(), this.assets, this.environments,
				this.interactionTheme, this.deviceOrientationEnabled, this.isDarkRoom, shared),
			this.renderer, this.isDarkRoom, parked);
	}
	/** @internal The shell observes actual flight ownership, including cancellation. */
	onHeroJourney?: (id?: string, finished?: boolean) => void;
	private journey?: HeroJourney;
	private journeyReady = false;
	get firstJourneyPaint() { return this.journey?.firstPaint; }
	private pickedHero?: ReturnType<SpatialHeroScene['heroPick']>;
	private heroFeedback?: HTMLElement;
	private endHeroFeedback() {
		this.heroFeedback?.remove();
		this.heroFeedback = undefined;
	}
	rememberHeroPick(index?: number, id?: string) {
		const source = this.spatialHero;
		const registration = source?.activeRegistration;
		if (!source || !registration || !source.presented || registration.frame().reducedMotion ||
			registration.frame().progress !== 0) return false;
		const position = index ?? registration.read().elements.findIndex(item => item.element.id === id);
		if (position < 0) return false;
		const pick = this.pickedHero = source.heroPick(position);
		if (!pick) return false;
		this.endHeroFeedback();
		const box = registration.canvas.getBoundingClientRect();
		const spinner = this.heroFeedback = document.createElement('span');
		spinner.dataset.heroLoading = '';
		spinner.setAttribute('role', 'status');
		spinner.setAttribute('aria-label', 'Loading scene');
		spinner.style.left = Math.max(12, Math.min(innerWidth - 36, box.left + pick.origin.x * box.width + 22)) + 'px';
		spinner.style.top = Math.max(12, Math.min(innerHeight - 36, box.top + pick.origin.y * box.height - 32)) + 'px';
		document.body.append(spinner);
		if (index !== undefined) source.press(position, this.renderer);
		return true;
	}
	captureHeroJourney(index?: number, id?: string, destination?: string, inward = false) {
		const source = this.spatialHero;
		const pick = this.pickedHero;
		this.pickedHero = undefined;
		if (!source || this.journey) return;
		const position = index ?? source.activeRegistration?.read().elements.findIndex(item => item.element.id === id);
		if (position == null || position < 0) return;
		const origin = pick?.index === position && index !== undefined ? pick : source.heroPick(position);
		if (!origin) return;
		const journey = HeroJourney.capture(source, origin, () => this.cancelHeroJourney(), inward, this.isDarkRoom());
		if (!journey) return;
		this.journey = journey;
		this.onHeroJourney?.(origin.id);
		this.journeyReady = false;
		this.spatialHero = undefined;
		journey.onMotion(() => this.endHeroFeedback());
		const target = destination ?? (index === undefined ? this.heroPreload.retained?.id : undefined);
		if (target) {
			try {
				this.heroPreload.startMotion(target, journey, this.renderer, this.isDarkRoom());
			} catch (error) {
				console.warn('Unable to start the prepared hero. Presenting the destination.', error);
				this.cancelHeroJourney();
			}
		}
		return origin.id;
	}
	cancelHeroJourney(finished = false) {
		this.endHeroFeedback();
		this.pickedHero = undefined;
		const journey = this.journey;
		this.journey = undefined;
		if (!journey) return;
		const parked = journey.close(finished);
		this.onHeroJourney?.(undefined, finished);
		if (finished) this.spatialHero?.render(this.renderer);
		if (parked) this.prefetchHero(parked.config, parked);
		this.requestRender();
	}

	private portalScene?: SpatialHeroScene;
	private parkedPortal?: SpatialHeroScene;
	private portalExpiry?: ReturnType<typeof setTimeout>;
	private retainPortalRoom = false;
	private portalUpdate?: (now: number) => void;

	/** A backdrop can be the first URL in the tab. Load its return room
	 * without attaching input handlers or borrowing the page's canvas. */
	preparePortal(config: ReturnType<SpatialHeroRegistration['read']>) {
		this.retainPortalRoom = true;
		clearTimeout(this.portalExpiry);
		if (this.disposed || !this.environments || this.spatialHero || this.portalScene || this.parkedPortal) return;
		const registration: SpatialHeroRegistration = {
			canvas: document.createElement('canvas'), read: () => config,
			frame: () => ({ width: innerWidth, height: innerHeight, progress: 0, reducedMotion: false }),
			onReady() {}, onHover() {}
		};
		const scene = new SpatialHeroScene(registration, () => this.scheduleRender(), this.assets, this.environments,
			this.interactionTheme, this.deviceOrientationEnabled, this.isDarkRoom, new Set());
		this.parkedPortal = scene;
		void scene.loaded.then(() => {
			if (scene !== this.parkedPortal || this.disposed || !this.renderer.initialized || document.hidden) return;
			try {
				scene.render(this.renderer);
			} catch {
				if (scene === this.parkedPortal) this.closePortal(false);
			}
		});
	}

	releasePortalRoom() {
		this.retainPortalRoom = false;
		if (this.parkedPortal) this.closePortal(false);
	}

	detachPortal(copy: HTMLElement) {
		if (!this.spatialHero?.detachPortal(copy)) return false;
		this.portalScene = this.spatialHero;
		this.spatialHero = undefined;
		return true;
	}

	openPortal(id: string, goal: Point, reverse: boolean, focus?: Point) {
		const scene = reverse ? this.spatialHero : this.portalScene;
		if (!scene) return;
		// Submit the resumed desk once before measuring its new DOM surfaces.
		if (reverse) scene.render(this.renderer);
		if (!scene.beginPortal(id, goal, focus)) return;
		return {
			draw: (p: number) => scene.drawPortal(this.renderer, p),
			release: () => scene.endPortal()
		};
	}

	animatePortal(update: (now: number) => void) {
		this.portalUpdate = update;
		this.scheduleRender();
		return () => { if (this.portalUpdate === update) this.portalUpdate = undefined; };
	}

	closePortal(retain: boolean) {
		const scene = this.portalScene;
		this.portalScene = undefined;
		clearTimeout(this.portalExpiry);
		this.parkedPortal?.dispose();
		this.parkedPortal = undefined;
		if (!scene) return;
		if (retain && scene.suspend()) {
			this.parkedPortal = scene;
			// A bounded return cache holds no DOM, controls or drawing target.
			if (!this.retainPortalRoom) this.portalExpiry = setTimeout(() => {
				if (this.parkedPortal === scene) this.closePortal(false);
			}, 60000);
		} else scene.dispose();
	}

	private suspendedHero?: SpatialHeroScene;
	setSpatialHero(registration?: SpatialHeroRegistration) {
		const current = this.spatialHero;
		this.spatialHero = undefined;
		if (current) {
			this.suspendedHero?.dispose();
			this.suspendedHero = undefined;
			if (this.adoptedForward && current.suspend()) this.suspendedHero = current;
			else current.dispose();
		}
		if (!registration && !this.journey) this.heroPreload.clear();
		if (registration && this.environments) {
			const preview = this.previews.adopt(registration);
			if (preview) this.heroPreload.clear();
			const parked = this.parkedPortal;
			this.parkedPortal = undefined;
			clearTimeout(this.portalExpiry);
			const resumed = !preview && parked?.resume(registration) ? parked : undefined;
			if (!resumed) parked?.dispose();
			const adopted = preview ?? resumed ?? this.heroPreload.adopt(registration, this.journey, this.isDarkRoom());
			if (adopted) {
				this.suspendedHero?.dispose();
				this.spatialHero = adopted;
			} else if (this.suspendedHero?.resume(registration)) this.spatialHero = this.suspendedHero;
			else {
				this.suspendedHero?.dispose();
				this.spatialHero = new SpatialHeroScene(registration, () => this.scheduleRender(), this.assets,
					this.environments, this.interactionTheme, this.deviceOrientationEnabled, this.isDarkRoom, undefined, this.journey?.sharedIds);
			}
			this.suspendedHero = undefined;
			const journey = this.journey;
			if (journey) void this.spatialHero.loaded.then(() => {
				if (this.journey !== journey) return;
				this.journeyReady = true;
				this.requestRender();
			});
		}
		this.requestRender();
	}
	get spatialHeroReady() { return this.spatialHero?.loaded; }
	get returnDestinationReady() {
		return this.returnToSpatialHero ? this.spatialHeroReady : this.catalogLayer?.destinationReady;
	}
	getHeroEndpoint(id: string) {
		return this.spatialHero?.getEndpoint(id) ? this.spatialHero.canvas : undefined;
	}
	refreshHero() { this.requestRender(); }
	cancelHeroHighlight() { this.spatialHero?.cancelHighlight(); }
	private onModelSequenceChange?: StageExperienceOptions['onModelSequenceChange'];
	private readonly modelSequence = new ModelSequenceController((key, state) => this.onModelSequenceChange?.(key, state));
	/** Change only the active detail instance, preserving canonical camera bounds. */
	setModelSequenceStep(key: string, step: number) {
		if (this.disposed || this.catalogHandoff || this.spatialCapture || !this.pageModelReady || !this.modelSequence.setStep(key, step)) return false;
		this.syncModelSequence(); this.requestRender(); return true;
	}
	private sequencePreviewRole = false;
	private syncModelSequence() {
		if (!this.modelSequence.state) return;
		const frame = this.readDetailSections?.();
		// The frame owns activity; the controller owns only effective visibility.
		const assembly = frame?.assemblyPresentation;
		if (this.readDetailSections) this.modelSequence.applyStep(assembly?.selectedStep ?? this.modelSequence.state.steps);
		this.sequencePreviewRole = sequencePreviewIsMinimap(this.minimapFocus, this.sequencePreviewRole);
		const blend = this.readDetailSections ? assembly?.progress ?? 0 : 1;
		const step = this.modelSequence.state.step;
		const roots = [this.assetInstance?.scene, this.highInstance?.scene].filter((root): root is Object3D => Boolean(root));
		const inputs = roots.map(root => ({ root, step, blend }));
		const previewBlend = blend * Math.max(0, Math.min(1, this.minimapFocus));
		for (const view of this.minimaps.values()) {
			inputs.push({ root: view.sourceRoot, step, blend: previewBlend },
				{ root: view.spatialElementRoot, step, blend: previewBlend });
		}
		if (!this.modelSequence.sync(inputs, this.pageModelReady && !this.catalogHandoff && !this.spatialCapture)) return;
		this.presentation.invalidateSceneEndpoints();
		const mainChanged = roots.some(root => this.modelSequence.changedRoots.has(root));
		if (mainChanged) this.pipeline.invalidateModelContent();
		for (const view of this.minimaps.values()) {
			if (!this.modelSequence.changedRoots.has(view.sourceRoot) && !this.modelSequence.changedRoots.has(view.spatialElementRoot)) continue;
			view.overlayCaptureDirty = true; view.panelCaptureDirty = true;
			view.overlayCaptureValid = false; view.panelCaptureValid = false;
		}
		const model = this.refinementState === 'high' && this.highPose ? this.highPose : this.model;
		if (model && roots.some(root => this.modelSequence.visibilityChangedRoots.has(root))) {
			this.collectModelPickTargets(model); this.pipeline.createModelOutline(model);
		}
	}
	private get hasPartialModelSequence() {
		const state = this.modelSequence.state; return Boolean(state && state.step < state.steps);
	}
	private retainedSteps?: (progress: number) => void;
	captureGeometry(source: CatalogGeometryEndpoint, spatialHero = false) {
		switch (source.slot) {
			case 'detail.dock':
				return this.captureDockPresentation(source.spatialElementId, spatialHero);
			case 'detail.hero':
				return this.captureReturnGeometry(source.spatialElementId, spatialHero);
			default:
				if (spatialHero) {
					if (!this.getHeroEndpoint(source.spatialElementId)) return false;
					this.spatialCapture = this.spatialHero?.capture(source.spatialElementId, this.renderer);
					if (!this.spatialCapture) return false;
					this.catalogHandoff = this.adoptedForward = true;
					this.heroMotion = true;
					this.catalogMotionComplete = false;
					this.detailPreparationGate.setPaused(true);
					this.startFlight(source.spatialElementId, true);
					this.requestRender();
					return true;
				}
				if (!this.captureCatalogGeometry(source.spatialElementId)) return false;
				this.holdDetailOrientation();
				return true;
		}
	}
	prepareGeometryDestination(destination: CatalogGeometryDestination) {
		return destination.kind === 'content'
			? this.prepareReturnDestination()
			: this.prepareCatalogDestination(destination.kind === 'dock');
	}

	private readonly pipeline: StageRenderPipeline;
	private backgroundSettings: BackgroundSettings;
	private appliedEnvironment?: PreparedEnvironment;
	private readonly isDarkRoom = () => !!this.container.closest('[data-ps-theme="dark"]');
	private pageBackground = '#ffffff';
	private hdr: string;
	private glb: string;
	private lodPair?: SpatialElementLodPair;
	private get lowModel() {
		return this.presentation.lowModel;
	}
	private get referenceBounds() {
		return this.presentation.referenceBounds;
	}
	private get highInstance() {
		return this.presentation.highInstance;
	}
	private get highPose() {
		return this.presentation.highPose;
	}
	private get refinement() {
		return this.presentation.refinement;
	}
	private get refinementState() {
		return this.presentation.refinementState;
	}
	private get refinementFrames() {
		return this.presentation.refinementFrames;
	}
	private modelSettings: StageModelSettings;
	private cameraSettings: StageCameraSettings;
	private excludedMeshNames: ReadonlySet<string>;
	private readonly interactionTheme: StageInteractionTheme;
	private readonly pageBinding = new PageBindingController();
	private get panelTargets() {
		return this.pageBinding.panels;
	}
	private get viewportTarget() {
		return this.pageBinding.viewport;
	}
	private readonly panels: PanelPresentationController;
	private readonly minimapController: MinimapController;
	private readonly interaction: SpatialElementInteractionController;
	private spaceMouseEnabled: boolean;
	private fallbackPanelOptions: LiquidGlassPanelOptions[];
	private readonly catalog: boolean;
	private catalogLayer?: CatalogSpatialElementLayer;
	private catalogHandoff = false;
	private catalogMotionComplete = false;
	private stagedDetailTarget?: ReturnType<CatalogSpatialElementLayer['getStagedDetailTarget']>;
	private stagedAwaitingFirstFrame = false;
	private stagedSceneCacheOwner?: object;
	private stagedRevealPreparing?: object;
	private releaseDetailSensorHold?: () => void;
	/** Capture the tilted card first. The destination must start at its authored
	 * pose, even if the previous detail view ended with a non-zero tilt. */
	private holdDetailOrientation() {
		this.releaseDetailSensorHold ??= holdDeviceOrientationForTransition();
		this.deviceMotion.reset();
	}

	/** Use only already submitted source resources during the pre-route movement. */
	beginStagedDetailMotion(source: CatalogGeometryEndpoint, fit: LayoutRect, targetOptions?: StagedDockTargetOptions) {
		if (!this.catalogLayer || this.spatialCapture || this.catalogHandoff) return false;
		if (this.pipeline.backgroundOutputHeld || !this.catalogLayer.isStagedDetailReady(source.spatialElementId, source.occurrence,
			this.renderer, this.pipeline.ensureCatalogWarmOutputContext())) return false;
		const target = this.catalogLayer.getStagedDetailTarget(source.spatialElementId, source.occurrence, fit,
			{ width: window.innerWidth, height: window.innerHeight }, targetOptions, this.renderer.coordinateSystem);
		if (!target || !this.catalogLayer.capture(source.spatialElementId, source.occurrence)) return false;
		this.stagedDetailTarget = target;
		// Progress zero preserves the currently displayed source. The transition's
		// clock submits the first changed pose; an intervening Stage RAF would draw
		// that same source again and delay the first visible acknowledgement.
		this.stagedAwaitingFirstFrame = true;
		cancelAnimationFrame(this.renderRequestId);
		this.renderRequestId = 0;
		this.catalogLayer.freezeStagedSource();
		this.holdDetailOrientation();
		this.catalogHandoff = true; this.catalogMotionComplete = false;
		this.preparationGate.setPaused(true); this.detailPreparationGate.setPaused(true);
		this.setStagedDetailProgress(0);
		return true;
	}
	setStagedDetailProgress(progress: number) {
		if (!this.stagedDetailTarget) return;
		this.catalogLayer?.setHandoffTarget({ ...this.stagedDetailTarget, progress, environmentIntensity: MODEL_ENVIRONMENT_INTENSITY });
		this.requestRender();
	}
	setStagedDetailPanel(card: HTMLElement, corners: CssProjectionQuad, width: number, height: number) {
		return this.catalogLayer?.setStagedPanel(card, corners, width, height) ?? false;
	}
	setStagedPanelOpacity(opacity: number) { this.catalogLayer?.setStagedPanelOpacity(opacity); }
	/** Called only after the final moving frame: route teardown may now replace its source. */
	holdStagedDetail(spatialElementId: string, kind: 'hero' | 'dock' = 'hero') {
		if (!this.stagedDetailTarget) return false;
		this.setStagedDetailProgress(1); this.flushCatalogFrame();
		const held = this.adoptCatalogPresentation({ spatialElementId, kind }, true);
		this.stagedDetailTarget = undefined;
		return held;
	}
	private deferredZoomPreparation = false;
	private deferredScrollWarmup?: DeferredScrollWarmup;
	private zoomPreparationFrame = 0;
	private readonly zoomFilters = new ZoomFilterPreparation(() =>
		!this.disposed && this.pageModelReady && !!this.viewportTarget && this.detailMediaActive &&
		this.stageViewportVisible && !this.catalogHandoff && !this.catalogPresentation.active &&
		!this.deferredZoomPreparation && !this.spatialCapture && !this.refinement &&
		(this.refinementState === 'high' || this.refinementState === 'unavailable' || this.refinementState === 'failed') &&
		!this.scrollActive && !this.modelInteractionActive && !this.animationActive && !this.renderInvalidated &&
		!this.panelUiFocus && !this.detailReducedMotion?.matches
	);
	private catalogLayerAnimating = false;
	private stagedPreparationIdle = 0;
	private stagedPreparationFallback = false;
	private readonly stagedPreparationAbort = new AbortController();
	private catalogPresentation: CatalogTransitionPresentation = { ...RESTING_CATALOG_PRESENTATION };
	private pageModelReady = false;
	private readonly preparationGate = new PreparationGate();
	/** Optional High build/warm must not compete with required Low destination binding. */
	private readonly detailPreparationGate = new PreparationGate();
	readonly assets = new SpatialElementAssetManager({ preparationGate: this.preparationGate });
	private readonly presentation = new SpatialElementPresentationController(this.assets, () =>
		this.requestRender()
	);
	private environments!: EnvironmentCache;
	private profile: ReturnType<typeof resolveStageProfile>;
	private detailWorld?: DetailEnvironment;
	private worldFadeStart?: number;
	previewEnvironmentMode(mode: 'keep' | 'background' | 'isolate') {
		this.detailWorld?.previewMode(mode);
		this.presentation.invalidateSceneEndpoints();
		this.requestRender();
	}
	private completeSequenceEndpoint = false;
	private prefetchedWorld?: ReturnType<typeof acquireWorld>;
	private preparation!: CatalogPreparation;
	private get pagePreparation() {
		return this.presentation.readiness.entry;
	}
	private get catalogMode() {
		return this.presentation.readiness.mode;
	}
	private get catalogBlend() {
		return this.presentation.catalogBlend;
	}
	private get returnBlend() {
		return this.presentation.returnBlend;
	}
	private spatialCapture?: SpatialGeometryCapture;
	private exitingMinimaps: {
		capture: SpatialGeometryCapture;
		minimap: StageMinimapState;
		opacity: number;
		ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicNodeMaterial>;
		ringOpacity: number;
	}[] = [];
	private adoptedForward = false;
	private heroMotion = false;
	private flight?: LiveEnvironmentFlight;
	private flightRailReady = false;
	private stopFlight() {
		this.flightRailReady = false;
		if (this.flight) this.pipeline.releaseFlightOverlay();
		this.flight?.dispose();
		this.flight = undefined;
	}
	private startFlight(id: string, forward: boolean) {
		if (!this.spatialCapture || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
			return;
		const hero = this.spatialHero ?? this.suspendedHero;
		const source = hero?.flightSource(id, !forward && !this.retainedSteps && !this.panelFocus && !this.fullscreen);
		if (!source) return;
		this.stopFlight();
		const flight = (this.flight = new LiveEnvironmentFlight(
			source,
			this.spatialCapture,
			this.container,
			forward,
			this.pageBackground
		));
		if (!forward) {
			if (!flight.matches(this.profile) || !this.detailWorld?.ready) {
				this.stopFlight();
				return;
			}
			flight.setDetail(this.detailWorld);
		} else if (flight.drawsHigh) this.detailPreparationGate.setPaused(false);
		flight.setTarget(this.spatialCapture.sourceProjection, 0);
	}
	private returnToSpatialHero = false;
	private heroApproach?: SpatialElementProjection;
	private previousEndpoint?: { id: string; width: number; height: number; detail: boolean; pose: SpatialElementProjection };

	/** Start from the actual submitted model. The prior endpoint is a hint for
	 * history only. The restored page always supplies the exact final pose. */
	startHeroApproach(id: string, history: boolean) {
		const capture = this.spatialCapture;
		if (!capture) return false;
		const forward = this.adoptedForward;
		const previous = this.previousEndpoint;
		// A dragged hero is a valid departure, never a speculative return
		// target for the geometry-only fallback.
		this.previousEndpoint = forward && this.spatialHero?.manuallyAdjusted ? undefined :
			{ id, width: innerWidth, height: innerHeight, detail: !forward, pose: capture.sourceProjection };
		if (this.flight) {
			// Publish the original pose during route binding. A speculative first
			// leg would stop at the synchronous DOM swap and restart on a new arc.
			this.pipeline.renderMotionLayer();
			if (this.flight) return false;
		}
		let target: SpatialElementProjection | undefined;
		if ((!forward || history) && previous?.id === id && previous.detail === forward &&
			previous.width === innerWidth && previous.height === innerHeight) target = previous.pose;
		if (forward && !target && !history) {
			const layout = this.readLayoutMetrics?.('stable');
			if (layout) target = this.spatialHero?.detailProjection(id, resolveDetailLayout(layout).mediaFit);
		}
		this.heroApproach = target;
		if (target) this.pipeline.beginApproach(capture.sourceProjection, target);
		return Boolean(target);
	}

	advanceHeroApproach(progress: number) {
		if (!this.spatialCapture || !this.heroApproach) return;
		this.spatialCapture.setTarget(this.heroApproach, progress, 0);
		this.pipeline.renderMotionLayer();
	}
	private returnSpatialElement?: string;
	private contentSecondaries: {
		source: CatalogParticipantEndpoint;
		capture: SpatialGeometryCapture;
		target?: SpatialElementProjection;
	}[] = [];
	private returnProjection?: ReturnType<CatalogSpatialElementLayer['getDestinationProjection']>;
	private returnProgress = 0;
	private outgoingBackground = false;
	private catalogDockTarget = false;
	private get deferDetailPreparation() {
		return this.presentation.readiness.deferred;
	}
	private heroIsPresented = () => true;
	private get backgroundPending() {
		return this.presentation.readiness.backgroundPending;
	}
	private get catalogBackgroundPrepared() {
		return this.presentation.readiness.backgroundPrepared;
	}
	private get backgroundApplied() {
		return this.presentation.readiness.backgroundApplied;
	}

	readonly spatialElements = new SpatialElementEntityStore();
	private get assetInstance() {
		return this.presentation.assetInstance;
	}
	private get loadedModelKey() {
		return this.presentation.modelKey;
	}

	private readonly scene = new THREE.Scene();
	private readonly backgroundScene = new THREE.Scene();
	private readonly tintScene = new THREE.Scene();
	private readonly panelScene = new THREE.Scene();
	private get minimapScene() {
		return this.minimapController.scene;
	}
	private readonly panelContentScene = new THREE.Scene();

	private readonly camera = new THREE.PerspectiveCamera(45, 1, 0.01, 100);
	private readonly tintCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
	private readonly panelCamera = new THREE.PerspectiveCamera(PANEL_CAMERA_FOV, 1, 0.1, 5000);
	private readonly renderer = new THREE.WebGPURenderer({ antialias: true });
	private readonly backgroundCanvasTarget = this.renderer.getCanvasTarget();
	private readonly backgroundCanvas = this.renderer.domElement;
	private readonly cssRenderer = new CSS3DRenderer();
	private readonly flatPanelLayer = document.createElement('div');
	private readonly nativePanelLayer = document.createElement('div');
	private readonly sectionCallouts = new DetailSectionCallouts();
	private readonly assemblyFocus = new AssemblyFocus();
	private readonly inspection = new DetailInspection(() => this.requestRender());
	private readonly inspectionRotation = new THREE.Matrix4();
	private readonly inspectionAngles = new THREE.Euler();
	private inkOwner?: HTMLElement;
	private inkDark = false;

	private get panelRuntimes() {
		return this.panels.runtimes;
	}
	private get minimaps() {
		return this.minimapController.views;
	}

	private readonly resize = () => this.requestRender();
	private readonly rendererSize = new THREE.Vector2();
	private readonly deviceMotion = new DeviceGeometryMotion();
	private readonly deviceOrientationEnabled: boolean;
	private releaseDeviceOrientation?: () => void;
	private unsubscribeDeviceOrientation?: () => void;
	private readonly render = () => {
		this.renderRequestId = 0;
		if (this.portalUpdate) {
			this.portalUpdate(performance.now());
			this.scheduleRender();
			// The portal already submitted the hero. Do not follow it with
			// a second pass for offscreen cards, reflections and pointer hits.
			// The queued frame restores normal rendering on release.
			return;
		}
		// The shared callback will draw after updating DOM/dock positions. Avoid
		// submitting an older camera/scroll frame immediately before that draw.
		if (this.stopScrollFrames && hasPendingStageScrollFrame()) return;
		this.renderFrame();
	};

	private readonly visibilityChange = () => {
		if (!document.hidden) this.requestRender();
	};
	private readonly pointerMove = (event: PointerEvent) => this.handlePointerMove(event);
	private readonly pointerLeave = (event: Event) => {
		if (event.type === 'blur') this.storyContacts.clear();
		if (event.type === 'blur' || (event as PointerEvent).pointerType === 'mouse') {
			this.handlePointerLeave();
		}
	};
	private readonly storyContacts = new Set<number>();
	private readonly pointerContact = (event: PointerEvent) => { this.storyContacts.add(event.pointerId); this.interaction.handlePointerContact(event); };
	private readonly pointerDown = (event: PointerEvent) => this.handlePointerDown(event);
	private readonly pointerUp = (event: PointerEvent) => { this.storyContacts.delete(event.pointerId); this.requestRender(); this.handlePointerUp(event); };
	private readonly touchStart = (event: TouchEvent) => this.interaction.handleTouchStart(event);
	private readonly touchMove = (event: TouchEvent) => this.interaction.handleTouchMove(event);
	private readonly touchEnd = (event: TouchEvent) => this.interaction.handleTouchEnd(event);
	private readonly detailClick = (event: MouseEvent) => this.interaction.handleClick(event);
	private readonly detailDoubleClick = (event: MouseEvent) => this.interaction.handleDoubleClick(event);
	private readonly wheel = (event: WheelEvent) => this.handleWheel(event);
	private readonly scroll = (frame: StageScrollFrame) => this.handleScrollFrame(frame);
	private readonly finishScroll = () => {
		this.scrollEndTimer = 0;
		if (this.disposed) return;

		this.scrollActive = false;
		this.pipeline.setScrollRenderQuality(false);
		this.panelMeasurementsDirty = true;
		this.viewportMeasurementDirty = true;
		this.layoutDirty = true;
		this.requestRender();
	};
	private readonly requestPanelSync = () => {
		this.layoutDirty = true;
		this.panelMeasurementsDirty = true;
		this.viewportMeasurementDirty = true;
		this.requestRender();
	};
	private readonly requestPanelVisualSync = () => this.requestRender();
	private readonly requestPanelLayoutSync = (event: Event) => {
		const root = (event as CustomEvent<{ root?: HTMLElement }>).detail?.root;
		if (!root) return this.requestPanelSync();
		this.pageBinding.invalidatePanelsIn(root);
		this.layoutDirty = true;
		this.requestRender();
	};
	private get pointer() {
		return this.interaction.pointer;
	}

	private readonly onZoomFocusChange?: (state: StageZoomFocusState) => void;
	private readonly viewportFrame = new THREE.Vector4(0, 0, 1, 1);
	private readonly viewportLayoutSize = new THREE.Vector2(1, 1);
	private readonly fittedViewportMetrics = new THREE.Vector4();
	private readonly modelBounds = new THREE.Box3();

	private get controls() {
		return this.interaction.controls;
	}

	private get spaceMouseMoving() {
		return this.interaction.spaceMouseMoving;
	}
	private environmentTarget?: THREE.RenderTarget;
	private get model() {
		return this.presentation.model;
	}

	private get modelHover() {
		return this.interaction.modelHover;
	}
	private get modelInteractionActive() {
		return this.interaction.modelInteractionActive;
	}

	private tintGeometry?: THREE.PlaneGeometry;
	private disposed = false;
	private tintMaterial?: THREE.MeshBasicMaterial;
	private readonly catalogBackgroundReveal = uniform(1);

	private stopScrollFrames?: () => void;

	private renderRequestId = 0;
	private renderInvalidated = true;
	private animationActive = false;
	private scrollActive = false;
	private scrollEndTimer = 0;
	// Input events must not reset the frame clock: high-rate wheel/SpaceMouse
	// events can arrive just before RAF and otherwise starve the damping delta.
	private lastFrameTime = performance.now();
	private layoutDirty = true;
	private panelMeasurementsDirty = true;
	private viewportMeasurementDirty = true;
	private stageViewportVisible = true;
	private readonly readLayoutMetrics?: StageExperienceOptions['readLayoutMetrics'];
	private readonly detailTimeline = new DetailSectionTimeline();
	private readonly heroParallax = new DetailHeroParallax();
	// Compact detail slots use the small viewport. When browser chrome retracts,
	// expose more of that same perspective instead of fitting the model again.
	private detailProjectionHeight() {
		const frame = this.readDetailSections?.();
		return !this.fullscreen && frame?.documentStage && frame.readingBottom
			? frame.readingBottom : window.innerHeight;
	}
	private readHeroParallax() {
		if (!this.catalog || !this.viewportTarget || !this.detailMediaActive || this.fullscreen || this.catalogHandoff || this.spatialCapture ||
			this.detailReducedMotion?.matches === true) return { rise: 0, pitch: 0, weight: 0 };
		return sampleDetailHeroParallax(this.currentScrollY, this.detailProjectionHeight(), this.readDetailSections?.());
	}
	private readonly detailStory = new DetailStoryMotion();
	private readonly detailReducedMotion = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : undefined;
	private readDetailSource?: () => DetailSectionFrame | undefined;
	private readDetailSections?: () => DetailSectionFrame | undefined;
	private sectionUiFocus = 0;
	private sectionSampleKey = '';
	refreshDetailSections() { this.requestRender(); }
	setDetailSectionsReader(read: () => DetailSectionFrame | undefined) {
		this.detailStory.reset(); this.readDetailSource = read;
		this.readDetailSections = () => this.fullscreenSection ?? this.detailStory.value ?? this.readDetailSource?.(); this.requestRender();
	}
	private sectionPose(view?: SpatialSectionView): DetailCameraPose {
		const direction = this.initialCameraPosition.clone().sub(this.initialControlsTarget).normalize();
		if (view?.azimuth !== undefined || view?.elevation !== undefined) {
			const spherical = new THREE.Spherical().setFromVector3(direction);
			if (view.azimuth !== undefined) spherical.theta = THREE.MathUtils.degToRad(view.azimuth);
			if (view.elevation !== undefined) spherical.phi = THREE.MathUtils.degToRad(90 - view.elevation);
			direction.setFromSpherical(spherical.makeSafe()).normalize();
		}
		const target = view?.focus ? this.modelBounds.min.clone().add(this.modelBounds.getSize(new THREE.Vector3()).multiply(new THREE.Vector3(...view.focus))) : this.initialControlsTarget.clone();
		return { target, direction, distance: 1 / Math.max(0.01, view?.zoom ?? 1) };
	}
	private updateDetailSectionPose(binding = false) {
		const frame = this.readDetailSections?.();
		if (!frame || !this.controls || !this.initialViewCaptured || (!binding && (this.catalogHandoff || this.spatialCapture))) return;
		// Manual input normally spans many frames with the same scroll intent.
		// Keep the scroll pivot current without serializing and rebuilding every pose.
		if (this.detailTimeline.holdManualPose(frame)) return;
		const reference = this.controls.maxDistance;
		const key = JSON.stringify([frame.scrollY, frame.documentScrollY, frame.scrollIntent, frame.anchors, frame.navigation, reference]);
		if (!this.detailTimeline.isManual && key === this.sectionSampleKey) return;
		const visible = { target: this.controls.target.clone(), direction: this.camera.position.clone().sub(this.controls.target).normalize(), distance: this.getEffectiveCameraDistance() / reference };
		const sample = this.detailTimeline.sample(frame, frame.anchors.map(anchor => ({ id: anchor.id, scrollY: anchor.scrollY, transitionStart: anchor.transitionStart, pose: this.sectionPose(anchor.view) })), visible, this.panelUiFocus,
			this.interaction.getSectionZoomReference() / reference);
		if (!sample) return;
		this.sectionSampleKey = key;
		this.interaction.stopExternalMotion();
		this.controls!.target.copy(sample.pose.target);
		this.camera.position.copy(sample.pose.target).addScaledVector(sample.pose.direction, sample.pose.distance * reference);
		this.camera.fov = this.initialCameraFov;
		this.camera.lookAt(this.controls!.target); this.camera.updateMatrixWorld(true);
		this.interaction.setSectionZoomReference(sample.pose.distance * reference);
		this.sectionUiFocus = sample.uiFocus;
	}
	private detailMedia: SpatialElementMediaItem['kind'] = 'minimap';
	private get detailMediaActive() { return this.detailMedia === 'minimap'; }
	/** Changing media keeps the model/cache/camera but stops its interaction and sensor clock. */
	setDetailMedia(media: SpatialElementMediaItem['kind']) {
		if (this.detailMedia === media) return;
		this.detailMedia = media;
		this.interaction.releasePage();
		this.sectionCallouts.clear(); this.inspection.clear();
		this.detailTimeline.reset(); this.detailStory.reset(); this.sectionSampleKey = '';
		if (!this.detailMediaActive) {
			this.releaseDeviceOrientation?.();
			this.releaseDeviceOrientation = undefined;
		}
		this.requestRender();
	}
	// Metrics publishes new snapshots on resize. Pointer, panel and camera reads
	// can share one layout for the lifetime of each immutable snapshot.
	private interactionMetrics?: Parameters<typeof resolveDetailLayout>[0];
	private interactionLayout?: ReturnType<typeof resolveDetailLayout>;
	private zoomMetrics?: Parameters<typeof resolveZoomLayout>[0];
	private zoomLayout?: ReturnType<typeof resolveZoomLayout>;
	private readDetailInteractionLayout() {
		const input = this.catalog ? this.readLayoutMetrics?.('stable') : undefined;
		if (!input) return;
		if (this.interactionMetrics !== input) {
			this.interactionMetrics = input;
			this.interactionLayout = resolveDetailLayout(input);
		}
		const layout = this.interactionLayout!;
		const split = layout.composition === 'split';
		const container = this.container;
		return { media: this.detailMedia, split,
			paneHidden: this.fullscreen || getPanelFocusOpacity(this.panelUiFocus) < 0.12,
			uiFocus: this.panelUiFocus,
			get contentTop() { return container.querySelector('.spatial-element-section-list')?.getBoundingClientRect().top; },
			paneLeft: layout.base.pane.x };
	}
	private fullscreen = false;
	private fullscreenSection?: DetailSectionFrame;
	get sectionFullscreenId() {
		const frame = this.fullscreenSection;
		return frame?.assembly?.id ?? (frame?.inspection ? frame.story?.ownerId : undefined);
	}
	setFullscreen(fullscreen: boolean) {
		if (this.fullscreen === fullscreen) return;
		const frame = this.readDetailSections?.();
		// Native fullscreen can resize the document and even cross layout breakpoints.
		// Freeze the reading position, but keep the step and picking surfaces live.
		this.fullscreenSection = fullscreen && (frame?.assembly || (frame?.inspection && frame.story?.ownerId))
			? { ...frame, navigation: undefined } : undefined;
		this.fullscreen = fullscreen;
		this.interaction.setFullscreen(fullscreen);
		this.resizeRenderer();
	}
	private get visiblePanelCount() {
		return this.panels.visiblePanels;
	}
	private get visibleMinimapCount() {
		return this.panels.visibleMinimaps;
	}

	private get focusCloseDistance() {
		return this.interaction.focusCloseDistance;
	}
	private modelRadius = 1;
	private panelFocus = 0;
	private panelUiFocus = 0;
	private minimapFocus = 0;
	private currentScrollX = 0;
	private currentScrollY = 0;
	private lastScrollY = 0;
	private lastReportedZoomFocus: StageZoomFocusState = {
		focus: -1,
		uiFocus: -1,
		uiOpacity: -1,
		minimapFocus: -1
	};
	private get zoomResetTargetDistance() {
		return this.interaction.zoomResetTargetDistance;
	}

	private get wheelZoomTargetDistance() {
		return this.interaction.wheelZoomTargetDistance;
	}
	private get initialCameraPosition() {
		return this.interaction.initialCameraPosition;
	}
	private get initialControlsTarget() {
		return this.interaction.initialControlsTarget;
	}
	private readonly initialCameraWorldQuaternion = new THREE.Quaternion();
	private readonly initialModelWorldQuaternion = new THREE.Quaternion();
	private get initialCameraFov() {
		return this.interaction.initialCameraFov;
	}
	private get initialViewCaptured() {
		return this.interaction.initialViewCaptured;
	}
	private get viewResetActive() {
		return this.interaction.viewResetActive;
	}

	/**
	 * Creates a stage lifecycle facade for one container.
	 *
	 * @param container - Element that receives the WebGPU and CSS3D renderer layers.
	 * @param options - Scene assets, panel registrations, viewport anchor, and callbacks.
	 */
	constructor(
		private readonly container: HTMLElement,
		options: StageExperienceOptions = {}
	) {
		this.readLayoutMetrics = options.readLayoutMetrics;
		this.onModelSequenceChange = options.onModelSequenceChange;
		this.modelSequence.configure(options.modelSequence?.key, options.modelSequence);
		this.sequencePreviewRole = false;
		this.detailMedia = options.detailMedia ?? 'minimap';
		if (options.dracoDecoderPath) this.assets.setDracoDecoderPath(options.dracoDecoderPath);
		this.deviceOrientationEnabled = options.deviceOrientation ?? false;
		if (this.deviceOrientationEnabled) this.unsubscribeDeviceOrientation = subscribeListDeviceYaw(() => {
			if (this.releaseDeviceOrientation && !this.scrollActive) this.requestRender();
		});
		this.interaction = new SpatialElementInteractionController({
			onSpaceMouseStateChange: options.onSpaceMouseStateChange,
			inspection: {
				active: () => this.inspection.selectable,
				empty: () => this.inspection.emptyHit(),
				pick: (x, y) => this.inspection.pick(x, y, this.camera, window.innerWidth, window.innerHeight),
				hover: hit => this.inspection.hover(hit),
				select: hit => this.inspection.select(hit)
			},
			onManualMovement: () => {
				this.heroParallax.adopt();
				this.detailStory.takeManual();
				const frame = this.readDetailSections?.(); if (frame) this.detailTimeline.takeManual(frame.scrollIntent);
			},
			camera: this.camera,
			canvas: this.backgroundCanvas,
			container,
			cssRoot: this.cssRenderer.domElement,
			requestRender: () => this.requestRender(),
			updateProjection: () => this.updateStageCameraProjection(),
			readGeometry: () => ({
				poseOwner:
					this.catalogHandoff || this.spatialCapture
						? 'transition'
						: !this.detailMediaActive || (this.catalog && !this.viewportTarget)
							? 'none'
							: 'page',
				visible: this.stageViewportVisible && this.detailMediaActive,
				detail: this.readDetailInteractionLayout(),
				viewport: this.viewportFrame,
				bounds: this.modelBounds
			})
		});
		this.minimapController = new MinimapController({
			previewMaterialGain: () => this.modelSettings.previewMaterialGain,
			sequenceTransition: root => this.modelSequence.transition(root),
			withSequenceEndpoint: (root, complete, draw) => this.modelSequence.withEndpoint([root], complete, draw),
			sensorRotation: () => this.deviceMotion.rotation,
			renderer: this.renderer,
			camera: this.camera,
			panelCamera: this.panelCamera,
			panelScene: this.panelScene,
			panel: (index) => this.panelRuntimes[index],
			target: (index) => this.panelTargets[index],
			spatialElement: () => ({
				model: this.model,
				low: this.lowModel,
				camera: this.cameraSettings,
				restCamera: this.initialCameraWorldQuaternion,
				restModel: this.initialModelWorldQuaternion,
				hasControls: Boolean(this.controls),
				center: this.initialControlsTarget
			}),
			frame: () => ({
				hovering: this.modelHover,
				interacting: this.modelInteractionActive,
				scrolling: this.scrollActive,
				minimapFocus: this.minimapFocus,
				fullscreen: this.fullscreen
			}),
			environment: () => this.environmentTarget,
			capture: () => this.pipeline.activeRenderTargets,
			blurTexture: (options) => this.pipeline.getPanelBlurTexture(options),
			transitionOpacity: (panel) => this.getPanelTransitionOpacity(panel),
			pixelRatio: () => this.pipeline.getFullPixelRatio(),
			includeMesh: (mesh) => this.isSpatialElementMesh(mesh)
		});
		this.panels = new PanelPresentationController({
			zoomLayout: () => {
				const input = this.catalog ? this.readLayoutMetrics?.('visible') : undefined;
				if (this.zoomMetrics !== input) {
					this.zoomMetrics = input;
					this.zoomLayout = input && resolveZoomLayout(input);
				}
				return this.zoomLayout;
			},
			camera: this.panelCamera,
			contentScene: this.panelContentScene,
			flatLayer: this.flatPanelLayer,
			nativeLayer: this.nativePanelLayer,
			registrations: () => this.panelTargets,
			minimaps: () => this.minimaps,
			updateMinimap: (minimap, focus) => this.minimapController.updateMinimapState(minimap, focus),
			frame: () => ({
				presentation: this.catalogPresentation,
				minimapFocus: this.minimapFocus,
				// A detached section keeps its own controls visible while zooming.
				uiFocus: this.fullscreenSection ? 0 : this.panelUiFocus,
				fullscreen: this.fullscreen,
				pointer: this.pointer
			}),
			visible: (index) => this.isPanelTargetVisible(index),
			transitionOpacity: (panel) => this.getPanelTransitionOpacity(panel),
			requestRender: () => this.requestRender()
		});
		const reportDeviceLost = this.renderer.onDeviceLost.bind(this.renderer);
		this.renderer.onDeviceLost = (info) => {
			reportDeviceLost(info);
			if (!this.disposed)
				queueMicrotask(() => {
					if (!this.disposed) options.onDeviceLost?.();
				});
		};

		const profile = this.profile = resolveStageProfile(options);
		this.backgroundSettings = profile.background;
		this.catalog = options.catalog ?? false;
		this.hdr = profile.hdr;
		this.glb = profile.glb;
		this.lodPair = profile.lodPair;
		this.modelSettings = profile.model;
		this.cameraSettings = profile.camera;
		this.excludedMeshNames = new Set(this.modelSettings.excludeMeshes ?? []);
		this.interactionTheme = { ...DEFAULT_INTERACTION_THEME, ...options.interactionTheme };
		this.pageBinding.attach(options.panels, options.viewport);
		this.spaceMouseEnabled = options.enableSpaceMouse ?? false;
		this.fallbackPanelOptions = this.panelTargets.length
			? this.panelTargets
					.filter(
						(panel) =>
							panel.surface === 'glass' || (panel.surface === 'frosted' && Boolean(panel.minimap))
					)
					.map((panel) => panel.options)
			: this.catalog
				? []
				: DEFAULT_PANELS;

		this.pipeline = new StageRenderPipeline({
			hasModelSequence: () => Boolean(this.modelSequence.state),
			renderInspection: () => { if (!this.completeSequenceEndpoint) this.inspection.render(this.renderer, this.camera); },
			sequenceTransition: () => {
				const transition = this.modelSequence.transition(this.assetInstance?.scene, this.assemblyFocus.active);
				return transition && { ...transition, fromBottom: this.readDetailSections?.()?.assemblyPresentation?.side !== 'exit' };
			},
			withSequenceEndpoint: (complete, draw) => this.modelSequence.withEndpoint(
				[this.assetInstance?.scene, this.highInstance?.scene].filter((root): root is Object3D => Boolean(root)), complete, () => {
					this.completeSequenceEndpoint = complete;
					try { this.assemblyFocus.withEndpoint(complete, draw); } finally { this.completeSequenceEndpoint = false; }
				}),
			pageBackground: (this.pageBackground = options.pageBackground ?? '#ffffff'),
			renderSettings: options.renderSettings,
			renderer: this.renderer,
			container: this.container,
			backgroundCanvas: this.backgroundCanvas,
			backgroundCanvasTarget: this.backgroundCanvasTarget,
			scene: this.scene,
			backgroundScene: this.backgroundScene,
			tintScene: this.tintScene,
			panelScene: this.panelScene,
			camera: this.camera,
			panelCamera: this.panelCamera,
			tintCamera: this.tintCamera,
			panelRuntimes: () => this.panelRuntimes,
			minimaps: () => this.minimaps,
			minimapScene: () => this.minimapScene,
			catalogLayer: () => this.catalogLayer,
			spatialCapture: () => this.spatialCapture,
			renderFlight: () => {
				try {
					return this.flight?.render(this.renderer, this.pipeline.getFullPixelRatio()) ?? false;
				} catch (error) {
					console.warn('Live environment unavailable, resuming geometry handoff', error);
					this.stopFlight();
					return false;
				}
			},
			exitingMinimaps: () => this.exitingMinimaps,
			contentSecondaries: () => this.contentSecondaries,
			fallbackPanelOptions: () => this.fallbackPanelOptions,
			interactionTheme: () => this.interactionTheme,
			frame: () => ({
				outgoingBackground: this.outgoingBackground,
				catalogDockTarget: this.catalogDockTarget,
				catalogHandoff: this.catalogHandoff,
				catalogMotionComplete: this.catalogMotionComplete,
				stageViewportVisible: this.stageViewportVisible,
				detailMediaActive: this.detailMediaActive,
				modelHover: this.modelHover,
				outlineOpacity: this.interaction.outlineOpacity,
				modelInteractionActive: this.modelInteractionActive,
				catalog: this.catalog,
				pageModelReady: this.pageModelReady,
				backgroundReveal: this.catalogBackgroundReveal.value
			}),
			renderStage: () => this.renderStage(),
			renderEnvironment: (visible, cover) => {
				const detail = this.detailWorld;
				if (!detail || detail.failed) return false;
				if (!detail.ready || !this.model) {
					cover(1);
					if (visible && this.model) {
						this.worldFadeStart = 0;
						this.renderer.render(this.scene, this.camera);
					}
					return true;
				}
				let reveal = 1;
				if (this.worldFadeStart !== undefined && visible) {
					const now = performance.now();
					this.worldFadeStart ||= now;
					reveal = this.detailReducedMotion?.matches
						? 1
						: THREE.MathUtils.smoothstep(now - this.worldFadeStart, 0, 180);
					if (reveal < 1) this.requestRender();
					else this.worldFadeStart = undefined;
				}
				detail.draw(
					this.renderer,
					this.model,
					this.camera,
					visible,
					this.refinementState,
					this.controls?.target ?? this.initialControlsTarget,
					splitAmount(this.readDetailSections?.()),
					cover,
					undefined,
					reveal,
					this.modelSequence.shadowStep(this.assetInstance?.scene, this.completeSequenceEndpoint)
				);
				if (!visible) cover(1 - this.catalogBackgroundReveal.value);
				return true;

			},
			renderMinimapBlur: (view) => this.minimapController.renderMinimapBlur(view),
			renderMinimapPanelCapture: (view) => this.minimapController.renderMinimapPanelCapture(view),
			getPanelTransitionOpacity: (panel) => this.getPanelTransitionOpacity(panel),
			isInteractionMesh: (mesh) => this.isInteractionMesh(mesh)
		});

		this.onZoomFocusChange = options.onZoomFocusChange;
	}

	/** Loads GPU resources and assets, creates panels, and starts the render loop. */
	async init() {
		if (!navigator.gpu) {
			throw new Error('WebGPU is not available in this browser');
		}

		initializeDeviceOrientationMath(new DeviceYawFilter(), screenOrientation);
		this.pipeline.configureRenderer();
		await this.renderer.init();
		// DetailEnvironment renders with a copy. Three never gets to convert
		// the source lens, and converting the copy on draw would discard the
		// room capture's guard band and the off-axis product framing.
		this.camera.coordinateSystem = this.renderer.coordinateSystem;
		this.camera.updateProjectionMatrix();
		this.environments = new EnvironmentCache(this.renderer, this.preparationGate);
		this.preparation = new CatalogPreparation(
			this.assets,
			this.environments,
			this.detailPreparationGate,
			(high, environment, signal) => this.warmPreparedHigh(high, environment, signal),
			() => this.requestRender()
		);
		// Three reports unexpected loss but deliberately ignores device.destroy().
		// A destroyed device is also unusable if our stage has not been disposed.
		const device = (this.renderer.backend as unknown as { device?: GPUDevice }).device;
		void device?.lost.then((info) => {
			if (!this.disposed && info.reason === 'destroyed') {
				this.renderer.onDeviceLost({
					api: 'WebGPU',
					message: info.message,
					reason: info.reason,
					originalEvent: info
				});
			}
		});
		if (this.disposed) {
			this.renderer.dispose();
			return;
		}
		this.pipeline.initializeBackgroundOutput();

		this.backgroundCanvas.className = 'stage-webgpu-background';
		this.container.appendChild(this.backgroundCanvas);
		this.sectionCallouts.mount(this.container);
		this.configureCssRenderer();
		this.container.appendChild(this.cssRenderer.domElement);
		this.configureFlatPanelLayer();
		this.container.appendChild(this.flatPanelLayer);
		this.configureNativePanelLayer();
		this.container.appendChild(this.nativePanelLayer);
		this.pipeline.createForegroundCanvas();
		this.interaction.initialize();
		this.bindDetailWorld();

		await this.loadEnvironment();
		if (this.disposed) return;
		this.createBackgroundTint();
		//this.createLights();
		if (!this.catalog || this.viewportTarget) await this.loadModel();
		if (this.disposed) return;
		this.pageModelReady = Boolean(this.model);
		if (!this.catalog || this.viewportTarget) this.pipeline.createSceneCapture();
		this.createPanels();
		this.resizeRenderer();
		// Reparenting must preserve the already visible HTML in the same task;
		// shader compilation below can yield for more than one browser frame.
		this.renderPanelContents();
		this.pipeline.warmRenderTargetSets();
		await this.pipeline.prepareZoomEffects();
		if (this.disposed) return;

		this.observePanelTargets();
		const scrollPosition = getStageVisualScrollPosition();
		this.currentScrollX = scrollPosition.scrollX;
		this.currentScrollY = scrollPosition.scrollY;
		this.lastScrollY = this.currentScrollY;

		window.addEventListener('resize', this.resize);
		window.visualViewport?.addEventListener('resize', this.resize);
		this.stopScrollFrames = subscribeStageScrollFrame(this.scroll, STAGE_SCROLL_PRIORITY.stage);
		window.addEventListener(STAGE_PANEL_LAYOUT_EVENT, this.requestPanelLayoutSync);
		window.addEventListener(STAGE_PANEL_VISUAL_EVENT, this.requestPanelVisualSync);
		window.addEventListener('pointermove', this.pointerMove);
		window.addEventListener('pointerdown', this.pointerContact, { capture: true, passive: true });
		window.addEventListener('pointerup', this.pointerUp);
		window.addEventListener('pointercancel', this.pointerUp);
		window.addEventListener('pointerleave', this.pointerLeave);
		window.addEventListener('blur', this.pointerLeave);
		document.addEventListener('visibilitychange', this.visibilityChange);
		this.backgroundCanvas.addEventListener('pointerdown', this.pointerDown, { capture: true });
		window.addEventListener('click', this.detailClick, true);
		window.addEventListener('dblclick', this.detailDoubleClick, true);
		window.addEventListener('touchstart', this.touchStart, { capture: true, passive: false });
		window.addEventListener('touchmove', this.touchMove, { capture: true, passive: false });
		window.addEventListener('touchend', this.touchEnd, true);
		window.addEventListener('touchcancel', this.touchEnd, true);
		window.addEventListener('wheel', this.wheel, {
			capture: true,
			passive: false
		});
		if (this.spaceMouseEnabled) void this.initializeSpaceMouse();
		this.requestRender();
	}

	/** Releases listeners, DOM layers, scene resources, controls, and GPU allocations. */
	dispose() {
		this.meter?.dispose();
		this.meter = undefined;
		this.portalUpdate = undefined;
		this.closePortal(false);
		this.heroPreload?.clear();
		this.previews?.dispose();
		this.cancelHeroJourney();
		this.spatialHero?.dispose(); this.spatialHero = undefined;
		this.suspendedHero?.dispose(); this.suspendedHero = undefined;
		if (this.disposed) return;
		this.disposed = true;
		this.stagedPreparationAbort.abort();
		if (this.stagedPreparationIdle) {
			if (this.stagedPreparationFallback) clearTimeout(this.stagedPreparationIdle);
			else window.cancelIdleCallback(this.stagedPreparationIdle);
		}
		this.releaseDeviceOrientation?.();
		this.unsubscribeDeviceOrientation?.();
		this.releaseDetailSensorHold?.();
		this.releaseDetailSensorHold = undefined;
		this.releaseSpatialCapture();
		this.container.removeAttribute('data-stage-scroll-rendering');

		window.removeEventListener('resize', this.resize);
		window.visualViewport?.removeEventListener('resize', this.resize);
		this.stopScrollFrames?.();
		this.stopScrollFrames = undefined;
		window.removeEventListener(STAGE_PANEL_LAYOUT_EVENT, this.requestPanelLayoutSync);
		window.removeEventListener(STAGE_PANEL_VISUAL_EVENT, this.requestPanelVisualSync);
		window.removeEventListener('pointermove', this.pointerMove);
		window.removeEventListener('pointerdown', this.pointerContact, { capture: true });
		window.removeEventListener('pointerup', this.pointerUp);
		window.removeEventListener('pointercancel', this.pointerUp);
		window.removeEventListener('pointerleave', this.pointerLeave);
		window.removeEventListener('blur', this.pointerLeave);
		document.removeEventListener('visibilitychange', this.visibilityChange);
		this.backgroundCanvas.removeEventListener('pointerdown', this.pointerDown, {
			capture: true
		});
		window.removeEventListener('wheel', this.wheel, { capture: true });
		window.removeEventListener('click', this.detailClick, true);
		window.removeEventListener('dblclick', this.detailDoubleClick, true);
		window.removeEventListener('touchstart', this.touchStart, true);
		window.removeEventListener('touchmove', this.touchMove, true);
		window.removeEventListener('touchend', this.touchEnd, true);
		window.removeEventListener('touchcancel', this.touchEnd, true);
		if (this.renderRequestId) cancelAnimationFrame(this.renderRequestId);
		this.renderRequestId = 0;
		if (this.scrollEndTimer) window.clearTimeout(this.scrollEndTimer);
		this.scrollEndTimer = 0;
		this.interaction.dispose();
		this.releasePage();
		this.tintGeometry?.dispose();
		this.tintMaterial?.dispose();
		this.pipeline.disposeSceneCapture();
		this.pageBinding.clearMeasurements();
		this.pageBinding.viewportRect = undefined;
		this.releaseModel();
		this.catalogLayer?.dispose();
		this.detailWorld?.dispose();
		this.prefetchedWorld?.release();
		this.assets.dispose();
		this.spatialElements.clear();
		this.preparationGate.setPaused(false);
		this.preparation?.dispose();
		this.detailPreparationGate.setPaused(false);
		this.presentation.disposeEnvironment();
		this.environments?.dispose();
		this.pipeline.dispose();
		this.renderer.dispose();
		this.backgroundCanvas.remove();

		this.cssRenderer.domElement.remove();
		this.flatPanelLayer.remove();
		this.sectionCallouts.dispose(); this.inspection.dispose();
		this.nativePanelLayer.remove();
	}

	/** Page DOM is a replaceable binding, not the owner of the device or element cache. */
	releasePage() {
		this.detailStory.reset(); this.storyContacts.clear();
		this.modelSequence.reset();
		this.retainedSteps?.(0);
		this.pipeline.releaseSequenceTransition();
		// Window-level driver focus belongs only to the mounted detail viewer.
		this.interaction.disconnectSpaceMouse();
		this.zoomFilters.cancel();
		cancelAnimationFrame(this.zoomPreparationFrame);
		this.zoomPreparationFrame = 0;
		this.deferredZoomPreparation = false;
		this.deferredScrollWarmup = undefined;
		this.pageBinding.invalidate();
		this.pageModelReady = false;
		this.presentation.cancelRequests();
		this.minimapController.dispose();
		this.panels.release();
		this.inkOwner = undefined;
		this.pageBinding.release();
		this.fallbackPanelOptions = [];
		this.interaction.releasePage();
		this.sectionCallouts.clear(); this.inspection.clear();
		this.detailTimeline.reset(); this.sectionSampleKey = '';
		this.heroParallax.reset();
		this.requestPanelSync();
	}

	/** A failed page binding owns no model or panels; the device/cache remain reusable. */
	discardFailedPage() {
		this.releasePage();
		this.releaseModel();
		this.pipeline.disposeSceneCapture();
		this.finishCatalogGeometry();
		// With no viewport the catalog path clears its overlay instead of retaining
		// the last transition frame while the semantic page shows its poster.
		this.renderFrame(true);
	}

	private rememberDomHome(element: HTMLElement) {
		return this.panels.rememberDomHome(element);
	}

	resolvePanelSurface(element: HTMLElement) {
		return (
			this.panelTargets.find(
				(target) => target.content === element || target.content.contains(element)
			)?.frame ??
			element.closest<HTMLElement>('[data-catalog-card]') ??
			element
		);
	}

	capturePanelSurface(element: HTMLElement) {
		if (element.closest('[data-carousel-spatial-element]')) {
			const bounds = element.matches('.summary') ? element :
				(element.closest<HTMLElement>('[data-spatial-presentation-root]') ?? element);
			const surface = bounds.querySelector<HTMLElement>('.spatial-summary-surface');
			return captureCssSurface(bounds, surface ?? bounds, surface ? undefined : '::before');
		}
		if (element.hasAttribute('data-catalog-dock-surface')) {
			const header = element.closest<HTMLElement>('[data-spatial-element-sticky-header]');
			if (header) return captureCssSurface(element, header, '::before');
		}
		const panel = this.panelTargets.find(
			(target) => target.content === element || target.content.contains(element)
		);
		if (!panel) return captureCssSurface(element);
		const surface = panel.surfaceElement;
		const rect = surface.getBoundingClientRect();
		const bounds =
			rect.width > 0 && rect.height > 0 && getComputedStyle(surface).visibility !== 'hidden'
				? surface
				: panel.frame;
		const paint = captureCssSurface(bounds, surface, '::before');
		const runtime = this.panelRuntimes[this.panelTargets.indexOf(panel)];
		if (runtime && !panel.minimap && runtime.domRenderMode === 'spatial') {
			runtime.group.updateWorldMatrix(true, false);
			const { width, height } = runtime.options;
			const corners = [
				[-width / 2, height / 2],
				[width / 2, height / 2],
				[width / 2, -height / 2],
				[-width / 2, -height / 2]
			].map(([x, y]) => {
				const point = new THREE.Vector3(x, y, 0)
					.applyMatrix4(runtime.group.matrixWorld)
					.project(this.panelCamera);
				return new THREE.Vector2(
					((point.x + 1) * innerWidth) / 2,
					((1 - point.y) * innerHeight) / 2
				);
			}) as unknown as CssProjectionQuad;
			return { ...paint, corners };
		}
		return paint;
	}

	/** Project authored DOM depth inside the actual CSS3D object, without flattening its type. */
	capturePanelElement(element: HTMLElement) {
		const runtime = this.panelRuntimes.find(
			(panel) => panel.domRenderMode === 'spatial' && panel.content?.element.contains(element)
		);
		const content = runtime?.content;
		if (!content) return;
		const root = content.element;
		const size = (node: HTMLElement) => ({
			width: Number.parseFloat(getComputedStyle(node).width) || node.offsetWidth,
			height: Number.parseFloat(getComputedStyle(node).height) || node.offsetHeight
		});
		const { width, height } = size(element);
		const rootSize = size(root);
		if (!width || !height || !rootSize.width || !rootSize.height) return;
		content.updateWorldMatrix(true, false);
		const project = (x: number, y: number) => {
			let point = new DOMPoint(x, y, 0);
			for (let node: HTMLElement | null = element; node && node !== root;) {
				const style = getComputedStyle(node);
				const origin = style.transformOrigin.split(' ').map(Number.parseFloat);
				const matrix = new DOMMatrix(style.transform === 'none' ? undefined : style.transform);
				point = new DOMPoint(
					point.x - origin[0],
					point.y - origin[1],
					point.z - (origin[2] || 0)
				).matrixTransform(matrix);
				point.x += origin[0] + node.offsetLeft;
				point.y += origin[1] + node.offsetTop;
				point.z += origin[2] || 0;
				node = node.offsetParent as HTMLElement | null;
				if (!node || (node !== root && !root.contains(node))) return;
			}
			const projected = new THREE.Vector3(
				point.x - rootSize.width / 2,
				rootSize.height / 2 - point.y,
				point.z
			)
				.applyMatrix4(content.matrixWorld)
				.project(this.panelCamera);
			return { x: ((projected.x + 1) * innerWidth) / 2, y: ((1 - projected.y) * innerHeight) / 2 };
		};
		const corners = [project(0, 0), project(width, 0), project(width, height), project(0, height)];
		if (corners.some((point) => !point)) return;
		return { width, height, corners: corners as unknown as CssProjectionQuad };
	}

	/** Updates appearance in place. Model leases, camera, interaction and page navigation stay intact. */
	updateAppearance(options: {
		pageBackground?: string;
		background?: Partial<BackgroundSettings>;
		interactionTheme?: Partial<StageInteractionTheme>;
		panels?: StagePanelTarget[];
	}) {
		if (this.disposed) return;
		this.pageBackground = options.pageBackground ?? '#ffffff';
		this.pipeline.setPageBackground(this.pageBackground);
		this.catalogLayer?.setPageBackground(this.pageBackground);
		this.catalogLayer?.refreshPanelAppearance();
		this.backgroundSettings = { ...DEFAULT_BACKGROUND, ...options.background };
		if (this.appliedEnvironment) {
			this.backgroundScene.background = this.backgroundSettings.blurriness <= 0
				? this.appliedEnvironment.source : this.appliedEnvironment.target.texture;
		}
		this.backgroundScene.backgroundBlurriness = this.backgroundSettings.blurriness;
		if (this.tintMaterial) {
			this.tintMaterial.color.set(this.backgroundSettings.tint);
			this.tintMaterial.opacity = this.backgroundSettings.tintIntensity;
		}
		const previousExcludeMesh = this.interactionTheme.excludeMesh;
		Object.assign(this.interactionTheme, DEFAULT_INTERACTION_THEME, { excludeMesh: undefined }, options.interactionTheme);
		this.pipeline.updateInteractionTheme();
		if (previousExcludeMesh !== this.interactionTheme.excludeMesh && this.model) {
			const pickModel = this.refinementState === 'high' && this.highPose ? this.highPose : this.model;
			this.collectModelPickTargets(pickModel);
			this.pipeline.createModelOutline(pickModel);
		}
		const changed: number[] = [];
		let surfaceChanged = false;
		for (const next of options.panels ?? []) {
			const index = this.panelTargets.findIndex((target) => target.frame === next.frame);
			const target = this.panelTargets[index];
			if (!target) continue; // Navigation owns newly registered panels.
			const appearance = (panel: StagePanelTarget) => JSON.stringify([
				panel.options, panel.minimap, panel.surface, panel.contentInset, panel.nativeContent
			]);
			if (appearance(target) === appearance(next)) continue;
			surfaceChanged ||= target.surface !== next.surface || target.nativeContent !== next.nativeContent;
			Object.assign(target, next);
			changed.push(index);
		}
		if (changed.length) {
			this.fallbackPanelOptions = this.panelTargets
				.filter((target) => target.surface === 'glass' || target.minimap).map((target) => target.options);
			this.pipeline.syncPanelBlurCaptures();
			if (surfaceChanged) {
				// Surface/DOM ownership changes move the entire live root, never its children or scene.
				this.minimapController.dispose();
				this.panels.release();
				this.createPanels();
			} else for (const index of changed) {
				const target = this.panelTargets[index];
				const measured = this.getMeasuredPanelOptions(target, true);
				if (this.panelRuntimes[index]?.glass) this.replacePanel(index, measured);
				else if (this.panelRuntimes[index]) this.panelRuntimes[index].options = resolveLiquidGlassPanelOptions(measured);
				this.createMinimap(index, target.minimap);
			}
			this.panelMeasurementsDirty = this.layoutDirty = true;
		}
		this.requestRender();
	}

	async updatePage(options: StageExperienceOptions) {
		if (this.disposed) return;
		if ('renderSettings' in options) this.pipeline.setRenderSettings(options.renderSettings);
		this.pageBackground = options.pageBackground ?? '#ffffff';
		this.pipeline.setPageBackground(this.pageBackground);
		this.catalogLayer?.setPageBackground(this.pageBackground);
		this.releasePage();
		const generation = this.pageBinding.token;
		const profile = resolveStageProfile(options, { glb: this.glb, hdr: this.hdr });
		this.modelSequence.configure(options.modelSequence?.key, options.modelSequence);
		this.sequencePreviewRole = false;
		this.pageBinding.attach(options.panels, options.viewport);
		if (!this.adoptedForward && !this.returnToSpatialHero && this.suspendedHero) {
			this.suspendedHero.dispose();
			this.suspendedHero = undefined;
		}
		this.profile = profile;
		if (this.flight?.forward && !this.flight.matches(profile)) this.stopFlight();
		this.bindDetailWorld();
		this.hdr = profile.hdr;
		this.backgroundSettings = profile.background;
		this.presentation.readiness.reset(Boolean(options.deferDetailPreparation));
		if (this.catalogPresentation.active) this.catalogBackgroundReveal.value = 0;
		this.heroIsPresented = options.heroIsPresented ?? (() => true);
		if (this.catalog && this.viewportTarget && !this.deferDetailPreparation) {
			this.presentation.readiness.attach(
				this.preparation.prepare({
					hdr: this.hdr,
					background: this.backgroundSettings,
					glb: options.glb ?? this.glb,
					lodPair: options.lodPair,
					model: options.model
				})
			);
		} else {
			this.presentation.readiness.attach(undefined);
			this.preparation.dispose();
			if (!this.deferDetailPreparation) await this.loadEnvironment();
		}
		if (this.disposed || !this.pageBinding.isCurrent(generation)) return;
		this.fallbackPanelOptions = this.panelTargets
			.filter((panel) => panel.surface === 'glass' || Boolean(panel.minimap))
			.map((panel) => panel.options);
		const requestedModelKey = profile.modelKey;
		this.lodPair = profile.lodPair;
		this.glb = profile.glb;
		this.modelSettings = profile.model;
		this.cameraSettings = profile.camera;
		this.excludedMeshNames = new Set(this.modelSettings.excludeMeshes ?? []);
		if (this.viewportTarget && (this.loadedModelKey !== requestedModelKey || !this.model))
			await this.loadModel();
		if (!this.viewportTarget) this.releaseModel();
		if (this.disposed || generation !== this.pageBinding.token) return;
		if (this.viewportTarget && this.model) this.fitModelCamera();
		this.pageModelReady = Boolean(this.viewportTarget && this.model);
		if (this.pageModelReady) this.startHighRequest();
		this.pipeline.disposeSceneCapture();
		if (!this.catalog || this.viewportTarget) this.pipeline.createSceneCapture();
		this.createPanels();
		this.observePanelTargets();
		this.resizeRenderer();
		// Navigation needs the visible full-quality frame, not future scroll/zoom variants.
		// Direct/zoomed entries keep eager warming; ordinary handoffs warm after their final paint.
		const heroTransfer = this.heroMotion || Boolean(this.spatialCapture && this.spatialHero);
		this.deferredZoomPreparation = this.catalogPresentation.active && (heroTransfer || this.panelUiFocus === 0);
		const prepareZoom = !this.deferredZoomPreparation && (!this.catalog || !!this.viewportTarget);
		if (prepareZoom) this.pipeline.warmRenderTargetSets();
		this.renderFrame(true);
		if (prepareZoom) await this.pipeline.prepareZoomEffects();
		if (this.disposed || !this.pageBinding.isCurrent(generation)) return;
		// A submitted Low/panel frame is not yet GPU-ready. Drain the required binding work
		// before the navigation bridge starts motion, especially on the first cold DETAIL.
		const device = (this.renderer.backend as unknown as { device?: GPUDevice }).device;
		// Finish first-use pipeline compilation while the camera is stationary.
		// Otherwise a cold WebGPU queue can stall the second moving frame.
		if (!heroTransfer || this.flight) await device?.queue.onSubmittedWorkDone();
		if (this.disposed || generation !== this.pageBinding.token) return;
		if (this.spaceMouseEnabled && this.viewportTarget) void this.initializeSpaceMouse();
	}

	setCatalogSpatialElements(brandId: string, items: SpatialListItem[]) {
		this.catalogLayer ??= new CatalogSpatialElementLayer(this.assets, () => this.requestRender(), () => this.interactionTheme);
		this.catalogLayer.setPageBackground(this.pageBackground);
		this.catalogLayer.setExitOpacity(
			this.returnSpatialElement
				? this.catalogPresentation.enterOpacity
				: this.catalogPresentation.exitOpacity,
			this.catalogPresentation.active
		);
		// Svelte can bind the listing before either end of a scene flight
		// registers. Avoid duplicate slot measurement and GLB decode in that
		// interval. The first regular catalog frame drains the pending queue.
		const transferring = !!this.spatialHero?.entering || this.previews.transferring ||
			(this.returnToSpatialHero && !!this.flight);
		return this.catalogLayer.setSpatialElements(brandId, items, transferring);
	}

	/** Finish required DETAIL GPU preparation before its first visible reveal frame.
	 * Binding happens with enterOpacity=0, which intentionally skips minimaps and
	 * panel blur passes. Borrow fractional/end-point alpha to prepare both real
	 * material owners, restore all presentation state synchronously, then fence.
	 */
	async prepareStagedReveal(signal?: AbortSignal): Promise<boolean> {
		if (this.disposed || signal?.aborted || !this.catalogPresentation.active) return false;
		const generation = this.pageBinding.token;
		const owner = {};
		const pageBackground = this.pageBackground;
		this.presentation.invalidateSceneEndpoints();
		this.stagedSceneCacheOwner = this.stagedRevealPreparing = owner;
		const presentation = this.catalogPresentation;
		const backgroundReveal = this.catalogBackgroundReveal.value;
		let prepared = true;
		let succeeded = false;
		let ticket: import('./SpatialElementRefinement.js').SceneEndpointTicket | undefined;
		let scrollWarmup: DeferredScrollWarmup | undefined;
		this.deferredScrollWarmup = undefined;
		try {
			try {
				// List/Card does not necessarily flush after binding. Adopt only already-ready
				// asynchronous High; this starts no loading and advances neither p nor q.
				if (this.pageModelReady && this.catalogHandoff && this.catalogMotionComplete && !this.catalogDockTarget &&
					this.catalogMode !== 'synchronous' && this.pagePreparation?.highState === 'ready') this.adoptPreparedHigh();
				// Programmatic dock restoration may still own the temporary scroll targets.
				// The reveal uses full quality; do not let its settle timer select cold targets.
				this.pipeline.setScrollRenderQuality(false);
				this.syncPanelLayouts();
				for (const opacity of [0.5, 1]) {
					this.catalogPresentation = {
						...presentation, enterOpacity: opacity, sharedOpacity: opacity
					};
					this.catalogBackgroundReveal.value = opacity;
					this.updatePanelPointerInteraction(0);
					if (!this.pipeline.warmRevealFrame()) { prepared = false; break; }
				}
				if (prepared && this.deferredZoomPreparation && !this.catalogDockTarget && !this.refinement) {
					const model = this.model, low = this.presentation.assetInstance, high = this.highInstance,
						environment = this.scene.environment, background = this.backgroundScene.background;
					scrollWarmup = this.pipeline.captureDeferredScrollWarmup(() =>
						!this.disposed && !signal?.aborted && this.pageBinding.isCurrent(generation) && this.pageModelReady && this.detailMediaActive &&
						this.model === model && this.presentation.assetInstance === low && this.highInstance === high && !this.refinement &&
						this.scene.environment === environment && this.backgroundScene.background === background && this.pageBackground === pageBackground);
				}
				// Shader/target warm-up is finished. Only now capture final endpoint pixels.
				if (prepared && !this.detailWorld && this.catalogHandoff && this.catalogMotionComplete && !this.catalogDockTarget &&
					(this.renderer.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend) {
					try {
						ticket = this.pipeline.withSceneCapture(() => {
							const target = this.renderer.getRenderTarget()!;
							const width = target.width, height = target.height;
							return this.presentation.prepareSceneEndpoints(this.renderer, this.scene, this.camera,
								this.pagePreparation?.environment.value?.target.texture,
								(p) => { const previous = this.catalogBackgroundReveal.value; this.catalogBackgroundReveal.value = p;
									try { this.pipeline.renderStageContents(); } finally { this.catalogBackgroundReveal.value = previous; } },
								() => !this.disposed && !signal?.aborted && this.stagedSceneCacheOwner === owner && this.pageBinding.isCurrent(generation) &&
									this.catalogPresentation.active && !this.catalogDockTarget && this.detailMediaActive &&
									this.pageBackground === pageBackground && this.pipeline.isSceneCaptureCurrent(target, width, height),
								[this.backgroundScene, this.tintScene], [this.tintCamera]);
						});
					} catch (error) { console.warn('Optional staged scene endpoint preparation failed; retaining live rendering', error); }
				}
			} finally {
				this.catalogPresentation = presentation;
				this.catalogBackgroundReveal.value = backgroundReveal;
				this.updatePanelPointerInteraction(0);
			}
			if (!prepared) return false;
			const device = (this.renderer.backend as unknown as { device?: GPUDevice }).device;
			await device?.queue.onSubmittedWorkDone();
			if (this.disposed || signal?.aborted || !this.pageBinding.isCurrent(generation) || this.stagedSceneCacheOwner !== owner) return false;
			// A live Low/High write during the fence invalidates its ticket even with the same page generation.
			ticket?.commit();
			this.deferredScrollWarmup = scrollWarmup;
			succeeded = true;
			return true;
		} finally {
			if (this.stagedRevealPreparing === owner) this.stagedRevealPreparing = undefined;
			if (!succeeded) ticket?.cancel();
		}
	}

	setCatalogTransitionPresentation(state: CatalogTransitionPresentation) {
		if (!state.active) { this.stagedSceneCacheOwner = undefined; this.presentation.invalidateSceneEndpoints(); }
		if (!state.active) this.scheduleZoomPreparation();
		this.catalogPresentation = normalizeCatalogPresentation(state);
		for (const entry of this.exitingMinimaps) {
			this.setMinimapDisplayModelOpacity(entry.minimap, entry.opacity * state.exitOpacity);
			entry.ring.material.opacity = entry.ringOpacity * state.exitOpacity;
		}
		if (this.presentation.readiness.acceptsClockOpacity())
			this.catalogBackgroundReveal.value = this.catalogPresentation.active
				? (this.catalogPresentation.backgroundOpacity ?? this.catalogPresentation.enterOpacity)
				: 1;
		if (this.catalogMode === 'synchronous' && this.catalogHandoff) {
			this.catalogLayer?.setHighHandoff(
				this.highPose,
				this.catalogBlend,
				state.geometryOpacity ?? 0,
				this.pagePreparation?.environment.value?.target.texture
			);
			if (this.catalogBlend && (state.geometryOpacity ?? 0) > 0 && !this.catalogMotionComplete) {
				this.presentation.markRefinement('refining', this.catalogBlend.frames);
			}
		}
		this.catalogLayer?.setExitOpacity(
			this.returnSpatialElement
				? this.catalogPresentation.enterOpacity
				: this.catalogPresentation.exitOpacity,
			this.catalogPresentation.active
		);
		if (this.returnProjection && !this.heroMotion)
			this.spatialCapture?.setTarget(
				this.returnProjection,
				this.returnProgress,
				state.geometryOpacity ?? 0
			);
		if (this.outgoingBackground)
			this.backgroundCanvas.style.opacity = String(state.active ? state.exitOpacity : 0);
		this.requestRender();
	}

	private scheduleZoomPreparation() {
		if (!this.deferredZoomPreparation || this.zoomPreparationFrame || this.disposed) return;
		const generation = this.pageBinding.token;
		// A nested RAF lets the final transition frame paint before optional work starts.
		this.zoomPreparationFrame = requestAnimationFrame(() => {
			this.zoomPreparationFrame = requestAnimationFrame(() => {
				this.zoomPreparationFrame = 0;
				if (this.disposed || !this.pageBinding.isCurrent(generation) || this.catalogPresentation.active) return;
				this.deferredZoomPreparation = false;
				const scrollWarmup = this.deferredScrollWarmup;
				this.deferredScrollWarmup = undefined;
				void (async () => {
					if (!scrollWarmup || !this.pipeline.warmInactiveScrollTargetSet(scrollWarmup))
						this.pipeline.warmRenderTargetSets();
					await this.pipeline.prepareZoomEffects();
					if (!this.disposed && this.pageBinding.isCurrent(generation)) this.requestRender();
				})().catch(error => {
					// Rendering still prepares effects on demand if optional warming fails.
					if (!this.disposed && this.pageBinding.isCurrent(generation))
						console.warn('Optional zoom preparation failed', error);
				});
			});
		});
	}

	private scheduleStagedPreparation() {
		if (this.disposed || this.stagedPreparationIdle || this.catalogHandoff || this.scrollActive ||
			this.catalogPresentation.active || this.pipeline.backgroundOutputHeld ||
			!this.catalogLayer?.needsStagedPreparation(this.renderer, this.pipeline.ensureCatalogWarmOutputContext())) return;
		const prepare = () => {
			this.stagedPreparationIdle = 0;
			if (this.disposed || this.catalogHandoff || this.scrollActive || this.catalogPresentation.active || this.pipeline.backgroundOutputHeld) return;
			void this.preparationGate.run(() => {
				if (this.disposed || this.catalogHandoff || this.scrollActive || this.catalogPresentation.active || this.pipeline.backgroundOutputHeld) return;
				return this.catalogLayer?.prepareStagedNavigation(this.renderer, this.pipeline.ensureCatalogWarmOutputContext());
			}, this.stagedPreparationAbort.signal).catch(() => {
				// Early navigation remains unavailable; ordinary routing still works.
			}).finally(() => {
				// Models can finish their first render while another actor's GPU work
				// is pending. Recheck once idle instead of waiting for a new input frame.
				this.scheduleStagedPreparation();
			});
		};
		this.stagedPreparationFallback = !window.requestIdleCallback;
		this.stagedPreparationIdle = window.requestIdleCallback
			? window.requestIdleCallback(prepare, { timeout: 1000 }) : window.setTimeout(prepare, 50);
	}

	/** Reports actual applied GPU alpha for browser verification without layout or style reads. */
	getCatalogPresentation() {
		const triangles = (root?: Object3D) => {
			let count = 0;
			root?.traverse((child) => {
				if (isMesh(child))
					count +=
						(child.geometry.index?.count ?? child.geometry.getAttribute('position')?.count ?? 0) /
						3;
			});
			return count;
		};
		return {
			mode: this.catalogMode ?? null,
			exitingMinimaps: this.exitingMinimaps.map(({ capture, minimap }) => ({
				...capture.getSnapshot(),
				opacity: minimap.displayOpacity
			})),
			preparation: this.preparation?.current
				? {
						background: this.preparation.current.backgroundState,
						high: this.preparation.current.highState,
						timings: this.preparation.current.timings,
						key: this.preparation.current.key
					}
				: null,
			channels: { ...this.catalogPresentation },
			backgroundReveal: this.catalogBackgroundReveal.value,
			backgroundPrepared: this.catalogBackgroundPrepared,
			handoffPoint: this.getCatalogGeometryPoint(),
			representations: {
				sceneEndpointCache: this.presentation.getSceneEndpointStats(),
				retainedBlendTargets: this.returnBlend?.targetCount ?? 0,
				state: this.refinementState,
				hero: this.model ? (this.refinementState === 'high' ? 'high' : 'low') : null,
				minimap: this.minimaps.size ? 'low' : null,
				frames: this.refinementFrames,
				temporaryTargets: this.refinement?.targetCount ?? 0,
				heroTriangles: triangles(
					this.refinementState === 'high' ? this.highPose : this.assetInstance?.scene
				),
				minimapTriangles: [...this.minimaps.values()].map((minimap) =>
					triangles(minimap.displayModel)
				),
				lowUrl: this.lodPair?.low.url ?? this.glb,
				highUrl: this.lodPair?.high.url ?? null
			},
			model: {
				loadedKey: this.loadedModelKey ?? null,
				ready: this.pageModelReady,
				handoff: this.catalogHandoff
			},
			panels: this.panelRuntimes.map((panel) => {
				const backdrop = panel.glass?.group.children.find(
					(child) => isMesh(child) && child.renderOrder === 3
				);
				return {
					group: panel.transitionGroup ?? null,
					surface: panel.surface,
					transitionOpacity: this.getPanelTransitionOpacity(panel),
					glassOpacity:
						backdrop && isMesh(backdrop) ? (getMeshMaterials(backdrop)[0]?.opacity ?? null) : null,
					visible: panel.group.visible
				};
			}),
			minimaps: [...this.minimaps.values()].map((minimap) => ({
				group: this.panelRuntimes[minimap.panelIndex]?.transitionGroup ?? null,
				transitionOpacity: this.getPanelTransitionOpacity(this.panelRuntimes[minimap.panelIndex]),
				modelOpacity: minimap.displayOpacity,
				materialOpacities: minimap.displayMaterials.map(({ material }) => material.opacity),
				ringOpacity: minimap.overlayRing.material.opacity,
				compositeOpacity: minimap.overlayVisibility.value,
				visible: minimap.layer.visible
			}))
		};
	}

	/** Exercises the actual WebGPU loss callback; exposed only by the opt-in test controller. */
	loseDeviceForTest() {
		const device = (this.renderer.backend as unknown as { device?: GPUDevice }).device;
		if (!device) throw new Error('A native WebGPU device is required');
		device.destroy();
	}

	private getPanelTransitionOpacity(panel?: StagePanelRuntime) {
		if (panel?.content?.element.closest('[data-catalog-shell-continuous]')) return 1;
		return getCatalogTransitionOpacity(this.catalogPresentation, panel?.transitionGroup);
	}

	private captureCatalogGeometry(spatialElementId: string) {
		this.catalogMotionComplete = false;
		this.catalogHandoff = this.catalogLayer?.capture(spatialElementId) ?? false;
		if (this.catalogHandoff) this.detailPreparationGate.setPaused(true);
		return this.catalogHandoff;
	}

	/** Content-to-content motion owns only the prepared Low representation. */
	captureContentGeometry(spatialElementId: string, secondary: CatalogParticipantEndpoint[] = []) {
		if (!this.captureCatalogGeometry(spatialElementId)) return false;
		if (!this.adoptCatalogPresentation({ spatialElementId, kind: 'content' })) return false;
		this.outgoingBackground = false;
		for (const source of secondary.slice(0, 4)) {
			if (!this.catalogLayer?.capture(source.spatialElementId, source.occurrence)) continue;
			const moving = this.catalogLayer.detachHandoff();
			if (!moving) continue;
			const environment = this.environments.pinTexture(moving.environment);
			const capture = new SpatialGeometryCapture(moving.model, moving.projection, {
				environment: moving.environment,
				environmentIntensity: moving.projection.environmentIntensity,
				referencePoint: moving.referencePoint,
				lights: [],
				release: () => {
					environment?.release();
					moving.release();
				}
			});
			this.contentSecondaries.push({ source, capture });
		}
		return true;
	}

	prepareContentParticipants(pairs: CatalogParticipantPair[]) {
		const retained: typeof this.contentSecondaries = [];
		const targets: CatalogParticipantEndpoint[] = [];
		const prepared: CatalogParticipantPair[] = [];
		for (const entry of this.contentSecondaries) {
			const pair = pairs.find(
				(p) =>
					p.source.spatialElementId === entry.source.spatialElementId &&
					p.source.occurrence === entry.source.occurrence
			);
			const target =
				pair &&
				this.catalogLayer?.getDestinationProjection(pair.target.spatialElementId, pair.target.occurrence);
			if (!target || !pair) {
				entry.capture.dispose();
				continue;
			}
			entry.target = target;
			retained.push(entry);
			targets.push(pair.target);
			prepared.push(pair);
		}
		this.contentSecondaries = retained;
		this.catalogLayer?.setDestinationOccurrences(targets);
		this.presentation.readiness.useSynchronousMotion();
		this.preparationGate.setPaused(true);
		this.requestRender();
		return prepared;
	}

	/** Rebase matching neighbours from their submitted pose; release unmatched owners once. */
	adoptContentParticipants(pairs: CatalogParticipantPair[]) {
		this.contentSecondaries = this.contentSecondaries.filter((entry) => {
			const pair = pairs.find(
				(pair) =>
					pair.source.spatialElementId === entry.source.spatialElementId &&
					pair.source.occurrence === entry.source.occurrence
			);
			if (!pair) {
				entry.capture.dispose();
				return false;
			}
			entry.capture.freeze();
			entry.source = pair.target;
			entry.target = undefined;
			return true;
		});
		this.catalogLayer?.setDestinationOccurrences([]);
	}

	promoteContentParticipant(source: CatalogParticipantEndpoint) {
		const entry = this.contentSecondaries.find(
			(entry) =>
				entry.source.spatialElementId === source.spatialElementId && entry.source.occurrence === source.occurrence
		);
		if (!entry) return false;
		this.spatialCapture?.dispose();
		this.spatialCapture = entry.capture;
		this.contentSecondaries = this.contentSecondaries.filter((candidate) => candidate !== entry);
		this.returnSpatialElement = source.spatialElementId;
		this.catalogLayer?.setDestinationSpatialElement(source.spatialElementId);
		return true;
	}

	getCatalogGeometryPoint() {
		return this.spatialCapture?.getPoint() ?? this.catalogLayer?.getHandoffPoint() ?? null;
	}

	/** Lease the last submitted element frame before another page binding can release it. */
	adoptCatalogPresentation(destination: CatalogGeometryDestination, restoreSourceOnCancel = false) {
		const { spatialElementId } = destination;
		const reverse = destination.kind === 'content';
		if (!this.spatialCapture) {
			const moving = this.catalogLayer?.detachHandoff();
			if (moving) {
				const high = this.highInstance;
				const highPose = this.highPose;
				const blend = this.catalogBlend;
				const transferredHigh = this.presentation.takeHigh();
				const environment = this.environments.pinTexture(moving.environment);
				const highEnvironment = this.environments.pinTexture(moving.highEnvironment ?? null);
				const generation = this.pageBinding.token;
				const parent = highPose?.parent;
				if (highPose) moving.model.add(highPose);
				this.spatialCapture = new SpatialGeometryCapture(moving.model, moving.projection, {
					environment: moving.environment,
					highEnvironment: moving.highEnvironment,
					environmentIntensity: moving.projection.environmentIntensity,
					referencePoint: moving.referencePoint,
					lights: [],
					high: highPose,
					blend,
					highWeight: blend ? (this.catalogPresentation.geometryOpacity ?? 0) : 0,
					release: () => {
						environment?.release();
						highEnvironment?.release();
						if (!this.disposed && this.pageBinding.token === generation && parent && highPose) {
							parent.add(highPose);
							if (transferredHigh) this.presentation.restoreHigh(transferredHigh);
							for (const child of parent.children) child.visible = child === highPose;
							moving.release();
							return false;
						}
						highPose?.removeFromParent();
						transferredHigh?.overrides.forEach(disposeMaterialOnly);
						high?.dispose();
						if (restoreSourceOnCancel && !this.disposed && this.pageBinding.token === generation) moving.restore();
						else moving.release();
					}
				});
			} else if (
				!(this.catalogDockTarget
					? this.captureDockPresentation(spatialElementId)
					: this.captureHeroPresentation())
			)
				return false;
		}
		this.stopFlight();
		this.spatialCapture!.freeze();
		this.returnProjection = undefined;
		this.returnSpatialElement = reverse ? spatialElementId : undefined;
		this.adoptedForward = !reverse;
		this.catalogLayer?.setDestinationSpatialElement(reverse ? spatialElementId : undefined);
		this.catalogMotionComplete = false;
		this.catalogHandoff = true;
		this.detailPreparationGate.setPaused(true);
		// Required Low binding must remain possible while the successor resolves.
		this.preparationGate.setPaused(false);
		if (reverse) {
			this.captureExitingMinimaps();
			if (this.pipeline.freezeBackground()) this.outgoingBackground = true;
		} else this.outgoingBackground = false;
		return true;
	}

	/** Transfer already prepared hero resources before releasePage/cancelHighRequest can dispose them. */
	captureHeroPresentation(completePartialBuild = false) {
		if (this.hasPartialModelSequence && !completePartialBuild) return false;
		if (!this.model || !this.pageModelReady || !this.stageViewportVisible || this.spatialCapture)
			return false;
		const highWeight =
			this.refinementState === 'high' ? 1 : (this.refinement?.presentedProgress ?? 0);
		const blend = this.returnBlend ?? this.catalogBlend ?? this.refinement;
		if (highWeight > 0 && !blend) return false;
		const model = this.model;
		const projection = captureSpatialElementProjection(model, this.camera);
		// The same retained instances complete their build during a return
		// to either a grid card or a shared scene.
		if (this.hasPartialModelSequence) {
			const roots = [this.assetInstance?.scene, this.highInstance?.scene].filter((root): root is Object3D => Boolean(root));
			this.retainedSteps = this.modelSequence.retainSteps(roots);
		}
		const transfer = this.presentation.takeHero()!;
		const highPose = transfer.high?.pose;
		const environment = this.environments.pinTexture(this.scene.environment);
		const generation = this.pageBinding.token;
		this.pageModelReady = false;
		this.spatialCapture = new SpatialGeometryCapture(model, projection, {
			environment: this.scene.environment,
			outlineTheme: this.modelHover && this.interaction.outlineOpacity > 0 ? {
				...this.interactionTheme, outlineOpacity: this.interactionTheme.outlineOpacity * this.interaction.outlineOpacity
			} : undefined,
			environmentIntensity: this.scene.environmentIntensity,
			lights: this.scene.children.filter(
				(child): child is THREE.Light => child instanceof THREE.Light
			),
			high: highPose,
			highWeight,
			blend,
			release: () => {
				environment?.release();
				if (!this.disposed && this.pageBinding.token === generation && !this.model) {
					// Cancellation before page release restores ownership to the still-live DETAIL.
					model.matrixAutoUpdate = true;
					this.presentation.restoreHero(transfer);
					this.scene.add(model);
					this.pageModelReady = true;
					return false;
				} else {
					this.presentation.disposeTransfer(transfer);
				}
			}
		});
		this.requestRender();
		return true;
	}

	getSpatialCapture() {
		return this.spatialCapture
			? {
					...this.spatialCapture.getSnapshot(),
					...this.flight?.stats,
					secondary: this.contentSecondaries.map((entry) => ({
						spatialElementId: entry.source.spatialElementId,
						occurrence: entry.source.occurrence,
						...entry.capture.getSnapshot()
					}))
				}
			: null;
	}

	private captureReturnGeometry(spatialElementId: string, returningToHero = false) {
		if (!this.captureHeroPresentation(true)) return false;
		this.returnToSpatialHero = returningToHero;
		this.captureExitingMinimaps();
		this.returnSpatialElement = spatialElementId;
		this.returnProgress = 0;
		if (returningToHero && this.detailWorld?.ready) this.startFlight(spatialElementId, false);
		// The suspended hero already owns the product. Do not fetch an
		// offscreen card with the same id as an additional return destination.
		if (!this.flight) this.catalogLayer?.setDestinationSpatialElement(spatialElementId);
		// A live world owns its own background. Only an isolated geometry needs a snapshot.
		if (!this.flight && this.pipeline.freezeBackground()) this.outgoingBackground = true;
		return true;
	}

	getDockProjection(allowViewportClipping = false) {
		const candidates = [...this.minimaps.values()].filter((minimap) => minimap.viewportVisible);
		if (candidates.length !== 1) return;
		const minimap = candidates[0];
		const rect = this.getProjectedMinimapModelRect(minimap);
		if (!rect) return;
		// Canonical dock fits can extend above the viewport (XS/S centers an 80px
		// fit in a 76px header). A known destination may be partially clipped;
		// reverse capture retains its stricter, wholly visible source requirement.
		if (allowViewportClipping
			? rect.width <= 0 || rect.height <= 0 || rect.x >= innerWidth || rect.y >= innerHeight ||
				rect.x + rect.width <= 0 || rect.y + rect.height <= 0
			: rect.x < 0 || rect.y < 0 || rect.x + rect.width > innerWidth || rect.y + rect.height > innerHeight) return;
		return {
			...captureSpatialElementProjection(minimap.spatialElementRoot, minimap.screenCamera),
			environmentIntensity: this.minimapScene.environmentIntensity
		};
	}

	private captureDockPresentation(spatialElementId: string, returningToHero = false) {
		if (this.spatialCapture || !this.assetInstance) return false;
		const candidates = [...this.minimaps.values()].filter((minimap) => minimap.viewportVisible);
		if (candidates.length !== 1) return false;
		const minimap = candidates[0];
		const projection = this.getDockProjection();
		if (!projection || minimap.displayOpacity < 0.999 || minimap.overlayProgress > 0.001)
			return false;
		const model = minimap.spatialElementRoot;
		if (this.hasPartialModelSequence)
			this.retainedSteps = this.modelSequence.retainSteps([model]);
		const parent = model.parent!;
		const low = this.assetInstance;
		const generation = this.pageBinding.token;
		const environment = this.environments.pinTexture(this.minimapScene.environment);
		this.presentation.takeLowInstance();
		this.spatialCapture = new SpatialGeometryCapture(model, projection, {
			environment: this.minimapScene.environment,
			environmentIntensity: this.minimapScene.environmentIntensity,
			lights: this.minimapScene.children.filter(
				(child): child is THREE.Light => child instanceof THREE.Light
			),
			release: () => {
				environment?.release();
				if (!this.disposed && this.pageBinding.token === generation) {
					this.presentation.restoreLowInstance(low);
					model.matrixAutoUpdate = true;
					model.updateMatrix();
					parent.add(model);
				} else {
					disposeMinimapModelMaterials(model);
					low.dispose();
				}
			}
		});
		this.returnToSpatialHero = returningToHero;
		this.returnSpatialElement = spatialElementId;
		this.returnProgress = 0;
		this.catalogLayer?.setDestinationSpatialElement(spatialElementId);
		this.requestRender();
		return true;
	}

	private prepareCatalogDestination(dock: boolean) {
		this.catalogDockTarget = dock;
		if (dock) {
			// Scroll restoration can dock the DOM after updatePage's submitted frame.
			// Its layout event invalidates the cache, but the next Stage RAF need not
			// have run before this binding handshake. Resolve the live destination
			// and its visibility/projection together, without drawing a GPU frame or
			// advancing hover animation while the retained source is held onscreen.
			this.syncPanelLayouts(true);
			this.updatePanelPointerInteraction(0);
		}
		if (this.adoptedForward) {
			if (dock) this.stopFlight();
			this.flight?.setDetail(this.detailWorld);
			this.returnProjection = dock
				? this.getDockProjection(true)
				: this.model
					? {
							...captureSpatialElementProjection(this.model, this.camera),
							environmentIntensity: this.scene.environmentIntensity
						}
					: undefined;
			return Boolean(this.returnProjection);
		}
		return !dock || Boolean(this.getDockProjection(true));
	}

	private prepareReturnDestination() {
		if (!this.returnSpatialElement || !this.spatialCapture) return false;
		if (this.returnToSpatialHero && this.getHeroEndpoint(this.returnSpatialElement)) {
			this.returnProjection = this.spatialHero?.prepareDestination(this.returnSpatialElement, this.renderer, !!this.flight);
			this.heroMotion = Boolean(this.returnProjection);
			if (this.flight) {
				if (this.returnProjection) {
					const hero = this.spatialHero?.canvas.closest('[data-spatial-hero]');
					this.flight.setBottom(hero?.getBoundingClientRect().bottom ?? innerHeight);
				} else this.stopFlight();
			}
			return Boolean(this.returnProjection);
		}
		this.stopFlight();
		// Lay out the suppressed matching actor before freezing its destination projection.
		this.catalogLayer?.setExitOpacity(1, true);
		this.flushCatalogFrame();
		this.returnProjection = this.catalogLayer?.getDestinationProjection(this.returnSpatialElement);
		this.catalogLayer?.setExitOpacity(this.catalogPresentation.enterOpacity, true);
		return Boolean(this.returnProjection);
	}

	/** Retain unshared rail geometry until its exit fade completes, independently of the page. */
	private captureExitingMinimaps() {
		if (this.exitingMinimaps.length) {
			for (const entry of this.exitingMinimaps) {
				entry.opacity = entry.minimap.displayOpacity;
				entry.ringOpacity = entry.ring.material.opacity;
			}
			return;
		}
		for (const minimap of this.minimaps.values()) {
			const model = minimap.spatialElementRoot;
			if (
				!minimap.viewportVisible ||
				minimap.displayOpacity <= 0 ||
				model === this.spatialCapture?.model
			)
				continue;
			const parent = model.parent;
			if (!parent) continue;
			const projection = captureSpatialElementProjection(model, minimap.screenCamera);
			const ring = minimap.overlayRing.clone();
			ring.geometry = minimap.overlayRing.geometry.clone();
			ring.material = minimap.overlayRing.material.clone();
			minimap.overlayRing.updateWorldMatrix(true, false);
			ring.matrixAutoUpdate = false;
			ring.matrix.copy(projection.model).invert().multiply(minimap.overlayRing.matrixWorld);
			const ringOpacity = ring.material.opacity;
			const environment = this.environments.pinTexture(this.minimapScene.environment);
			const lease = this.assets.acquire(
				this.lodPair?.low ?? {
					url: this.glb,
					format: 'glb',
					revision: 'legacy-unversioned',
					requirements: { decoders: ['draco'], extensions: [] }
				}
			);
			const generation = this.pageBinding.token;
			const opacity = minimap.displayOpacity;
			const capture = new SpatialGeometryCapture(model, projection, {
				environment: this.minimapScene.environment,
				environmentIntensity: this.minimapScene.environmentIntensity,
				lights: this.minimapScene.children.filter(
					(child): child is THREE.Light => child instanceof THREE.Light
				),
				release: () => {
					ring.removeFromParent();
					ring.geometry.dispose();
					ring.material.dispose();
					if (!this.disposed && generation === this.pageBinding.token) {
						model.matrixAutoUpdate = true;
						model.updateMatrix();
						parent.add(model);
						this.setMinimapDisplayModelOpacity(minimap, opacity);
					} else disposeMinimapModelMaterials(model);
					environment?.release();
					lease.release();
				}
			});
			model.add(ring);
			this.exitingMinimaps.push({ capture, minimap, opacity, ring, ringOpacity });
		}
	}

	releaseSpatialCapture() {
		this.stopFlight();
		this.retainedSteps = undefined;
		if (this.heroApproach) this.pipeline.endApproach();
		this.heroApproach = undefined;
		for (const entry of this.contentSecondaries) entry.capture.dispose();
		this.contentSecondaries = [];
		this.catalogLayer?.setDestinationOccurrences([]);
		for (const entry of this.exitingMinimaps) entry.capture.dispose();
		this.exitingMinimaps = [];
		const capture = this.spatialCapture;
		this.spatialCapture = undefined;
		capture?.dispose();
		this.requestRender();
	}

	setCatalogGeometryProgress(progress: number) {
		this.retainedSteps?.(THREE.MathUtils.smoothstep(progress, 0, 0.9));
		// Read compositor time on a paint frame, after Kit's layout task. A
		// document timeline sampled inside the task still reports its old time.
		if (this.heroApproach) {
			const framing = this.pipeline.endApproach();
			this.spatialCapture?.freeze(framing);
			this.heroApproach = undefined;
		}
		for (const entry of this.contentSecondaries)
			if (entry.target) entry.capture.setTarget(entry.target, progress, 0);
		if (this.returnProjection && this.spatialCapture) {
			this.returnProgress = progress;
			this.flight?.setTarget(this.returnProjection, progress);
			this.spatialCapture.setTarget(
				this.returnProjection,
				progress,
				this.adoptedForward ? progress : this.heroMotion ? 0 : (this.catalogPresentation.geometryOpacity ?? 0)
			);
			if (this.adoptedForward && progress >= 1) {
				if (this.flight) {
					this.adoptPreparedHigh(true);
					if (this.model && this.highPose) {
						for (const child of this.model.children) child.visible = child === this.highPose;
						this.presentation.markRefinement('high', this.catalogBlend?.frames ?? 0);
					}
					this.catalogBackgroundReveal.value = 1;
				}
				this.catalogMotionComplete = true;
				this.releaseSpatialCapture();
				this.returnProjection = undefined;
			}
			this.requestRender();
			return;
		}
		if (!this.catalogHandoff || !this.model) return;
		const dock = this.catalogDockTarget
			? [...this.minimaps.values()].find((minimap) => minimap.viewportVisible)
			: undefined;
		this.catalogLayer?.setHandoffTarget({
			camera: dock?.screenCamera ?? this.camera,
			model: dock?.spatialElementRoot ?? this.model,
			environmentIntensity: dock
				? this.minimapScene.environmentIntensity
				: this.scene.environmentIntensity,
			progress
		});
		const previouslyComplete = this.catalogMotionComplete;
		this.catalogMotionComplete = progress >= 1;
		// Submit the first final-pose frame before releasing deferred preparation work.
		if (this.catalogMotionComplete && !previouslyComplete) {
			this.catalogLayer?.finishHandoff();
			if (this.catalogMode === 'synchronous' && this.highPose) {
				for (const child of this.model.children) child.visible = child === this.highPose;
				this.presentation.markRefinement('high', this.catalogBlend?.frames ?? 0);
			}
			if (this.catalogMode === 'synchronous') this.presentation.readiness.completeMotion();
		}
		if (previouslyComplete) {
			this.preparationGate.setPaused(false);
			this.detailPreparationGate.setPaused(false);
			this.startHighRequest();
		}
		this.requestRender();
	}

	/** Commit GPU and DOM motion in the same browser frame, not on consecutive RAFs. */
	flushCatalogFrame() {
		this.stagedAwaitingFirstFrame = false;
		cancelAnimationFrame(this.renderRequestId);
		this.renderRequestId = 0;
		if (this.heroMotion && this.spatialCapture && this.returnProjection && !this.catalogDockTarget) {
			// The rail is stationary in both directions. Fade its foreground
			// canvas instead of redrawing the minimap on every camera sample.
			if (this.flight) {
				const forward = this.flight.forward;
				// The flight bypasses the normal stage RAF. A summary can acquire its
				// intrinsic height after binding, while the retained hero is still live.
				if (forward && this.layoutDirty) {
					this.flightRailReady = false;
					this.syncPanelLayouts();
					this.updatePanelPointerInteraction(0);
					this.updatePanelDomRenderModes();
					this.renderPanelContents();
				}
				const presentation = this.catalogPresentation;
				if (forward && !this.flightRailReady && this.minimaps.size) {
					try {
						this.catalogPresentation = { ...presentation, enterOpacity: 1, sharedOpacity: 1 };
						for (const view of this.minimaps.values()) this.updateMinimapOverlayVisibility(view);
						this.pipeline.captureFlightRail();
						this.flightRailReady = true;
					} finally {
						this.catalogPresentation = presentation;
					}
				}
				const opacity = forward ? (this.flightRailReady ? presentation.enterOpacity : 0) : presentation.exitOpacity;
				if (this.pipeline.renderFlightWithOverlay(opacity)) return;
				this.pipeline.releaseFlightOverlay();
			}
			// Submit the live world (or legacy retained geometry) on the external clock.
			this.pipeline.renderMotionLayer();
			return;
		}
		this.renderFrame(true);
		// A synchronous render callback (for example adopting newly prepared High)
		// can invalidate while this forced frame is running. Its own RAF would run
		// before the next external-clock pose and draw this pose again. Keep the
		// dirty flag, but let that next external flush consume it. Invalidations
		// outside this flush remain schedulable, including during held page binding.
		if (this.catalogPresentation.active) {
			cancelAnimationFrame(this.renderRequestId);
			this.renderRequestId = 0;
		}
		// After the transition's external clock stops, optional refinement resumes its own RAF.
		else if (this.animationActive || this.renderInvalidated)
			this.scheduleRender();
	}

	finishCatalogGeometry() {
		this.stagedSceneCacheOwner = undefined;
		this.presentation.invalidateSceneEndpoints();
		this.stagedAwaitingFirstFrame = false;
		this.stagedDetailTarget = undefined;
		this.releaseDetailSensorHold?.();
		this.releaseDetailSensorHold = undefined;
		this.catalogLayer?.finishStagedPanel();
		this.releaseSpatialCapture();
		this.spatialHero?.reveal();
		this.adoptedForward = false;
		this.heroMotion = false;
		this.returnToSpatialHero = false;
		this.returnSpatialElement = undefined;
		this.catalogDockTarget = false;
		this.returnProjection = undefined;
		this.catalogLayer?.setDestinationSpatialElement();
		this.outgoingBackground = false;
		// WebKit can keep presenting the previous swap-chain image after a
		// transparent clear. Retire the detail layer in the same commit.
		if (this.catalog && !this.viewportTarget) this.backgroundCanvas.style.visibility = 'hidden';
		this.backgroundCanvas.style.removeProperty('opacity');
		this.preparationGate.setPaused(false);
		this.detailPreparationGate.setPaused(false);
		if (this.catalogMode === 'synchronous') {
			this.presentation.readiness.completeMotion();
		}
		this.catalogHandoff = false;
		this.catalogMotionComplete = false;
		this.catalogLayer?.finishHandoff();
		this.presentation.finishHandoff(this.catalogMode === 'synchronous');
		if (!this.disposed && this.highPose && this.model && this.refinementState === 'high') {
			this.collectModelPickTargets(this.highPose);
			this.pipeline.createModelOutline(this.highPose);
		}
		if (this.pageModelReady && !this.disposed) this.startHighRequest();
		this.requestRender();
	}

	private releaseModel() {
		this.presentation.release();
		this.pipeline.releaseOutline();
		this.interaction.setPickTargets(undefined, () => false);
	}

	/** Smoothly restores the initial fitted camera position and orbit target. */
	resetView() {
		return this.interaction.resetView();
	}

	/** @deprecated Use {@link resetView} to restore the complete fitted pose. */
	resetZoom() {
		this.resetView();
	}

	/**
	 * Applies an exact camera pose for screenshot tests.
	 *
	 * This bypasses OrbitControls damping so a visual test can capture a known
	 * state. It is only called by the query-gated
	 * test controller installed by the Svelte stage component.
	 *
	 * @param view - Normalized zoom, orbit offsets, and optional target translation.
	 */
	setVisualTestView(view: StageVisualTestView = {}) {
		if (!this.controls || !this.initialViewCaptured) {
			throw new Error('The stage camera is not ready for visual testing');
		}

		// A test camera move takes ownership just like a real orbit or dolly.
		this.detailStory.takeManual();
		const frame = this.readDetailSections?.();
		if (frame) this.detailTimeline.takeManual(frame.scrollIntent);
		this.clearZoomReset();
		this.heroParallax.reset();
		this.clearWheelZoom();
		this.interaction.stopViewReset();

		const targetOffset = view.targetOffset ?? {};
		const target = this.initialControlsTarget
			.clone()
			.add(
				new THREE.Vector3(
					(targetOffset.x ?? 0) * this.modelRadius,
					(targetOffset.y ?? 0) * this.modelRadius,
					(targetOffset.z ?? 0) * this.modelRadius
				)
			);
		const spherical = new THREE.Spherical().setFromVector3(
			this.initialCameraPosition.clone().sub(this.initialControlsTarget)
		);
		spherical.theta += THREE.MathUtils.degToRad(view.azimuth ?? 0);
		spherical.phi = THREE.MathUtils.clamp(
			spherical.phi + THREE.MathUtils.degToRad(view.polar ?? 0),
			0.05,
			Math.PI - 0.05
		);

		const zoom = THREE.MathUtils.clamp(view.zoom ?? 0, 0, 1);
		const distance = THREE.MathUtils.lerp(
			this.controls.maxDistance,
			this.controls.minDistance,
			zoom
		);
		const cameraOffset = new THREE.Vector3().setFromSpherical(spherical).setLength(distance);

		this.controls.target.copy(target);
		this.camera.fov = this.initialCameraFov;
		this.camera.position.copy(target).add(cameraOffset);
		this.camera.updateProjectionMatrix();
		this.camera.updateMatrixWorld(true);
		this.controls.update();

		this.panelFocus = this.getZoomFocusFactor();
		this.panelUiFocus = this.interaction.getUiFocus(this.panelFocus);
		this.minimapFocus = getSequencedMinimapFocus(this.readDetailSections?.() ? this.panelUiFocus : this.panelFocus, this.panelUiFocus, window.innerWidth);
		this.layoutDirty = true;
		this.lastFrameTime = performance.now();
		this.requestRender();
	}

	/** Applies the camera/target dolly produced by a real SpaceMouse zoom transaction. */
	setVisualTestSpaceMouseZoom(zoom = 0) {
		if (!this.controls || !this.initialViewCaptured) {
			throw new Error('The stage camera is not ready for visual testing');
		}

		const normalizedZoom = THREE.MathUtils.clamp(zoom, 0, 1);
		const spatialElementDistance = THREE.MathUtils.lerp(
			this.controls.maxDistance,
			this.controls.minDistance,
			normalizedZoom
		);
		// Detail views use the active focus, including a cursor-centred mouse pan.
		// Legacy viewers still measure a driver dolly against the product centre.
		const zoomTarget = this.readDetailInteractionLayout() ? this.controls.target : this.initialControlsTarget;
		const nextPosition = this.camera.position
			.clone()
			.sub(zoomTarget)
			.setLength(spatialElementDistance)
			.add(zoomTarget);
		const translation = nextPosition.clone().sub(this.camera.position);
		const nextTarget = this.controls.target.clone().add(translation);
		const rotation = new THREE.Quaternion().setFromRotationMatrix(
			new THREE.Matrix4().lookAt(nextPosition, nextTarget, this.camera.up)
		);
		const viewMatrix = new THREE.Matrix4().compose(
			nextPosition,
			rotation,
			new THREE.Vector3(1, 1, 1)
		);

		this.applySpaceMouseNavigationUpdate({
			viewMatrix: viewMatrix.elements,
			target: nextTarget.toArray(),
			fov: THREE.MathUtils.degToRad(this.initialCameraFov)
		});
	}

	/** Repeats SpaceMouse navigation transactions while synthetic frames are rendered. */
	driveVisualTestSpaceMouseZoom(zoom = 0, frames = 60) {
		const frameCount = THREE.MathUtils.clamp(Math.floor(frames), 1, 120);
		this.setSpaceMouseMoving(true);

		for (let index = 0; index < frameCount; index += 1) {
			this.setVisualTestSpaceMouseZoom(zoom);
			this.advanceVisualTestFrames(1);
		}
	}

	/** Ends the synthetic SpaceMouse gesture used by browser regression tests. */
	stopVisualTestSpaceMouseMotion() {
		this.setSpaceMouseMoving(false);
	}

	/** Projects a registered panel surface for frame-by-frame DOM/GPU alignment checks. */
	getVisualTestPanelRect(frame: HTMLElement) {
		const index = this.panelTargets.findIndex((target) => target.frame === frame);
		const panel = this.panelRuntimes[index];
		if (!panel || !panel.group.visible) return null;
		panel.group.updateWorldMatrix(true, false);
		this.panelCamera.updateMatrixWorld(true);
		const { width, height } = panel.options;
		const points = [
			new THREE.Vector3(-width / 2, height / 2, 0),
			new THREE.Vector3(width / 2, height / 2, 0),
			new THREE.Vector3(width / 2, -height / 2, 0),
			new THREE.Vector3(-width / 2, -height / 2, 0)
		].map((corner) => panel.group.localToWorld(corner).project(this.panelCamera));
		const xs = points.map((point) => (point.x + 1) * window.innerWidth / 2);
		const ys = points.map((point) => (1 - point.y) * window.innerHeight / 2);
		const x = Math.min(...xs), y = Math.min(...ys);
		return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
	}

	/** Returns the live rendered minimap bounds rather than its hidden DOM fallback bounds. */
	getVisualTestMinimapRect() {
		const minimap = this.minimaps.values().next().value as StageMinimapState | undefined;
		if (!minimap) return null;

		minimap.layer.updateWorldMatrix(true, true);
		minimap.screenCamera.updateMatrixWorld(true);
		const halfWidth = minimap.currentWidth * 0.5;
		const halfHeight = minimap.currentHeight * 0.5;
		const viewportWidth = Math.max(window.innerWidth, 1);
		const viewportHeight = Math.max(window.innerHeight, 1);
		const projected = [
			new THREE.Vector3(-halfWidth, -halfHeight, 0),
			new THREE.Vector3(halfWidth, -halfHeight, 0),
			new THREE.Vector3(halfWidth, halfHeight, 0),
			new THREE.Vector3(-halfWidth, halfHeight, 0)
		].map((corner) => minimap.layer.localToWorld(corner).project(minimap.screenCamera));
		const xCoordinates = projected.map((point) => (point.x + 1) * viewportWidth * 0.5);
		const yCoordinates = projected.map((point) => (1 - point.y) * viewportHeight * 0.5);
		const left = Math.min(...xCoordinates);
		const top = Math.min(...yCoordinates);

		return {
			x: left,
			y: top,
			width: Math.max(...xCoordinates) - left,
			height: Math.max(...yCoordinates) - top
		};
	}

	/** Returns the bound renderer's projection for query-gated handoff regressions. */
	getVisualTestDetailProjection(kind: 'hero' | 'dock') {
		// Forward ownership releases SpatialGeometryCapture at progress one. Read
		// its actual successor instead of expecting a final retained-capture frame.
		if (kind === 'dock') return this.getDockProjection(true)?.clip.toArray() ?? null;
		return this.model ? captureSpatialElementProjection(this.model, this.camera).clip.toArray() : null;
	}
	/** Compare the last rendered mask with the live representation, including High refinement. */
	getVisualTestDetailPose() {
		return { position: this.camera.position.toArray(), target: this.controls?.target.toArray(),
			fov: this.camera.fov, activeId: this.readDetailSections?.()?.activeId,
			zoomAnchor: this.interaction.getProjectedZoomAnchor(),
			manual: this.detailTimeline.isManual, scrollY: this.currentScrollY, story: this.detailStory.value?.story,
			contentPresentation: this.detailStory.value?.contentPresentation,
			modelFrame: this.detailStory.value?.modelFrame, anchors: this.detailStory.value?.anchors };
	}
	/** Actual instance visibility, independently of the remembered section selection. */
	getVisualTestInspection() { return this.inspection.snapshot(this.camera, window.innerWidth, window.innerHeight); }
	getVisualTestSequence() {
		const visibility = (root?: Object3D) => {
			const visible = new Set<number>(); let nodes = 0;
			const opacityByStep: Record<number, number> = {};
			const collect = (node: Object3D, step: number) => {
				step = Math.max(step, node.userData.spatialSequenceStep ?? 0);
				if (isMesh(node) && step > 0) {
					const opacity = Math.max(...getMeshMaterials(node).map(material => material.opacity));
					opacityByStep[step] = Math.max(opacityByStep[step] ?? 0, opacity);
				}
				for (const child of node.children) collect(child, step);
			};
			if (root) collect(root, 0);
			root?.traverseVisible(node => {
				if (Number.isSafeInteger(node.userData.spatialSequenceStep)) { visible.add(node.userData.spatialSequenceStep); nodes++; }
			});
			return { steps: [...visible].sort((a, b) => a - b), nodes, opacityByStep };
		};
		return { effective: this.modelSequence.state, assembly: this.readDetailSections?.()?.assembly,
			transition: this.pipeline.sequenceTransitionStats,
			presentation: this.readDetailSections?.()?.assemblyPresentation,
			displayedPresentation: this.readDetailSections?.()?.assemblyPresentation,
			previewIsMinimap: this.sequencePreviewRole, minimapFocus: this.minimapFocus,
			low: visibility(this.assetInstance?.scene), high: visibility(this.highInstance?.scene),
			bounds: [this.modelBounds.min.toArray(), this.modelBounds.max.toArray()],
			previews: [...this.minimaps.values()].map(view => ({ sharp: visibility(view.spatialElementRoot), blur: visibility(view.sourceRoot), radius: view.modelRadius,
				transition: view.sequenceTransition?.pass.stats, transitionVisible: view.sequenceTransition?.mesh.visible ?? false,
				overlayValid: view.overlayCaptureValid, panelValid: view.panelCaptureValid })) };
	}
	getVisualTestOutlinePose() {
		const model = this.refinementState === 'high' && this.highPose ? this.highPose : this.model;
		if (!model) return null;
		model.updateWorldMatrix(true, false);
		return { model: model.matrixWorld.toArray(), mask: this.pipeline.getOutlineWorldMatrix(), high: this.refinementState === 'high' };
	}

	/** Returns the main element's projected bounds for query-gated layout regressions. */
	getVisualTestModelRect() {
		if (!this.model || this.modelBounds.isEmpty()) return null;

		this.camera.updateMatrixWorld(true);
		const points = getBoxCorners(this.modelBounds).map((point) => point.project(this.camera));
		const xCoordinates = points.map((point) => (point.x + 1) * window.innerWidth * 0.5);
		const yCoordinates = points.map((point) => (1 - point.y) * window.innerHeight * 0.5);
		const left = Math.min(...xCoordinates);
		const top = Math.min(...yCoordinates);

		return {
			x: left,
			y: top,
			width: Math.max(...xCoordinates) - left,
			height: Math.max(...yCoordinates) - top
		};
	}

	/** Returns the projected element bounds used by the dock's header-top anchor. */
	getVisualTestMinimapModelRect() {
		const minimap = this.minimaps.values().next().value as StageMinimapState | undefined;
		return minimap ? this.getProjectedMinimapModelRect(minimap) : null;
	}

	/** Returns the visible viewport mask in minimap-local pixels. */
	getVisualTestMinimapViewportRect() {
		const minimap = this.minimaps.values().next().value as StageMinimapState | undefined;
		if (!minimap) return null;
		const center = minimap.overlayViewportCenter.value;
		const halfSize = minimap.overlayViewportHalfSize.value;
		return { x: center.x - halfSize.x, y: center.y - halfSize.y, width: halfSize.x * 2, height: halfSize.y * 2 };
	}

	/** Returns minimap orientation endpoints for query-gated browser regressions. */
	getVisualTestMinimapOrientation() {
		const minimap = this.minimaps.values().next().value as StageMinimapState | undefined;
		if (!minimap || !this.model) return null;

		const cameraWorldQuaternion = this.camera.getWorldQuaternion(new THREE.Quaternion());
		const modelWorldQuaternion = this.model.getWorldQuaternion(new THREE.Quaternion());
		const liveQuaternion = cameraWorldQuaternion.invert().multiply(modelWorldQuaternion);
		const serialize = (quaternion: THREE.Quaternion): [number, number, number, number] => [
			quaternion.x,
			quaternion.y,
			quaternion.z,
			quaternion.w
		];

		return {
			rest: serialize(minimap.restQuaternion),
			display: serialize(minimap.displayModel.quaternion),
			live: serialize(liveQuaternion),
			docked: minimap.dockedQuaternion ? serialize(minimap.dockedQuaternion) : null,
			dockProgress: THREE.MathUtils.clamp(
				this.panelTargets[minimap.panelIndex]?.getMinimapDockProgress?.() ?? 0,
				0,
				1
			)
		};
	}

	/** Returns overlay capture submissions for query-gated performance regression tests. */
	getVisualTestMinimapRenderStats() {
		const minimap = this.minimaps.values().next().value as StageMinimapState | undefined;
		return {
			overlayCapturePasses: this.pipeline.minimapOverlayCapturePasses,
			modelScale: minimap?.displayModel.scale.x ?? 0,
			viewportRingVisible: minimap?.overlayRing.visible ?? false,
			viewportRingOpacity: minimap?.overlayRing.material.opacity ?? 0,
			depthNear: minimap?.screenCamera.near ?? 0,
			depthFar: minimap?.screenCamera.far ?? 0,
			viewportRingInForeground: minimap ? !minimap.overlayRing.material.depthTest : false
		};
	}

	/** Returns Low-band and glass-compositor counters without scheduling rendering. */
	getCarouselStats() {
		return this.catalogLayer?.getStats(this.renderer, this.pipeline.peekCatalogWarmOutputContext()) ?? null;
	}

	/** Query-gated snapshot: no new frame state, DOM measurements, scheduling or settling. */
	getVisualTestRenderActivity() {
		const preparation = this.preparation?.current;
		const assets = this.assets.getStats();
		return { at: performance.now(), lastFrameAt: this.lastFrameTime,
			animationActive: this.animationActive, catalogAnimating: this.catalogLayerAnimating,
			renderInvalidated: this.renderInvalidated, pendingRenderFrame: this.renderRequestId !== 0,
			pendingScrollFrame: hasPendingStageScrollFrame(), scrollActive: this.scrollActive,
			stagedAwaitingFirstFrame: this.stagedAwaitingFirstFrame,
			transitionActive: this.catalogPresentation.active,
			preparation: { stagedIdlePending: this.stagedPreparationIdle !== 0,
				zoomFramePending: this.zoomPreparationFrame !== 0, zoomDeferred: this.deferredZoomPreparation,
				gate: this.preparationGate.getActivity(), detailGate: this.detailPreparationGate.getActivity(),
				background: preparation?.backgroundState ?? null, high: preparation?.highState ?? null,
				assetLoads: assets.pendingLoads, activeInstances: assets.activeInstances },
			catalog: this.catalogLayer?.getRenderActivity() ?? null,
			panels: this.panels.getRenderActivity() };
	}

	/** Returns render-target lifecycle counters for query-gated performance tests. */
	getVisualTestRenderTargetStats() {
		// Captured minimaps retain only their spatialElement/ring, not disposed page-local blur targets.
		const views = [...this.minimaps.values()];
		const inventory = describeRenderTargets({
			inspection: this.inspection.getRenderTargets(),
			pipeline: this.pipeline.getRenderTargets(),
			minimap: views.flatMap((view) => [
				view.contextTarget,
				view.displayTarget,
				view.panelTarget,
				...(view.sequenceTransition?.pass.targets ?? []),
				...view.blurPipeline.getRenderTargets()
			]),
			catalog: this.catalogLayer?.getRenderTargets() ?? [],
			presentation: this.presentation.getRenderTargets(),
			preparation: this.preparation?.current?.high?.blend.getRenderTargets() ?? [],
			capture: [
				this.spatialCapture,
				...this.contentSecondaries.map((entry) => entry.capture),
				...this.exitingMinimaps.map((entry) => entry.capture)
			].flatMap((capture) => capture?.getRenderTargets() ?? []),
			environment: this.environments?.getRenderTargets() ?? []
		});
		return {
			...inventory,
			pixelRatio: this.pipeline.getFullPixelRatio(),
			renderSettings: this.pipeline.getRenderSettings(),
			canvases: this.pipeline.getCanvasOutputs(),
			creations: this.pipeline.renderTargetSetCreations,
			resizes: this.pipeline.renderTargetSetResizes,
			warmups: this.pipeline.renderTargetSetWarmups,
			inactiveScrollWarmups: this.pipeline.deferredScrollWarmups,
			backgroundOutput: this.pipeline.getBackgroundOutputStats(),
			activeScale: this.pipeline.activeRenderTargets?.scale ?? 0
		};
	}

	setVisualTestHeroOrbit(yaw: number, pitch: number, distance: number, x: number, y: number) {
		this.spatialHero?.setVisualTestOrbit(yaw, pitch, distance, x, y);
	}
	/** Returns live visibility and submitted-pass counters for culling regressions. */
	getVisualTestVisibilityStats() {
		return {
			hero: this.spatialHero?.getStats() ?? null,
			heroPreload: this.heroPreload?.stats,
			heroRetained: this.heroPreload?.retained,
			scenePreviews: this.previews?.stats,
			environment: this.detailWorld?.stats,
			stageViewportVisible: this.stageViewportVisible,
			visiblePanels: this.visiblePanelCount,
			visibleMinimaps: this.visibleMinimapCount,
			stageModelRenderPasses: this.pipeline.stageModelRenderPasses,
			panelBlurRenderPasses: this.pipeline.panelBlurRenderPasses,
			panelSceneRenderPasses: this.pipeline.panelSceneRenderPasses,
			minimapSceneRenderPasses: this.pipeline.minimapSceneRenderPasses
		};
	}

	/**
	 * Advances the complete stage by a fixed number of synthetic 60 Hz frames.
	 *
	 * Headless browsers can throttle `requestAnimationFrame` even while WebGPU is
	 * active. Visual regression tests use this method to settle damping, panel
	 * layout, minimap composition, and GPU submissions without relying on wall
	 * clock timing. The method is only reachable through the query-gated visual
	 * test controller installed by {@link Stage}.
	 *
	 * @param frames - Number of frames to advance, clamped to a practical limit.
	 */
	advanceVisualTestFrames(frames = 12) {
		const frameCount = THREE.MathUtils.clamp(Math.floor(frames), 1, 120);
		for (let index = 0; index < frameCount; index += 1) {
			this.lastFrameTime = performance.now() - 1000 / 60;
			this.renderFrame(true);
		}
	}

	/**
	 * Attaches accessible HTML content to an imperative panel.
	 *
	 * @param element - DOM subtree rendered by the CSS3D layer.
	 * @param panelIndex - Index of the panel that owns the content.
	 * @param inset - Padding, in panel-local pixels, around the content.
	 * @returns The CSS3D object that tracks the panel.
	 */
	private attachPanelContent(element: HTMLElement, panelIndex = 0, inset = 28) {
		return this.panels.attachPanelContent(element, panelIndex, inset);
	}

	/** Attaches a complete CSS surface and its content to the shared panel transform. */
	private attachPanelSurface(element: HTMLElement, panelIndex: number, minimap = false) {
		return this.panels.attachPanelSurface(element, panelIndex, minimap);
	}

	private updateContentElement(element: HTMLElement, runtime: StagePanelRuntime, inset = 28) {
		return this.panels.updateContentElement(element, runtime, inset);
	}

	private updateSurfaceElement(
		element: HTMLElement,
		runtime: StagePanelRuntime,
		width = runtime.options.width,
		height = runtime.options.height,
		projected = false
	) {
		return this.panels.updateSurfaceElement(element, runtime, width, height, projected);
	}

	/** Marks the scene as dirty and schedules a browser frame if none is pending. */
	private requestRender() {
		if (this.disposed) return;

		this.renderInvalidated = true;
		this.scheduleRender();
	}

	private scheduleRender() {
		if (this.disposed || document.hidden || this.renderRequestId || this.stagedAwaitingFirstFrame) return;
		this.renderRequestId = requestAnimationFrame(this.render);
	}

	private configureCssRenderer() {
		const element = this.cssRenderer.domElement;
		element.className = 'stage-css3d';
		element.style.position = 'fixed';
		element.style.inset = '0';
		element.style.width = '100vw';
		element.style.height = '100vh';
		element.style.overflow = 'hidden';
		element.style.pointerEvents = 'none';
	}

	private configureFlatPanelLayer() {
		const element = this.flatPanelLayer;
		element.className = 'stage-css3d-flat';
		element.style.position = 'fixed';
		element.style.inset = '0';
		element.style.width = '100vw';
		element.style.height = '100vh';
		element.style.perspectiveOrigin = '50% 50%';
		element.style.transformStyle = 'flat';
		element.style.pointerEvents = 'none';
	}

	private configureNativePanelLayer() {
		const element = this.nativePanelLayer;
		element.className = 'stage-panel-native';
		element.style.position = 'fixed';
		element.style.inset = '0';
		element.style.width = '100vw';
		element.style.height = '100vh';
		element.style.perspective = 'none';
		element.style.transformStyle = 'flat';
		element.style.pointerEvents = 'none';
	}

	private async loadEnvironment() {
		// A content page without any spatial elements has no environment to load.
		if (!this.hdr) return;
		const token = this.pageBinding.token;
		const lease = this.environments.acquire(this.hdr);
		try {
			const environment = await lease.ready;
			if (this.disposed || !this.pageBinding.isCurrent(token)) return;
			this.applyEnvironment(environment);
		} catch (error) {
			if (!this.detailWorld) throw error;
			if (!this.disposed && this.pageBinding.isCurrent(token))
				console.warn('Using default lighting after missing environment', error);
		} finally {
			lease.release();
		}
	}

	private applyEnvironment(environment: PreparedEnvironment) {
		this.appliedEnvironment = environment;
		this.presentation.retainEnvironment(this.environments, environment);
		this.environmentTarget = environment.target;
		const texture = environment.target.texture;
		this.backgroundScene.background =
			this.backgroundSettings.blurriness <= 0 ? environment.source : texture;
		this.backgroundScene.backgroundBlurriness = this.backgroundSettings.blurriness;
		this.backgroundScene.backgroundIntensity = 1;
		this.scene.environment = texture;
		this.scene.environmentIntensity = MODEL_ENVIRONMENT_INTENSITY;
		this.panelScene.environment = this.minimapScene.environment = texture;
		this.panelScene.environmentIntensity = 1;
		this.minimapScene.environmentIntensity = MODEL_ENVIRONMENT_INTENSITY;
		for (const minimap of this.minimaps.values()) minimap.sourceScene.environment = texture;
		if (this.tintMaterial) {
			this.tintMaterial.color.set(this.backgroundSettings.tint);
			this.tintMaterial.opacity = this.backgroundSettings.tintIntensity;
		}
		this.presentation.readiness.markApplied();
	}

	private bindDetailWorld() {
		const profile = this.profile,
			detail = profile.detailEnvironment;
		const previous = this.detailWorld;
		this.detailWorld = undefined;
		this.worldFadeStart = undefined;
		if (detail?.environment) {
			const bounds = profile.lodPair?.bounds;
			this.detailWorld = new DetailEnvironment(
				acquireWorld(
					{ ...detail.environment, hdr: profile.hdr },
					this.assets,
					this.environments,
					profile.spatialElementId,
					detail.environmentOptions?.surfaceVisibility === 'hidden'
				),
				detail.environmentOptions ?? {},
				profile.spatialElementId,
				profile.model,
				bounds
					? new THREE.Box3(new THREE.Vector3(...bounds.min), new THREE.Vector3(...bounds.max))
					: new THREE.Box3(),
				() => {
					if (!this.disposed) this.requestRender();
				}, this.isDarkRoom
			);
		}
		previous?.dispose();
		this.prefetchedWorld?.release();
		this.prefetchedWorld = undefined;
	}

	prefetchSpatialElement(stage: SpatialElementScene) {
		if (this.disposed || !this.preparation || this.catalogHandoff) return;
		this.preparation.prepare(stage);
		const previous = this.prefetchedWorld;
		this.prefetchedWorld = stage.environment
			? acquireWorld(
					{ ...stage.environment, hdr: stage.environment.hdr ?? stage.hdr },
					this.assets,
					this.environments,
					stage.spatialElementId,
					stage.environmentOptions?.surfaceVisibility === 'hidden'
				)
			: undefined;
		void this.prefetchedWorld?.value.loaded.catch(() => {
			/* Optional. Binding retries on navigation. */
		});
		previous?.release();
	}

	isCatalogBackgroundPrepared() {
		return this.catalogBackgroundPrepared;
	}

	/** Freeze readiness only after Kit has supplied and bound the complete destination DOM. */
	beginCatalogMotion(): TransitionMode {
		if (this.catalogDockTarget) {
			this.preparationGate.setPaused(true);
			this.presentation.readiness.useSynchronousMotion();
			return 'synchronous';
		}
		const entry = this.pagePreparation;
		const ready = this.presentation.readiness.freeze(false, this.adoptedForward) === 'synchronous';
		this.catalogBackgroundReveal.value = 0;
		if (this.catalogBackgroundPrepared && entry) {
			const lowEnvironment = this.scene.environment;
			this.applyEnvironment(entry.environment.value!);
			if (!ready && this.lodPair) this.scene.environment = lowEnvironment;
		}
		if (ready) this.adoptPreparedHigh(true);
		if (this.flight?.forward) {
			this.catalogBackgroundReveal.value = 1;
			return ready ? 'synchronous' : 'asynchronous';
		}
		if (this.heroMotion && this.catalogBackgroundPrepared) {
			// The outgoing opaque table supplies the fade over this one prepared background.
			this.catalogBackgroundReveal.value = 1;
			this.renderFrame(true);
		}
		this.preparationGate.setPaused(true);
		return ready ? 'synchronous' : 'asynchronous';
	}

	private async warmPreparedHigh(
		high: PreparedHigh,
		environment: PreparedEnvironment,
		signal: AbortSignal
	) {
		// The same High resource is already being drawn by the live camera.
		if (this.flight?.forward && this.flight.drawsHigh) return;
		return this.detailPreparationGate.run(
			() =>
				this.preparationGate.run(async () => {
					if (this.disposed) throw new Error('Stage disposed');
					await this.pipeline.warmHigh(high, environment.target.texture, () =>
						this.catalogLayer?.renderForPreparation(this.renderer)
					);
				}, signal),
			signal
		);
	}

	private adoptPreparedHigh(moving = false) {
		const entry = this.pagePreparation;
		if (!entry || !this.model || this.highInstance) return;
		if (entry.highState === 'failed' || entry.highState === 'loading') {
			this.presentation.markRefinement(entry.highState);
			return;
		}
		const high = this.preparation.takeHigh(entry);
		if (high) this.presentation.adoptHigh(high, moving);
	}

	private advancePreparedPage(now: number) {
		if (this.deferDetailPreparation) {
			const rect = this.pageBinding.viewportRect
				? this.resolveStageRect(this.pageBinding.viewportRect)
				: undefined;
			if (
				this.catalogPresentation.active ||
				!this.stageViewportVisible ||
				!this.heroIsPresented() ||
				!this.viewportTarget ||
				!rect ||
				rect.bottom <= 0 ||
				rect.top >= innerHeight
			)
				return;
			this.presentation.readiness.resume(
				this.preparation.prepare({
					hdr: this.hdr,
					background: this.backgroundSettings,
					glb: this.glb,
					lodPair: this.lodPair,
					model: this.modelSettings
				})
			);
		}
		if (!this.pageModelReady || (this.catalogHandoff && !this.catalogMotionComplete)) return;
		if (this.pagePreparation && this.catalogMode !== 'synchronous') this.adoptPreparedHigh();
		if (!this.backgroundPending && this.catalogMode) return;
		const entry = this.pagePreparation;
		if (!entry || entry.backgroundState === 'loading') return;
		if (!this.backgroundApplied && entry.environment.value) {
			const lowEnvironment = this.scene.environment;
			this.applyEnvironment(entry.environment.value);
			if (this.lodPair && this.refinementState !== 'high') this.scene.environment = lowEnvironment;
		}
		const reveal = this.presentation.readiness.advance(
			now,
			matchMedia('(prefers-reduced-motion: reduce)').matches
		);
		if (reveal !== undefined) this.catalogBackgroundReveal.value = reveal;
	}

	private createBackgroundTint() {
		this.tintMaterial = new THREE.MeshBasicMaterial({
			color: this.backgroundSettings.tint,
			depthTest: false,
			depthWrite: false,
			opacity: this.backgroundSettings.tintIntensity,
			transparent: true
		});
		this.tintMaterial.toneMapped = false;

		this.tintGeometry = new THREE.PlaneGeometry(2, 2);
		const tintOverlay = new THREE.Mesh(this.tintGeometry, this.tintMaterial);
		tintOverlay.position.z = -0.5;
		tintOverlay.frustumCulled = false;
		this.tintScene.add(tintOverlay);
	}

	private createLights() {
		addModelLights(this.scene);

		const panelKeyLight = new THREE.DirectionalLight(0xffffff, 2.2);
		panelKeyLight.position.set(-2, 3, 8);
		this.panelScene.add(panelKeyLight);
		this.panelScene.add(new THREE.AmbientLight(0xffffff, 0.7));

		addModelLights(this.minimapScene);
	}

	private startHighRequest() {
		if (this.deferDetailPreparation) return;
		if (this.pagePreparation) {
			if (!this.catalogHandoff || this.catalogMotionComplete) this.adoptPreparedHigh();
			return;
		}
		if (!this.catalogHandoff || this.catalogMotionComplete) this.presentation.startHigh();
	}

	private async loadModel() {
		const model = await this.presentation.load(
			resolveStageProfile({
				glb: this.glb,
				hdr: this.hdr,
				lodPair: this.lodPair,
				model: this.modelSettings,
				camera: this.cameraSettings,
				background: this.backgroundSettings
			})
		);
		if (!model) return;
		this.collectModelPickTargets(model);
		this.pipeline.createModelOutline(model);
		this.scene.add(model);
		this.fitModelCamera();
		this.startHighRequest();
	}

	private fitModelCamera() {
		if (!this.model) return;
		const bounds = getMeshBounds(this.model, (mesh) => this.isSpatialElementMesh(mesh));
		if (bounds.isEmpty()) {
			throw new Error('The stage model does not contain any spatialElement meshes after exclusions');
		}
		if (this.referenceBounds) bounds.copy(this.referenceBounds);
		this.modelBounds.copy(bounds);
		this.updateViewportFrame();
		this.camera.aspect = window.innerWidth / this.detailProjectionHeight();
		this.camera.updateProjectionMatrix();
		const fit = detailCameraFit(bounds, this.camera, this.cameraSettings,
			{ width: window.innerWidth, height: this.detailProjectionHeight() },
			{ width: this.viewportLayoutSize.x, height: this.viewportLayoutSize.y });
		const { radius, center, distance: maxDistance } = fit;
		this.modelRadius = radius;
		this.rememberFittedViewportMetrics();
		this.heroParallax.reset();

		this.camera.position.copy(center).addScaledVector(fit.direction, maxDistance);
		this.camera.near = fit.near;
		this.camera.far = fit.far;
		this.camera.updateProjectionMatrix();

		const focusRange = getZoomFocusDistanceRange(maxDistance, radius);
		this.interaction.setFocusRange(focusRange.restDistance, focusRange.closeDistance);

		this.controls?.target.copy(center);
		if (this.controls) {
			this.controls.minDistance = (this.readDetailSections?.()?.anchors.length ?? 0) > 1 ? maxDistance / 40 : this.focusCloseDistance * 0.64;
			this.controls.maxDistance = maxDistance;
			this.controls.update();
			this.camera.updateMatrixWorld(true);
			this.model.updateWorldMatrix(true, true);
			this.interaction.captureInitialView();
			this.sectionCallouts.setReference(this.modelBounds, this.model.matrixWorld);
			this.camera.getWorldQuaternion(this.initialCameraWorldQuaternion);
			this.model.getWorldQuaternion(this.initialModelWorldQuaternion);
		}
	}

	/** Connect only after the host or visitor explicitly enables the local driver. */
	setSpaceMouseEnabled(enabled: boolean) {
		if (this.disposed || this.spaceMouseEnabled === enabled) return;
		this.spaceMouseEnabled = enabled;
		if (enabled) void this.initializeSpaceMouse();
		else this.interaction.disconnectSpaceMouse();
	}

	private initializeSpaceMouse() {
		return this.interaction.initializeSpaceMouse();
	}

	private applySpaceMouseNavigationUpdate(update: SpaceMouseNavigationUpdate) {
		return this.interaction.applySpaceMouseNavigationUpdate(update);
	}

	private setSpaceMouseMoving(moving: boolean) {
		return this.interaction.setSpaceMouseMoving(moving);
	}

	private isSpatialElementMesh(mesh: Mesh) {
		return !this.excludedMeshNames.has(mesh.name);
	}

	private hideExcludedMeshes(model: Object3D) {
		model.traverse((child) => {
			if (isMesh(child) && !this.isSpatialElementMesh(child)) child.visible = false;
		});
	}

	private collectModelPickTargets(model: Object3D) {
		this.interaction.setPickTargets(model, (mesh) => this.isInteractionMesh(mesh));
	}

	private isInteractionMesh(mesh: Mesh) {
		let node: Object3D | null = mesh;
		while (node) { if (node.userData.spatialSequenceStep !== undefined && !node.visible) return false; node = node.parent; }
		return this.isSpatialElementMesh(mesh) && isOutlineMesh(mesh, this.interactionTheme);
	}

	private createPanels() {
		if (
			!this.pipeline.activeRenderTargets &&
			this.panelTargets.some((target) => target.surface === 'glass')
		)
			return;

		if (!this.panelTargets.length) {
			this.fallbackPanelOptions.forEach((options) => {
				const panel = new LiquidGlassPanel(this.pipeline.getPanelBlurTexture(options), options);
				const projectionRoot = this.createPanelProjectionRoot(panel.group);
				this.panels.add({
					domRenderMode: 'spatial',
					glass: panel,
					group: panel.group,
					nativeRestFrames: 0,
					options: panel.options,
					pointerLift: 0,
					pointerReactive: true,
					projectionRoot,
					surface: 'glass'
				});
				this.panelScene.add(projectionRoot);
			});
			return;
		}

		this.panelTargets.forEach((target, index) => {
			// Both nodes receive renderer-owned styles, including when only the surface is
			// reparented. Restore both before persistent panels switch page/surface bindings.
			this.rememberDomHome(target.surfaceElement);
			this.rememberDomHome(target.content);
			const measuredOptions = this.getMeasuredPanelOptions(target);
			if (target.surface === 'glass') {
				const panel = new LiquidGlassPanel(
					this.pipeline.getPanelBlurTexture(target.options),
					measuredOptions
				);
				const projectionRoot = target.minimap
					? undefined
					: this.createPanelProjectionRoot(panel.group);
				this.panels.set(index, {
					domRenderMode: 'spatial',
					glass: panel,
					group: panel.group,
					nativeRestFrames: 0,
					options: panel.options,
					pointerLift: 0,
					pointerReactive: target.pointerReactive ?? true,
					focusReactive: target.focusReactive ?? true,
					projectionRoot,
					surface: target.surface
				});
				this.panelScene.add(projectionRoot ?? panel.group);
				if (target.nativeContent) {
					// Draw floating glass above regular panels; its content stays in the top layer.
					panel.group.renderOrder = 100;
				} else this.attachPanelContent(target.content, index, target.contentInset);
			} else {
				const options = resolveLiquidGlassPanelOptions(measuredOptions);
				const group = new THREE.Group();
				const projectionRoot = target.minimap ? undefined : this.createPanelProjectionRoot(group);
				if (!projectionRoot) group.position.set(options.position.x, options.position.y, 0);
				this.panels.set(index, {
					domRenderMode: 'spatial',
					group,
					nativeRestFrames: 0,
					options,
					pointerLift: 0,
					pointerReactive: target.pointerReactive ?? true,
					focusReactive: target.focusReactive ?? true,
					projectionRoot,
					surface: target.surface
				});
				if (projectionRoot) this.panelScene.add(projectionRoot);
				if (!target.nativeContent) this.attachPanelSurface(target.surfaceElement, index, Boolean(target.minimap));
			}
			this.createMinimap(index, target.minimap);
			const panel = this.panelRuntimes[index];
			const group = target.frame.dataset.catalogTransitionGroup;
			panel.transitionGroup = group === 'enter' || group === 'shared' ? group : undefined;
			panel.glass?.setVisibilityAlpha(
				this.getPanelTransitionOpacity(panel) * (target.getSurfaceOpacity?.() ?? 1) *
					(target.getVisible?.() === false ? 0 : 1)
			);
			const minimap = this.minimaps.get(index);
			if (minimap) {
				this.updateMinimapOverlayVisibility(minimap);
				minimap.layer.visible = this.getPanelTransitionOpacity(panel) > 0.001;
			}
			target.frame.dataset.stagePanelBound = '';
		});
	}

	private createPanelProjectionRoot(child: Object3D) {
		return this.panels.createPanelProjectionRoot(child);
	}

	private setPanelProjectionTransform(
		root: THREE.Group,
		targetX: number,
		targetY: number,
		targetZ: number
	) {
		return this.panels.setPanelProjectionTransform(root, targetX, targetY, targetZ);
	}

	private createMinimap(index: number, options?: StageMinimapOptions) {
		this.minimapController.createMinimap(index, options);
		this.syncModelSequence();
	}

	private observePanelTargets() {
		this.pageBinding.observe(this.requestPanelSync);
	}

	private syncPanelLayouts(force = false) {
		if (!this.panelTargets.length || (!this.layoutDirty && !force)) return;
		this.layoutDirty = false;
		const measurePanels = force || this.panelMeasurementsDirty;

		this.panelTargets.forEach((target, index) => this.syncPanelLayout(target, index, measurePanels));
		this.panelMeasurementsDirty = false;
	}

	private syncPanelLayout(target: StagePanelTarget, index: number, measurePanels: boolean) {
		const runtime = this.panelRuntimes[index];
		if (!runtime) return;
		// Preserve the last popup mesh while closed instead of resizing it to a 1px box.
		if (target.nativeContent && target.getVisible?.() === false) return;

		const options = this.getMeasuredPanelOptions(target, measurePanels);
		const geometryChanged = hasPanelGeometryChanged(runtime.options, options);
		if (geometryChanged) {
			const radius = options.radius ?? runtime.options.radius;
			runtime.glass?.setVisualSize(options.width, options.height, radius);
			runtime.options.width = options.width;
			runtime.options.height = options.height;
			runtime.options.radius = radius;
		}

		const currentRuntime = this.panelRuntimes[index];
		if (!currentRuntime) return;
		currentRuntime.options.position.x = options.position!.x;
		currentRuntime.options.position.y = options.position!.y;
		if (currentRuntime.projectionRoot) {
			currentRuntime.group.position.set(0, 0, 0);
			this.setPanelProjectionTransform(
				currentRuntime.projectionRoot,
				options.position!.x,
				options.position!.y,
				0
			);
		} else {
			currentRuntime.group.position.set(options.position!.x, options.position!.y, 0);
		}

		// Intrinsic DOM sizing and native popover layout remain owned by the adapter.
		if (!target.nativeContent) {
			if (currentRuntime.surface === 'glass') {
				this.updateContentElement(target.content, currentRuntime, target.contentInset);
			} else {
				this.updateSurfaceElement(
					target.surfaceElement,
					currentRuntime,
					currentRuntime.options.width,
					currentRuntime.options.height,
					Boolean(target.minimap)
				);
			}
		}

		if (currentRuntime.content) {
			if (currentRuntime.contentProjectionRoot) {
				currentRuntime.content.position.set(0, 0, 0);
				this.setPanelProjectionTransform(
					currentRuntime.contentProjectionRoot,
					currentRuntime.options.position.x,
					currentRuntime.options.position.y,
					PANEL_CONTENT_Z
				);
			} else {
				currentRuntime.content.position.set(
					currentRuntime.options.position.x,
					currentRuntime.options.position.y,
					PANEL_CONTENT_Z
				);
			}
		}

		if (geometryChanged && target.minimap) this.minimapController.resizeMinimap(index, target.minimap);
	}

	/** Commit anchor DOM positions and dependent native surfaces in one render transaction. */
	private renderPanelContents() {
		this.cssRenderer.render(this.panelContentScene, this.panelCamera);
		this.renderFlatPanelSurfaces();
		this.panelTargets.forEach((target, index) => {
			if (!target.nativeContent || !target.updateNativeLayout || target.getVisible?.() === false) return;
			target.updateNativeLayout();
			// Only positioned popovers need a second layout pass after their anchor's
			// DOM projection. Static shell panels already received their focus pose;
			// resetting their projection here detached glass from the moving content.
			this.syncPanelLayout(target, index, true);
			const runtime = this.panelRuntimes[index];
			if (runtime) runtime.group.visible = this.isPanelTargetVisible(index);
		});
	}

	private replacePanel(index: number, options: LiquidGlassPanelOptions) {
		if (!this.pipeline.activeRenderTargets) return;

		const runtime = this.panelRuntimes[index];
		const previousPanel = runtime?.glass;
		if (!runtime || !previousPanel) return;
		const nextPanel = new LiquidGlassPanel(this.pipeline.getPanelBlurTexture(options), options);
		nextPanel.group.rotation.copy(previousPanel.group.rotation);
		nextPanel.group.scale.copy(previousPanel.group.scale);
		previousPanel.group.removeFromParent();
		previousPanel.dispose();

		runtime.glass = nextPanel;
		runtime.group = nextPanel.group;
		runtime.options = nextPanel.options;
		if (runtime.projectionRoot) {
			nextPanel.group.position.set(0, 0, 0);
			runtime.projectionRoot.add(nextPanel.group);
		} else {
			this.panelScene.add(nextPanel.group);
		}
	}

	private getMeasuredPanelOptions(target: StagePanelTarget, forceMeasurement = false) {
		let cachedRect = this.pageBinding.getPanelRect(target.frame);
		if (!cachedRect || forceMeasurement) {
			cachedRect = this.pageBinding.measurePanel(target, this.currentScrollX, this.currentScrollY);
			this.pageBinding.setPanelRect(target.frame, cachedRect);
		}
		const rect = this.resolveStageRect(cachedRect);
		const width = Math.max(rect.width, 1);
		const height = Math.max(rect.height, 1);

		return {
			...target.options,
			width,
			height,
			position: getStagePositionFromRect(rect)
		} satisfies LiquidGlassPanelOptions;
	}

	private measureStageRect(element: HTMLElement): CachedStageRect {
		return this.pageBinding.measure(element, this.currentScrollX, this.currentScrollY);
	}

	private resolveStageRect(rect: CachedStageRect) {
		return this.pageBinding.resolve(rect, this.currentScrollX, this.currentScrollY);
	}

	private isPanelTargetVisible(index: number) {
		const target = this.panelTargets[index];
		if (!target) return true;
		if (!this.detailMediaActive && target.frame.closest('[data-spatial-model-controls]')) return false;
		if (target.getVisible?.() === false) return false;
		if (this.fullscreenSection) return target.frame.closest<HTMLElement>('[data-section-controls]')?.dataset.sectionControls === this.sectionFullscreenId;
		if (this.fullscreen) return Boolean(target.minimap || target.focusReactive === 'top-right' ||
			target.content.hasAttribute('data-stage-fullscreen-visible'));
		const cachedRect = this.pageBinding.getPanelRect(target.frame);
		if (!cachedRect) return true;

		return isViewportRectVisible(
			this.resolveStageRect(cachedRect),
			window.innerWidth,
			window.innerHeight,
			VIEWPORT_CULL_MARGIN
		);
	}

	private resizeRenderer(invalidate = true) {
		const width = window.innerWidth;
		const height = window.innerHeight;
		this.rendererSize.set(width, height);
		this.panelMeasurementsDirty = true;
		this.viewportMeasurementDirty = true;

		this.pipeline.resizeRenderTargets();
		this.pipeline.resizeOutline(width, height);

		this.updateStageCameraProjection();

		const panelCameraDistance = getPerspectiveDistance(height, PANEL_CAMERA_FOV);
		this.panelCamera.aspect = width / height;
		this.panelCamera.near = Math.max(panelCameraDistance / 1000, 0.1);
		this.panelCamera.far = panelCameraDistance + 2000;
		this.panelCamera.position.set(0, 0, panelCameraDistance);
		this.panelCamera.lookAt(0, 0, 0);
		this.panelCamera.updateProjectionMatrix();
		this.cssRenderer.setSize(width, height);
		this.flatPanelLayer.style.width = `${width}px`;
		this.flatPanelLayer.style.height = `${height}px`;
		this.flatPanelLayer.style.perspective = `${panelCameraDistance}px`;
		this.nativePanelLayer.style.width = `${width}px`;
		this.nativePanelLayer.style.height = `${height}px`;

		this.layoutDirty = true;
		this.syncPanelLayouts(true);
		if (invalidate) this.requestRender();
	}

	/**
	 * Forces WebGPU to allocate and bind both quality levels before input starts.
	 * `RenderTarget` construction and `setSize()` only configure descriptors; the
	 * backend textures, blur intermediates, pipelines, and texture bindings are
	 * materialized by these real offscreen/canvas render passes.
	 */

	private updateViewportFrame() {
		const width = window.innerWidth;
		const height = window.innerHeight;
		const sectionFrame = this.readDetailSections?.()?.modelFrame;
		if (this.fullscreenSection) {
			const section = this.fullscreenSection.callouts?.find(s => s.id === this.sectionFullscreenId)?.element;
			const fit = sectionFullscreenLayout(width, height, section?.dataset.contentSide === 'left' ? 'left' : 'right',
				section?.hasAttribute('data-spatial-inspection-section')).model;
			this.stageViewportVisible = true;
			this.viewportFrame.set(fit.x, fit.y, fit.width, fit.height);
			this.viewportLayoutSize.set(fit.width, fit.height);
			return;
		}
		if (sectionFrame && !this.fullscreen) {
			this.stageViewportVisible = true;
			this.viewportFrame.set(sectionFrame.left, sectionFrame.top, sectionFrame.width, sectionFrame.height);
			this.viewportLayoutSize.set(sectionFrame.width, sectionFrame.height);
			return;
		}
		const sectionArea = this.readDetailSections?.()?.modelArea;
		const element = sectionArea ?? this.viewportTarget?.element;
		if (!element || this.fullscreen) {
			this.stageViewportVisible = true;
			this.viewportFrame.set(0, 0, width, height);
			this.viewportLayoutSize.set(width, height);
			return;
		}

		if (!sectionArea && (!this.pageBinding.viewportRect || this.viewportMeasurementDirty)) {
			this.pageBinding.viewportRect = this.measureStageRect(element);
			this.viewportMeasurementDirty = false;
		}
		const rect = this.resolveStageRect(sectionArea ? this.measureStageRect(sectionArea) : this.pageBinding.viewportRect!);
		if (sectionArea) {
			const top = Math.max(100, Math.min(rect.top, height - Math.min(rect.height, height - 120)));
			rect.top = top; rect.bottom = top + Math.min(rect.height, height - 120);
		}

		if (rect.width < 1 || rect.height < 1) {
			this.stageViewportVisible = false;
			this.viewportFrame.set(0, 0, width, height);
			this.viewportLayoutSize.set(width, height);
			return;
		}
		this.viewportLayoutSize.set(Math.min(rect.width, width), Math.min(rect.height, height));
		this.stageViewportVisible = isViewportRectVisible(rect, width, height, VIEWPORT_CULL_MARGIN);
		const detailInput = this.catalog ? this.readLayoutMetrics?.('stable') : undefined;
		if (detailInput && !sectionArea) {
			// Use the same stable hero framing as split pages; scroll motion is
			// composed below instead of shrinking the clipped DOM viewport.
			const fit = resolveDetailLayout(detailInput).mediaFit;
			this.viewportFrame.set(fit.x, fit.y, fit.width, fit.height);
			this.viewportLayoutSize.set(fit.width, fit.height);
			return;
		}

		const left = THREE.MathUtils.clamp(rect.left, 0, width);
		const top = THREE.MathUtils.clamp(rect.top, 0, height);
		const right = THREE.MathUtils.clamp(rect.right, 0, width);
		const bottom = THREE.MathUtils.clamp(rect.bottom, 0, height);
		const frameWidth = Math.max(right - left, 1);
		const frameHeight = Math.max(bottom - top, 1);

		this.viewportFrame.set(left, top, frameWidth, frameHeight);
	}

	private getSpatialElementCameraFitDistance(bounds: THREE.Box3, viewDirection: THREE.Vector3) {
		return detailCameraFitDistance(bounds, viewDirection, this.camera, this.cameraSettings,
			{ width: window.innerWidth, height: this.detailProjectionHeight() },
			{ width: this.viewportLayoutSize.x, height: this.viewportLayoutSize.y });
	}

	private rememberFittedViewportMetrics() {
		this.fittedViewportMetrics.set(
			window.innerWidth,
			this.detailProjectionHeight(),
			this.viewportLayoutSize.x,
			this.viewportLayoutSize.y
		);
	}

	private refitCameraForViewport() {
		if (!this.controls || !this.initialViewCaptured || this.modelBounds.isEmpty()) return;

		const metricsChanged =
			Math.abs(this.fittedViewportMetrics.x - window.innerWidth) > 0.5 ||
			Math.abs(this.fittedViewportMetrics.y - this.detailProjectionHeight()) > 0.5 ||
			Math.abs(this.fittedViewportMetrics.z - this.viewportLayoutSize.x) > 0.5 ||
			Math.abs(this.fittedViewportMetrics.w - this.viewportLayoutSize.y) > 0.5;
		if (!metricsChanged) return;

		const previousMinDistance = this.controls.minDistance;
		const previousMaxDistance = this.controls.maxDistance;
		const previousEffectiveDistance = this.getEffectiveCameraDistance();
		const zoom =
			previousMaxDistance - previousMinDistance > 0.0001
				? THREE.MathUtils.clamp(
						(previousMaxDistance - previousEffectiveDistance) /
							(previousMaxDistance - previousMinDistance),
						0,
						1
					)
				: 0;
		const initialDirection = this.initialCameraPosition
			.clone()
			.sub(this.initialControlsTarget)
			.normalize();
		const currentDirection = this.camera.position.clone().sub(this.controls.target).normalize();
		const maxDistance = Math.max(
			this.getSpatialElementCameraFitDistance(this.modelBounds, initialDirection),
			this.modelRadius * 0.6
		);
		const focusRange = getZoomFocusDistanceRange(maxDistance, this.modelRadius);
		const minDistance = (this.readDetailSections?.()?.anchors.length ?? 0) > 1 ? maxDistance / 40 : focusRange.closeDistance * 0.64;
		const nextEffectiveDistance = this.readDetailSections?.() ? previousEffectiveDistance * maxDistance / previousMaxDistance : THREE.MathUtils.lerp(maxDistance, minDistance, zoom);
		const currentFovTangent = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
		const initialFovTangent = Math.tan(THREE.MathUtils.degToRad(this.initialCameraFov * 0.5));
		const nextPhysicalDistance =
			nextEffectiveDistance * (initialFovTangent / Math.max(currentFovTangent, 0.0001));

		this.interaction.setFocusRange(focusRange.restDistance, focusRange.closeDistance);
		this.controls.minDistance = minDistance;
		this.controls.maxDistance = maxDistance;
		this.camera.position
			.copy(this.controls.target)
			.addScaledVector(currentDirection, nextPhysicalDistance);
		this.initialCameraPosition
			.copy(this.initialControlsTarget)
			.addScaledVector(initialDirection, maxDistance);
		this.camera.near = Math.max(maxDistance / 100, 0.01);
		this.camera.far = Math.max(maxDistance * 100, this.modelRadius * 20);
		this.camera.updateProjectionMatrix();
		this.camera.updateMatrixWorld(true);
		this.controls.update();
		// Browser chrome/viewport changes are layout, not a new inward gesture.
		this.interaction.rebaseViewportZoom(previousMinDistance, previousMaxDistance);
		this.rememberFittedViewportMetrics();
	}

	private updateStageCameraProjection() {
		const width = window.innerWidth;
		const height = window.innerHeight;
		this.updateViewportFrame();

		const viewportCenterX = this.viewportFrame.x + this.viewportFrame.z * 0.5;
		const viewportCenterY = this.viewportFrame.y + this.viewportFrame.w * 0.5;
		// Click enlargement clears the surrounding UI and eases the authored stage
		// projection into the whole viewport without panning the model's orbit target.
		const stageAlignment = this.fullscreenSection ? 1 : 1 - this.interaction.viewportCentering;
		const offsetX = (width * 0.5 - viewportCenterX) * stageAlignment;
		const projectionHeight = this.detailProjectionHeight();
		const offsetY = (projectionHeight - height) * 0.5 +
			(height * 0.5 - viewportCenterY + this.readHeroParallax().rise) * stageAlignment;

		this.camera.aspect = width / projectionHeight;
		if (projectionHeight !== height || Math.abs(offsetX) > 0.25 || Math.abs(offsetY) > 0.25) {
			this.camera.setViewOffset(width, projectionHeight, offsetX, offsetY, width, height);
		} else {
			this.camera.clearViewOffset();
		}
		this.refitCameraForViewport();
	}

	private handlePointerMove(event: PointerEvent) {
		// In a pure catalog, card and carousel proximity have their own input
		// owners. There is no detail raycast or glass panel pointer to advance.
		if (event.pointerType === 'mouse' && this.catalog && !this.viewportTarget && !this.visibleMinimapCount) {
			const pointer = this.interaction.pointer;
			const repaint = this.panels.respondsToPointer(event.clientX, event.clientY) ||
				(pointer.active && this.panels.respondsToPointer(pointer.x, pointer.y));
			// Retain the position for panels that scroll under a stationary mouse.
			pointer.x = event.clientX;
			pointer.y = event.clientY;
			pointer.active = true;
			if (repaint) this.requestRender();
			return;
		}
		return this.interaction.handlePointerMove(event);
	}

	private handlePointerDown(event: PointerEvent) {
		return this.interaction.handlePointerDown(event);
	}

	private handlePointerUp(event: PointerEvent) {
		return this.interaction.handlePointerUp(event);
	}

	private handleWheel(event: WheelEvent) {
		return this.interaction.handleWheel(event);
	}

	private handleScrollFrame(frame: StageScrollFrame) {
		if (this.disposed) return;
		pauseDeviceOrientationForScroll();
		this.currentScrollX = frame.scrollX;
		this.currentScrollY = frame.scrollY;

		if (this.renderRequestId) cancelAnimationFrame(this.renderRequestId);
		this.renderRequestId = 0;
		if (!this.scrollActive) {
			// Refresh document-space anchors once at the start of a scroll gesture.
			// Subsequent frames only subtract the current scroll offset.
			this.panelMeasurementsDirty = true;
			this.viewportMeasurementDirty = true;
			this.pipeline.setScrollRenderQuality(true);
		}
		this.scrollActive = true;
		this.layoutDirty = true;
		this.renderInvalidated = true;
		if (this.scrollEndTimer) window.clearTimeout(this.scrollEndTimer);
		this.scrollEndTimer = window.setTimeout(this.finishScroll, SCROLL_SETTLE_DELAY);

		const scrollY = frame.scrollY;
		const scrollDelta = scrollY - this.lastScrollY;
		this.lastScrollY = scrollY;
		if (scrollDelta > 0.5 && !this.spaceMouseMoving) {
			this.requestScrollZoomReset(scrollDelta);
		}

		// The shared scroll callback already runs inside requestAnimationFrame and
		// after dock mutations, so rendering here avoids adding another frame of lag.
		this.renderFrame();
	}

	private requestScrollZoomReset(scrollDelta: number) {
		if (this.readDetailSections?.()) return;
		return this.interaction.requestScrollZoomReset(scrollDelta);
	}

	private clearZoomReset() {
		return this.interaction.clearZoomReset();
	}

	private clearWheelZoom() {
		return this.interaction.clearWheelZoom();
	}

	private getEffectiveCameraDistance() {
		return this.interaction.getEffectiveCameraDistance();
	}

	private handlePointerLeave() {
		return this.interaction.handlePointerLeave();
	}

	private updateControlsAvailability() {
		return this.interaction.updateControlsAvailability();
	}

	private reportZoomFocus(state: StageZoomFocusState) {
		const change = Math.max(
			Math.abs(state.focus - this.lastReportedZoomFocus.focus),
			Math.abs(state.uiFocus - this.lastReportedZoomFocus.uiFocus),
			Math.abs(state.uiOpacity - this.lastReportedZoomFocus.uiOpacity),
			Math.abs(state.minimapFocus - this.lastReportedZoomFocus.minimapFocus)
		);
		if (!this.onZoomFocusChange || change < ZOOM_FOCUS_NOTIFY_EPSILON) return;

		this.lastReportedZoomFocus = { ...state };
		this.onZoomFocusChange(state);
	}

	private getZoomFocusFactor() {
		return this.interaction.getZoomFocusFactor();
	}

	private getZoomReferenceTarget() {
		return this.interaction.getZoomReferenceTarget();
	}

	private getProjectedMinimapModelRect(minimap: StageMinimapState) {
		return this.minimapController.getProjectedMinimapModelRect(minimap);
	}

	private updateMinimapOverlayVisibility(minimap: StageMinimapState) {
		return this.minimapController.updateMinimapOverlayVisibility(minimap);
	}

	private setMinimapDisplayModelOpacity(minimap: StageMinimapState, opacity: number) {
		return this.minimapController.setMinimapDisplayModelOpacity(minimap, opacity);
	}

	private updatePanelPointerInteraction(delta: number) {
		return this.panels.updatePanelPointerInteraction(delta);
	}

	/**
	 * Switches settled, screen-aligned panels out of every transformed ancestor.
	 * Two stable frames prevent mode churn while the damped pose snaps back to rest.
	 */
	private updatePanelDomRenderModes() {
		return this.panels.updatePanelDomRenderModes();
	}

	private renderFlatPanelSurfaces() {
		return this.panels.renderFlatPanelSurfaces();
	}

	private meter?: FrameMeter;
	/** Subscribe to live submissions after init. Removing the observer stops timing. */
	observeFrames(listener: (sample: StageDiagnostics) => void) {
		this.meter?.dispose();
		const meter = this.meter = new FrameMeter(this.renderer, this.assets, listener);
		return () => {
			if (this.meter === meter) {
				meter.dispose();
				this.meter = undefined;
			}
		};
	}

	private renderFrame(force = false) {
		// Synchronous page binding and scroll callbacks can also submit a
		// frame. Only the portal owns the lens until the handoff is done.
		if (this.portalUpdate) return;
		if (!this.meter) return this.submitFrame(force);
		const end = this.meter.begin(this.journey ? 'journey' : this.scrollActive ? 'scroll' :
			this.viewportTarget ? 'detail' : this.spatialHero ? 'hero' : 'page', this.spatialHero?.diagnostics);
		try { this.submitFrame(force); } finally { end(); }
	}

	private submitFrame(force = false) {
		// Theme/navigation changes can request a list-only frame while init() is
		// still awaiting the GPU backend. init() requests a fresh frame when ready.
		if (this.disposed || !this.renderer.initialized) return;
		if (!force && (this.stagedAwaitingFirstFrame || this.flight || this.heroApproach || (this.heroMotion && this.returnProjection && this.spatialCapture))) return;
		if (this.controls) this.heroParallax.remove(this.camera, this.controls.target);
		if (!this.disposed && (this.rendererSize.x !== window.innerWidth || this.rendererSize.y !== window.innerHeight))
			this.resizeRenderer(false);
		const renderTargets = this.pipeline.activeRenderTargets;
		const listOnly = this.catalog && !this.viewportTarget;
		if (this.deviceOrientationEnabled && !listOnly && this.model && !this.releaseDeviceOrientation)
			this.releaseDeviceOrientation = retainListDeviceOrientation(this.container, () => {});
		else if (listOnly && this.releaseDeviceOrientation) {
			this.releaseDeviceOrientation();
			this.releaseDeviceOrientation = undefined;
		}
		if (this.disposed || (!listOnly && (!renderTargets || !this.pipeline.stageDisplayQuad))) return;
		if (!force && document.hidden) return;
		if (listOnly && !document.hidden && this.journey) {
			if (!this.journeyReady || !this.spatialHero) return;
			try {
				if (this.journey.render(this.renderer, this.spatialHero)) {
					this.scheduleRender();
					return;
				}
			} catch (error) {
				console.warn('Unable to complete hero transition. Presenting the destination.', error);
			}
			this.cancelHeroJourney(true);
			return;
		}
		if (listOnly && !document.hidden && this.spatialHero?.entering) {
			this.spatialHero.render(this.renderer);
			if (!this.spatialHero?.entering) this.requestRender();
			return;
		}
		if (listOnly && !document.hidden && this.previews?.render(this.renderer, this.scrollActive)) return;
		if (!force && !this.renderInvalidated && !this.animationActive) {
			// A hero-only pointer or tilt frame does not invalidate panels or catalog outputs.
			if (listOnly) this.spatialHero?.render(this.renderer);
			return;
		}

		this.renderInvalidated = false;
		this.renderer.setCanvasTarget(this.backgroundCanvasTarget);
		this.renderer.setClearColor(0xffffff, 1);

		const now = performance.now();
		const delta = Math.min((now - this.lastFrameTime) / 1000, 0.05);
		this.advancePreparedPage(now);
		this.lastFrameTime = now;
		this.backgroundCanvas.style.visibility = listOnly && !this.outgoingBackground ? 'hidden' : '';
		this.catalogLayerAnimating = !(listOnly && this.flight && this.returnToSpatialHero) &&
			(this.catalogLayer?.update(this.renderer, this.scene.environment, now,
				listOnly ? this.spatialHero?.contentTop : 0, this.readLayoutMetrics?.('stable')?.height,
				listOnly && this.scrollActive && this.previews?.canDeferColdLoads) ?? false);
		this.updateControlsAvailability();
		if (listOnly) {
			this.sectionCallouts.clear(); this.inspection.clear();
			// The list has no hero camera. Never inherit close-up hiding/offsets from the DETAIL.
			this.panelFocus = 0;
			this.panelUiFocus = 0;
			this.minimapFocus = 0;
			this.reportZoomFocus({ focus: 0, uiFocus: 0, uiOpacity: 1, minimapFocus: 0 });
			this.syncPanelLayouts();
			const panelsAnimating = this.updatePanelPointerInteraction(delta);
			const domAnimating = this.updatePanelDomRenderModes();
			this.renderPanelContents();
			this.pipeline.renderFrame(true, false);
			if (!this.returnToSpatialHero || this.heroMotion) this.spatialHero?.render(this.renderer);
			this.scheduleStagedPreparation();
			this.animationActive = this.catalogLayerAnimating || panelsAnimating || domAnimating;
			if (!force && (this.animationActive || this.renderInvalidated)) this.scheduleRender();
			return;
		}
		if (!renderTargets) return;
		const source = this.readDetailSource?.();
		// Restore the actual section pose before measuring the destination, even
		// while the foreground capture exclusively owns the moving model.
		const binding = Boolean(source && this.catalogHandoff && !this.catalogDockTarget && !this.detailStory.value);
		if (source && this.fullscreenSection) {
			const id = this.sectionFullscreenId!;
			const section = source.callouts?.find(s => s.id === id);
			if (section?.assembly && (source.callouts !== this.fullscreenSection.callouts ||
				this.fullscreenSection.assemblyPresentation?.progress !== 1)) {
				const selectedStep = section.assembly.selectedStep;
				this.fullscreenSection.callouts = source.callouts;
				this.fullscreenSection.assembly = { id, selectedStep };
				this.fullscreenSection.assemblyPresentation = { id, selectedStep, progress: 1 };
			}
		} else if (source && this.detailMediaActive && (binding || (!this.catalogHandoff && !this.spatialCapture))) {
			const presented = this.detailStory.advance(source, now, delta,
				this.detailReducedMotion?.matches === true, this.storyContacts.size > 0);
			source.onPresentation?.(presented);
		}
		this.updateStageCameraProjection();
		this.updateDetailSectionPose(binding);
		const { controls: controlsAnimating, wheel: wheelZoomAnimating } = this.interaction.advance(
			now,
			delta
		);
		let deviceAnimating = false;
		if (this.deviceOrientationEnabled && this.model?.parent === this.scene && !this.catalogHandoff && !this.spatialCapture) {
			if (this.detailReducedMotion?.matches) this.deviceMotion.reset();
			else if (!isDeviceOrientationPaused()) {
				// Inverting the model frame moves the whole room as well. Limit this
				// to a small screen-relative orbit and keep the horizon level.
				const room = this.detailWorld;
				deviceAnimating = this.deviceMotion.update(
					getListDeviceYaw() * (room ? 0.24 : 1.2),
					getListDevicePitch() * (room ? 0.21 : 1.2),
					room ? 0 : getListDeviceRoll(), delta);
			}
			this.deviceMotion.apply(this.model, this.camera, this.initialControlsTarget);
		}

		// The damped camera distance is the single animation clock for geometry and
		// every close-up UI phase. Phase remapping remains, temporal lag does not.
		this.panelFocus = this.detailMediaActive ? this.getZoomFocusFactor() : 0;
		this.panelUiFocus = this.fullscreen ? 1 : this.readDetailSections?.() && !this.detailTimeline.isManual ? this.sectionUiFocus : this.interaction.getUiFocus(this.panelFocus);
		this.minimapFocus = this.fullscreen ? 1 : getSequencedMinimapFocus(this.readDetailSections?.() ? this.panelUiFocus : this.panelFocus, this.panelUiFocus, window.innerWidth);
		this.updateStageCameraProjection();
		this.interaction.compensateZoomAnchor();
		if (this.controls) this.heroParallax.apply(this.camera, this.controls.target, this.readHeroParallax());
		this.reportZoomFocus({
			focus: this.panelFocus,
			uiFocus: this.panelUiFocus,
			uiOpacity: getPanelFocusOpacity(this.panelUiFocus),
			minimapFocus: this.minimapFocus
		});
		this.syncPanelLayouts();
		// Apply after this frame's morph/layout, before captures or model rendering.
		this.syncModelSequence();
		const panelsAnimating = this.updatePanelPointerInteraction(delta);
		const panelDomModeAnimating = this.updatePanelDomRenderModes();

		this.renderPanelContents();
		this.inspectionRotation.makeRotationFromEuler(this.inspectionAngles.set(this.modelSettings.rotation?.x ?? 0, this.modelSettings.rotation?.y ?? 0, this.modelSettings.rotation?.z ?? 0));
		const detail = this.readDetailSections?.();
		const build = detail?.assembly;
		const inspectionOwner = detail?.callouts?.find(section => build ? section.id === build.id :
			Boolean(detail.inspection) && section.inspection === detail.inspection);
		const parts = inspectionOwner?.assembly?.parts;
		const additions = build && parts && (inspectionOwner?.assembly?.overview
			? assemblyOverview : parts.definition.assemblySteps?.[build.selectedStep - 1]);
		const dark = Boolean(inspectionOwner && this.isDarkRoom());
		if (this.inkOwner !== inspectionOwner?.element || this.inkDark !== dark) {
			this.inkOwner = inspectionOwner?.element;
			this.inkDark = dark;
			if (this.inkOwner) this.inspection.setAccent(getComputedStyle(this.inkOwner).getPropertyValue('--spatial-element-accent').trim() || '#007d67');
		}
		this.inspection.update(this.detailMediaActive && !this.catalogHandoff && !this.spatialCapture ? additions ? parts : detail?.inspection : undefined,
			this.model ?? undefined, [this.assetInstance?.scene, this.highInstance?.scene].filter((root): root is Object3D => Boolean(root)), this.lodPair?.revision, this.inspectionRotation, additions);
		const reduced = this.detailReducedMotion?.matches === true;
		// The wipe can outlive the interactive section (e.g. a fast scroll).
		// Its partial endpoint retains the focus finish until the last mixed frame.
		const wipe = detail?.assemblyPresentation;
		const focused = wipe && wipe.progress > 0 && !this.catalogHandoff && !this.spatialCapture &&
			(build?.id === wipe.id ? inspectionOwner : detail?.callouts?.find(section => section.id === wipe.id))?.assembly?.stepFocus;
		const fadingContext = this.assemblyFocus.update(focused ? wipe.selectedStep : 0, now, focused && !inspectionOwner ? this.isDarkRoom() : dark, reduced);
		this.interaction.updateInspectionHover();
		const fadingHighlight = this.inspection.animate(now, reduced);
		this.sectionCallouts.update(this.readDetailSections?.(), this.model ?? undefined, this.camera,
			this.detailMediaActive && !this.catalogHandoff && !this.spatialCapture && !this.fullscreen ? getPanelFocusOpacity(this.panelUiFocus) : 0);
		// The DOM and overlay canvases remain at native resolution. Reuse the
		// scroll capture only while the camera is moving, never during a handoff.
		// The damping loop schedules a final still frame at full resolution.
		if (!this.scrollActive) {
			const moving = this.modelInteractionActive || controlsAnimating || wheelZoomAnimating ||
				this.spaceMouseMoving || this.viewResetActive || this.zoomResetTargetDistance !== undefined;
			this.pipeline.setMotionRenderQuality(moving && !force && !this.catalogHandoff &&
				!this.spatialCapture && !this.refinement && !this.deferredZoomPreparation);
		}
		this.pipeline.renderFrame(false, !this.scrollActive && !this.catalogHandoff);
		this.scheduleStagedPreparation();

		this.animationActive = fadingContext || fadingHighlight ||
			(!this.fullscreenSection && this.detailStory.animating) ||
			deviceAnimating ||
			(this.detailMediaActive && this.presentation.readiness.animating) ||
			this.catalogLayerAnimating ||
			(this.detailMediaActive && this.stageViewportVisible &&
				(!this.catalogHandoff || this.catalogMotionComplete) &&
				Boolean(this.refinement)) ||
			this.spaceMouseMoving ||
			controlsAnimating ||
			wheelZoomAnimating ||
			this.wheelZoomTargetDistance !== undefined ||
			this.zoomResetTargetDistance !== undefined ||
			this.viewResetActive ||
			panelsAnimating ||
			panelDomModeAnimating;

		if (!this.animationActive && !this.renderInvalidated) this.zoomFilters.schedule();
		if (!force && (this.animationActive || this.renderInvalidated)) this.scheduleRender();
	}

	/** Draws only spatial UI into the transparent canvas above the page DOM. */

	/** Renders every glass surface below the DOM while preserving minimap screen projection. */

	private renderStage() {
		if (this.modelSequence.state) this.assemblyFocus.render(this.renderer, () => this.renderProduct());
		else this.renderProduct();
	}
	private renderProduct() {
		if (
			this.detailMediaActive && this.stageViewportVisible &&
			(!this.catalogHandoff || this.catalogMotionComplete) &&
			this.pageModelReady &&
			this.presentation.renderRefinement(
				this.renderer,
				this.scene,
				this.pagePreparation?.environment.value?.target.texture,
				() => this.pipeline.renderStageContents(),
				(model, outline) => {
					this.collectModelPickTargets(model);
					this.pipeline.createModelOutline(outline);
				},
				window.matchMedia('(prefers-reduced-motion: reduce)').matches,
				{ backgroundReveal: this.catalogBackgroundReveal.value,
					advanceClock: !(this.stagedRevealPreparing && this.stagedRevealPreparing === this.stagedSceneCacheOwner) }
			)
		)
			return;
		this.pipeline.renderStageContents();
	}
}
