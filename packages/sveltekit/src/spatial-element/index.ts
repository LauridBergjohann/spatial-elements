export { default as BrandStageShell } from './BrandStageShell.svelte';
export { default as SpatialElementSummaryContent } from './SpatialElementSummaryContent.svelte';
export type { SpatialSummaryContext, SpatialSummarySnippet } from './spatialSummary.js';
export type { SpatialModelSequence, SpatialModelSequenceState, SpatialModelSequenceControls } from '@spatial-elements/core/stage/ModelSequenceController';
export { defaultSpatialMessages, resolveSpatialMessages, type SpatialMessages, type SpatialMessagesInput } from '@spatial-elements/core/spatial-element/messages';
export { default as SpatialElementPage } from './SpatialElementPage.svelte';
export { default as SpatialListPage } from './SpatialListPage.svelte';
export { default as Section } from './Section.svelte';
export { findSpatialElement, getSpatialListItems } from '@spatial-elements/core/spatial-element/spatialElement';
export type {
	SpatialElementAction,
	SpatialTheme,
	SpatialThemeRadii,
	SpatialSectionBackgrounds,
	SectionBackground,
	SectionBackgroundColor,
	SpatialElementBreadcrumb,
	SpatialElementData,
	SpatialCollectionPose,
	SpatialDockedPanelTheme,
	SpatialElementFeature,
	SpatialElementMediaItem,
	SpatialMinimapTheme,
	SpatialListItem,
	SpatialElementSectionDefinition,
	SpatialElementSectionNavigationItem,
	SpatialElementSectionStyle,
	SpatialSectionTheme
} from '@spatial-elements/core/spatial-element/types';

export { default as ContentPage } from './ContentPage.svelte';
export { default as ContentGrid } from './ContentGrid.svelte';
export { default as ContentBlock } from './ContentBlock.svelte';
export type { ContentGridSize, ContentSpan, SpatialCardSize } from '@spatial-elements/core/spatial-element/responsiveLayout';
export { default as SpatialCarouselSection } from './SpatialCarouselSection.svelte';
export { default as SpatialCardGridSection } from './SpatialCardGridSection.svelte';
export { default as SpatialHeroSection } from './SpatialHeroSection.svelte';
export { default as SpatialSurface } from './SpatialSurface.svelte';
export { default as SpatialBackdrop } from './SpatialBackdrop.svelte';
export type { BackdropComposition } from './backdropProjection.js';
export type { BackdropCamera } from '@spatial-elements/core/spatial-element/backdropOrbit';
export type { BackdropLayout } from '@spatial-elements/core/spatial-element/backdrop';
export type { SpatialSurfaceOptions } from '@spatial-elements/core/spatial-element/spatialHero';
export type { SpatialImageTransition, SpatialHeroContentAlignment, SpatialHeroContentVerticalAlignment, SpatialHeroHeight, SpatialHeroLayout, SpatialHeroHighlightOptions, SpatialGroundProjection, SpatialHeroSectionOptions, SpatialHeroScene, SpatialHeroCamera, SpatialHeroElement, SpatialHeroPose, SpatialHeroVector, SpatialHeroScrollHeader, SpatialEnvironment, SpatialEnvironmentVariant, SpatialSurfaceLight, SpatialEnvironmentOptions, SpatialPlacement, SpatialDetailEnvironment } from '@spatial-elements/core/spatial-element/spatialHero';
export type { ContentPageData } from '@spatial-elements/core/spatial-element/types';

export type { CarouselPresentation } from '@spatial-elements/core/catalog/catalogPose';
export { createSpatialTheme, resolveSpatialThemeRadii, resolveSpatialSectionBackgrounds, type SpatialThemeOptions } from '@spatial-elements/core/spatial-element/spatialTheme';
export type { StageRenderSettings, BackgroundSettings, StageModelSettings, StageCameraSettings } from '@spatial-elements/core/stage/stageTypes';

export { geometryFromLodPair, type SpatialElementGeometry } from '@spatial-elements/core/spatial-element/spatialElementGeometry';

export type { CardMediaAspect, CardMediaFit, SurfaceTone } from '@page-sections/core';

/** @deprecated Use SpatialCardGridSection. */
export { default as ListSection } from './SpatialCardGridSection.svelte';
/** @deprecated Use SpatialCarouselSection. */
export { default as CarouselSection } from './SpatialCarouselSection.svelte';
export type { SpatialCardGridOptions } from './spatialCardGrid.js';

export { default as SpatialFeatureSection } from './SpatialFeatureSection.svelte';
export { default as SpatialAssemblySection } from './SpatialAssemblySection.svelte';
export type { SpatialAssemblyContentState } from '@spatial-elements/core/spatial-element/spatialSplitSection';
export type { SpatialSectionView, SpatialSectionCallout } from '@spatial-elements/core/spatial-element/spatialSplitSection';

export { default as SpatialInspectionSection } from './SpatialInspectionSection.svelte';
export type { SpatialInspectionDefinition, SpatialInspectionItem, SpatialInspectionTarget, SpatialInspectionContentState } from '@spatial-elements/core/spatial-element/spatialInspection';

export { spatialHeroFrom, resolveSpatialCollection, type SpatialElement, type SpatialObject, type SpatialScene, type SpatialScenePlacement, type SpatialListing, type SpatialCollectionEntry } from '@spatial-elements/core/spatial-element/spatialContent';
export { default as SpatialCompositionHero } from './SpatialCompositionHero.svelte';
export { compositionPath, compositionPose, compositionProgress, type CompositionPath, type CompositionInterval, type CompositionBox, type CompositionMotion, type SpatialCompositionLayer } from '@spatial-elements/core/spatial-element/composition';
