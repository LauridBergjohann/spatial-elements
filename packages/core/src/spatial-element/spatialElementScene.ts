import type { SpatialElementData, SpatialListItem } from './types.js';
import type { SpatialElementLodPair } from '../catalog/spatialElementLodPair.js';
import { resolveSpatialElementGeometry } from './spatialElementGeometry.js';

type ElementAppearance = Pick<
	SpatialElementData,
	| 'hdr'
	| 'environment'
	| 'environmentOptions'
	| 'background'
	| 'model'
	| 'camera'
	| 'gridView'
	| 'carouselView'
	| 'assetManifest'
	| 'fallbackImage'
	| 'fallbackImageSize'
>;
/** @internal Legacy renderer projection, derived from the single public geometry field. */
export interface SpatialElementScene extends ElementAppearance {
	spatialElementId?: string;
	glb: string;
	lodPair?: SpatialElementLodPair;
}
/** @internal Authoring inputs; never pass a renderer projection back through this boundary. */
export type SpatialElementSceneSource = ElementAppearance & Pick<SpatialElementData, 'geometry'> & { id?: string };

/** @internal Content and runtime pose callbacks never participate in asset identity. */
export function getSpatialElementScene(element: SpatialElementSceneSource): SpatialElementScene {
	const { hdr, background, model, camera, gridView, carouselView, assetManifest, fallbackImage, fallbackImageSize } =
		element;
	const lodPair = resolveSpatialElementGeometry(element.geometry);
	return {
		...(element.environment && { spatialElementId: element.id }),
		glb: lodPair.sourceUrl,
		lodPair,
		hdr,
		environment: element.environment,
		environmentOptions: element.environmentOptions,
		background,
		model,
		camera,
		gridView,
		carouselView,
		assetManifest,
		fallbackImage,
		fallbackImageSize
	};
}
/** @internal Text-only cards intentionally have no geometry. */
export function hasSpatialElementScene(
	element: SpatialListItem
): element is SpatialListItem & SpatialElementSceneSource {
	return Boolean(element.geometry && element.hdr);
}
