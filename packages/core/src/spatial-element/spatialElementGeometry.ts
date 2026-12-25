import type { SpatialElementAssetResource } from '../catalog/spatialElementAssets.js';
import type { SpatialElementLodPair } from '../catalog/spatialElementLodPair.js';

/** Two required representations in the same authored coordinate frame. */
export interface SpatialElementGeometry {
	/** Representation to draw in a live hero. Defaults to high. Does not change the product's navigation identity. */
	heroLod?: 'low' | 'high' | 'auto';
	/** Longest projected edge (CSS pixels) at which an auto hero requests high. Default 320. */
	heroLodPixels?: number;
	/** Optional scene-card mesh in the same frame. Does not replace either navigation LOD. */
	preview?: string | SpatialElementAssetResource;
	/** Lightweight GLB used in categories and during navigation. A URL is sufficient. */
	low: string | SpatialElementAssetResource;
	/** Detailed GLB used on the detail page. The same URL as low shares one cached load. */
	high: string | SpatialElementAssetResource;
	/** Optional generated coordinate transform, column-major. Defaults to identity. */
	assetToFrame?: SpatialElementLodPair['assetToFrame'];
	/** Optional shared frame bounds. Without these, the Low model determines the fit. */
	bounds?: SpatialElementLodPair['bounds'];
	/** Optional generated frame revision, independent of each resource's revision. */
	revision?: string;
	/** Optional provenance; declaring a shared frame does not verify physical dimensions. */
	status?: SpatialElementLodPair['status'];
}

/** @internal Select a render resource without rewriting the shared pair used by camera flights. */
export function heroResource(geometry: SpatialElementGeometry, preview = false) {
	const pair = resolveSpatialElementGeometry(geometry, preview);
	return preview || geometry.heroLod === 'low' || geometry.heroLod === 'auto' ? pair.low : pair.high;
}

/** Adapt an existing asset-pipeline LOD pair without exposing its redundant sourceUrl. */
export function geometryFromLodPair(pair: SpatialElementLodPair): SpatialElementGeometry {
	const { sourceUrl: _, ...geometry } = pair;
	return geometry;
}

/** @internal Normalize URL shorthand once at the authoring/runtime boundary. */
export function resolveSpatialElementGeometry(
	geometry: SpatialElementGeometry,
	preview = false
): SpatialElementLodPair {
	const resource = (value: string | SpatialElementAssetResource): SpatialElementAssetResource => {
		const result =
			typeof value === 'string'
				? { url: value, format: 'glb' as const, revision: 'url-versioned' }
				: value;
		if (!result?.url?.trim() || !result.revision)
			throw new Error('geometry.low and geometry.high must each specify a non-empty model URL.');
		return result;
	};
	if (!geometry) throw new Error('Spatial elements require geometry: { low, high }.');
	const lowSource = preview ? geometry.preview ?? geometry.low : geometry.low;
	let low = resource(lowSource),
		high = resource(geometry.high);
	if (low.url === high.url) {
		if (
			typeof lowSource !== 'string' &&
			typeof geometry.high !== 'string' &&
			(low.revision !== high.revision ||
				low.format !== high.format ||
				JSON.stringify(low.requirements) !== JSON.stringify(high.requirements))
		) {
			throw new Error(
				'Identical geometry URLs must use matching resource revisions and decoder requirements.'
			);
		}
		// A role never changes asset identity, including when one side uses URL shorthand.
		low = high = typeof lowSource !== 'string' ? low : high;
	}
	return {
		low,
		high,
		sourceUrl: high.url,
		revision: geometry.revision ?? 'geometry-v1',
		status: geometry.status ?? 'provisional-shared-frame',
		assetToFrame: geometry.assetToFrame ?? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
		bounds: geometry.bounds
	};
}

/** Hysteresis avoids repeatedly decoding the other mesh on small pointer motions. */
export function projectedLevel(pixels: number, current: 'low' | 'high', threshold = 320) {
	const high = Number.isFinite(threshold) && threshold > 0 ? threshold : 320;
	return pixels >= high * (current === 'high' ? 0.8 : 1) ? 'high' : 'low';
}
