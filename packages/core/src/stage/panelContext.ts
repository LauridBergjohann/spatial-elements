
import type { LiquidGlassPanelOptions } from './LiquidGlassPanel.js';
import type { StageMinimapDockedView, StagePanelSurface } from './stageTypes.js';

export const STAGE_CONTEXT_KEY = Symbol('stage');

/** Notifies an active stage that externally positioned panel frames changed layout. */
export const STAGE_PANEL_LAYOUT_EVENT = 'stage:panel-layout';

/** Notifies an active stage that an external panel visual changed without affecting layout. */
export const STAGE_PANEL_VISUAL_EVENT = 'stage:panel-visual';

export interface StagePanelPose {
	width: number;
	height: number;
	position: { x: number; y: number };
}

export interface StagePanelShape {
	radius: number;
	squareBottom?: boolean;
	contentInset?: number;
}

export type StagePanelTheme = Omit<
	LiquidGlassPanelOptions,
	'width' | 'height' | 'position' | 'radius' | 'squareBottom'
> & {
	/** Semantic surface style. Defaults to the WebGPU-backed `glass` mode. */
	surface?: StagePanelSurface;
};



export interface StagePanelMinimapOptions {
	expandedHeight?: number;
	inset?: number;
	/** Additional unbounded scale applied to the fitted model. Values below 0.2 are clamped. */
	modelScale?: number;
	/** Model multiplier at full pointer hover. Use 1 to disable hover enlargement. */
	hoverModelScale?: number;
	/** Hover multiplier used once the minimap is expanded by camera zoom. */
	expandedHoverModelScale?: number;
	/** Optional spatial-element-specific presentation used while the minimap is docked. */
	dockedView?: StageMinimapDockedView;
	overlayColor?: string | number;
	overlayOpacity?: number;
	/** Gaussian blur radius in CSS pixels. */
	overlayBlur?: number;
	contextColor?: string | number;
	contextOpacity?: number;
	viewportColor?: string | number;
}

export interface StagePanelRegistration {
	getContentInset(): number;
	getElement(): HTMLElement | undefined;
	getFrameElement(): HTMLElement | undefined;
	getSurfaceElement(): HTMLElement | undefined;
	getPointerReactive(): boolean | 'lift';
	getFocusReactive?(): boolean | 'top-right';
	/** Neighbouring panel frame that shares a corner control's exit path. */
	getFocusAnchor?(): HTMLElement | undefined;
	getNativeContent?(): boolean;
	/** Runs synchronously before the native panel surface is measured and drawn. */
	updateNativeLayout?(): void;
	getVisible?(): boolean;
	/** Transient presentation alpha, read per frame without rebuilding a material. */
	getPresentationOpacity?(): number;
	/** Selection is read without rebuilding the minimap model. */
	getMinimapSelected?(): boolean;
	getMinimapOptions(): StagePanelMinimapOptions | undefined;
	getOptions(): LiquidGlassPanelOptions;
	getSurface(): StagePanelSurface;
	/** Returns the opacity of the panel surface without affecting panel content. */
	getSurfaceOpacity(): number;
	/** Returns a transient presentation scale applied to a rendered minimap model. */
	getMinimapModelScale(): number;
	/** Returns the animated transition from the regular to the docked minimap view. */
	getMinimapDockProgress(): number;
	/** Returns the viewport-space top edge used to anchor the rendered model. */
	getMinimapModelTop(): number | undefined;
	getMinimapModelCenterY?: () => number | undefined;
	getMinimapModelLeft?(): number | undefined;
}

export interface StageViewportRegistration {
	getElement(): HTMLElement | undefined;
}

export interface StageContext {
	readonly deviceOrientation?: boolean;
	registerScenePreview?(registration: import('../spatial-element/spatialHero.js').SpatialHeroRegistration): () => void;
	registerHero?(registration: import('../spatial-element/spatialHero.js').SpatialHeroRegistration): () => void;
	prepareHeroLink?(href: string): void;
	prefetchHero?(scene: import('../spatial-element/spatialHero.js').SpatialHeroScene): void;
	refreshHero?(): void;
	refreshDetailSections?(): void;
	navigateToSection?(id: string): boolean;
	/** Reframe an active section after an explicit action, without changing history. */
	revealSection?(id: string, onlyIfClipped: boolean): void;
	registerDetailSections?(read: () => import('../spatial-element/spatialSplitSection.js').DetailSectionFrame | undefined): () => void;
	/** Reactive, detail-only model state. Unavailable during SSR or model preparation. */
	getModelSequence?(key: string): import('./ModelSequenceController.js').SpatialModelSequenceState | undefined;
	setModelSequenceStep?(key: string, step: number): boolean;
	/** Detail-page ownership; stale route cleanup cannot reset a newer media selection. */
	registerDetailMedia?(read: () => import('../spatial-element/types.js').SpatialElementMediaItem['kind']): () => void;
	/** Cached browser layout metrics; unavailable during SSR. */
	getLayoutMetrics?(mode?: 'stable' | 'visible'): import('../spatial-element/responsiveLayout.js').ResponsiveLayoutInput | undefined;
	/** Reactive in framework adapters; false during SSR and until the GPU has painted. */
	isEnhanced?(): boolean;
	/** Local-driver integration is opt-in and may trigger a browser permission prompt. */
	setSpaceMouseEnabled?(enabled: boolean): void;
	isSpaceMouseEnabled?(): boolean;
	isSpaceMouseDesktop?(): boolean;
	getSpaceMouseState?(): import('./spaceMousePlatform.js').SpaceMouseState;
	getSpaceMousePermission?(): import('./spaceMousePermission.js').SpaceMousePermission;
	prefetchSpatialElement?(stage: import('../spatial-element/spatialElementScene.js').SpatialElementScene): void;
	registerPanel(panel: StagePanelRegistration): () => void;
	/** Refresh appearance from registered getters without rebinding the page or its camera. */
	updatePanelAppearance?(): void;
	registerViewport(viewport: StageViewportRegistration): () => void;
	/** Restores the element camera to its initial fitted pose. */
	resetView(): void;
	/** True for both native fullscreen and its viewport fallback. */
	isFullscreen?(): boolean;
	sectionFullscreenId?(): string | undefined;
	/** Current camera zoom focus, from the fitted detail view (0) to close-up (1). */
	getZoomFocus?(): number;
	/** Damped UI focus shared by panels and the document-scrolled detail pane. */
	getZoomUiFocus?(): number;
	setFullscreen?(fullscreen: boolean): void;
}
