export { StageExperience } from './stage/StageExperience.js';
export { defaultSpatialMessages, resolveSpatialMessages, type SpatialMessages, type SpatialMessagesInput } from './spatial-element/messages.js';
export { SpatialElementAssetManager, GltfSpatialElementAssetLoader } from './catalog/assets/SpatialElementAssetManager.js';
export * from './spatial-element/types.js';
export { findSpatialElement, getSpatialListItems, getSpatialElementSectionStyle, isSpatialElementSectionId } from './spatial-element/spatialElement.js';
export { createSpatialTheme, resolveSpatialThemeRadii, resolveSpatialSectionBackgrounds, type SpatialThemeOptions } from './spatial-element/spatialTheme.js';
export type { CatalogPage } from './catalog/catalogPage.js';
export type { CarouselPresentation } from './catalog/catalogPose.js';
export { catalogViewLink } from './catalog/catalogViewLink.js';
export * from './catalog/spatialElementAssets.js';
export type { SpatialModelSequence, SpatialModelSequenceState, SpatialModelSequenceControls } from './stage/ModelSequenceController.js';
export * from './catalog/spatialElementLodPair.js';
export type { StageExperienceOptions, StageRenderSettings } from './stage/stageTypes.js';

export { geometryFromLodPair, type SpatialElementGeometry } from './spatial-element/spatialElementGeometry.js';
export * from './spatial-element/responsiveLayout.js';

export type { SpatialSectionView, SpatialSectionCallout } from './spatial-element/spatialSplitSection.js';

export type { SpatialInspectionDefinition, SpatialInspectionItem, SpatialInspectionTarget, SpatialInspectionContentState } from './spatial-element/spatialInspection.js';
export type { SpatialHeroContentAlignment, SpatialHeroContentVerticalAlignment, SpatialHeroHeight, SpatialHeroLayout, SpatialHeroHighlightOptions, SpatialGroundProjection, SpatialHeroSectionOptions, SpatialHeroScene, SpatialHeroCamera, SpatialHeroElement, SpatialHeroPose, SpatialHeroVector, SpatialHeroScrollHeader, SpatialEnvironment, SpatialEnvironmentVariant, SpatialSurfaceLight, SpatialEnvironmentOptions, SpatialPlacement, SpatialDetailEnvironment } from './spatial-element/spatialHero.js';

export { spatialHeroFrom, resolveSpatialCollection, type SpatialElement, type SpatialObject, type SpatialScene, type SpatialScenePlacement, type SpatialListing, type SpatialCollectionEntry } from './spatial-element/spatialContent.js';

export type { StageDiagnostics } from './stage/stageDiagnostics.js';
export type { SpatialSurfaceOptions, SpatialImageTransition } from './spatial-element/spatialHero.js';
export { backdropPose, type BackdropLayout } from './spatial-element/backdrop.js';
export { compositionPath, compositionPose, compositionProgress, type CompositionPath, type CompositionInterval, type CompositionBox, type CompositionMotion, type SpatialCompositionLayer } from './spatial-element/composition.js';
