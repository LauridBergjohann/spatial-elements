export * from './spatial-element/index.js';
export { default as Panel } from './stage/Panel.svelte';
export { default as Stage } from './stage/Stage.svelte';
export { default as StageViewport } from './stage/StageViewport.svelte';
export { catalogViewLink } from '@spatial-elements/core';
export { createCatalogEndpointAction } from './catalog/catalogEndpointAction.js';
export { default as ScrollNavigationBridge } from './catalog/ScrollNavigationBridge.svelte';
export { default as ButtonGroup } from './stage/ButtonGroup.svelte';
export type { ButtonGroupItem } from './stage/buttonGroup.js';

export { getSpatialThemeStyle } from './spatial-element/spatialThemeStyle.js';

export type { HeroResolver, HeroTransitionEvent } from './stage/heroNavigation.js';
export type { StageDiagnostics } from '@spatial-elements/core';

export { htmlTransition, returnToSpatial, type HtmlTransitionOptions, type HtmlReturnOptions } from './stage/htmlTransition.js';

export { spatialNavigationKind, type SpatialNavigationKind } from './stage/navigationState.js';
export { createHeroResolver, preloadSpatialRoute, type HeroResolverOptions } from './stage/preload.js';
export { retainSpatialPage } from './stage/retainSpatialPage.svelte.js';
export { onSpatialPortal, type SpatialPortalEvents } from './stage/portalEvents.js';
export { decodeBackdropImages } from './spatial-element/backdropReady.js';
