import type { CardItem } from '@page-sections/core';
import type { SpatialElementData, SpatialListItem } from './types.js';
import type {
	SpatialEnvironment,
	SpatialHeroCamera,
	SpatialHeroScene,
	SpatialPlacement
} from './spatialHero.js';
import { getSpatialListItems } from './spatialElement.js';

interface SpatialContent {
	id: string;
	title: string;
	eyebrow?: string;
	description?: string;
	fallbackImage?: string;
	href?: string;
	actions?: CardItem['actions'];
}

/** One presentable asset, including assemblies. Orbit and fit remain object-specific. */
export type SpatialObject = SpatialContent & SpatialElementData & { kind: 'object' };

export interface SpatialScenePlacement extends SpatialPlacement {
	id: string;
	object: SpatialObject;
	/** Inherit the object URL, override it, or use null or '' for decoration. */
	href?: string | null;
	/** Link and tooltip text. Blank labels use the object title. */
	label?: string;
}

/** Pure data. Placements are local to the composition, never page or GPU instances. */
export interface SpatialScene extends SpatialContent {
	kind: 'scene';
	fallbackImage: string;
	/** Card poster captured in the dark theme. Defaults to fallbackImage. */
	darkFallbackImage?: string;
	/** Extra vertical crop as a fraction of overlay card height. Omit to measure the caption. */
	overlayShift?: number;
	portraitFallbackImage?: string;
	environment: SpatialEnvironment;
	camera: SpatialHeroCamera;
	portraitCamera?: SpatialHeroCamera;
	compactCamera?: SpatialHeroCamera;
	placements: readonly SpatialScenePlacement[];
}

export type SpatialElement = SpatialObject | SpatialScene;
export interface SpatialListing {
	source: SpatialElement;
	itemKey?: string;
	/** Override the default route, or null for a display-only occurrence. */
	href?: string | null;
	actions?: CardItem['actions'];
}
export type SpatialCollectionEntry = SpatialListItem | SpatialElement | SpatialListing;

/** @internal Normalized rendering input. Scene sources never enter the product catalog. */
export type SpatialCollectionItem = SpatialListItem & {
	scene?: SpatialScene;
	actions?: CardItem['actions'];
};

function objectItem(source: SpatialObject): SpatialListItem {
	return { ...getSpatialListItems([source], '')[0], href: source.href ?? '' };
}

export function resolveSpatialCollection(
	entries: readonly SpatialCollectionEntry[]
): SpatialCollectionItem[] {
	const keys = new Set<string>();
	return entries.map((entry) => {
		const listing = 'source' in entry ? entry : undefined;
		const source = 'source' in entry ? entry.source : entry;
		let item: SpatialCollectionItem;
		if (!('kind' in source)) item = source;
		else {
			const base =
				source.kind === 'object'
					? objectItem(source)
					: {
							id: source.id,
							title: source.title,
							eyebrow: source.eyebrow ?? '',
							description: source.description,
							fallbackImage: source.fallbackImage,
							scene: source,
							features: [],
							itemKey: JSON.stringify(['scene', source.id])
						};
			item = {
				...base,
				itemKey: listing?.itemKey ?? base.itemKey,
				href: listing?.href === null ? '' : (listing?.href ?? source.href ?? ''),
				actions: listing?.actions ?? source.actions
			};
		}
		const key = item.itemKey ?? item.id;
		if (keys.has(key))
			throw new Error('Duplicate spatial list key, supply a unique itemKey: ' + key);
		keys.add(key);
		return item;
	});
}

type HeroContent = SpatialHeroScene & { fallbackImage: string; portraitFallbackImage?: string };
type ObjectShot = Pick<
	SpatialScene,
	'camera' | 'portraitCamera' | 'compactCamera' | 'environment' | 'fallbackImage'
> & {
	placement?: Omit<SpatialScenePlacement, 'id' | 'object'>;
};

/** Project a reusable source into SpatialHeroSection props without copying a page. */
export function spatialHeroFrom(source: SpatialScene): HeroContent;
export function spatialHeroFrom(source: SpatialObject, shot: ObjectShot): HeroContent;
export function spatialHeroFrom(source: SpatialElement, shot?: ObjectShot): HeroContent {
	if (source.kind === 'object') {
		if (!shot) throw new Error('A positioned camera is required for an object hero');
		const { placement, ...view } = shot;
		return { ...view, elements: [{ ...placement, element: objectItem(source) }] };
	}
	const {
		id,
		camera,
		portraitCamera,
		compactCamera,
		environment,
		fallbackImage,
		portraitFallbackImage
	} = source;
	const ids = new Set<string>();
	return {
		sceneId: id,
		camera,
		portraitCamera,
		compactCamera,
		environment,
		fallbackImage,
		portraitFallbackImage,
		elements: source.placements.map(({ id: placementId, object, ...pose }) => {
			if (!placementId || ids.has(placementId))
				throw new Error('Invalid scene placement id: ' + placementId);
			ids.add(placementId);
			return { ...pose, placementId, element: objectItem(object) };
		})
	};
}
