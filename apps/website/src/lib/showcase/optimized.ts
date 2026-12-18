import { detailEnvironment, industrialHdr, showcaseHdr } from './environments';
import { zyklopSplitSections } from './zyklopSplitSections';
import { workstationFeatures } from './workstation';
import itemMedia from './item-media.json';
import assets from './geometry-assets.json';
import presentations from './presentation.json';
import { geometryFromLodPair, type SpatialElementLodPair } from '@spatial-elements/core';
import type { SpatialElementData } from '@spatial-elements/sveltekit';
import type { ShowcaseProduct } from './products';

/** Shared by the product pages, category cards and the offline poster renderer. */
export { showcaseHdr };

// Only the furniture loses the hall's two directional lights in the isolated
// previews. The standalone profile and robot use the same studio at every size.
const furniturePreview = { 'Anodised aluminium': 1.21, Grooves: 1.21 };

const featureIcons: Record<string, string> = {
	'electric-lift': 'M3 11h18M5 11v9m14-9v9M12 2v6m-3-3 3-3 3 3m-3 10v7m-3-3 3 3 3-3',
	'tool-panel': 'M3 4h18v16H3zM3 9h18M3 14h18M8 7v5m8 0v5',
	'monitor-arm': 'M4 3h16v11H4zM12 14v2l-5 3v2m-4 0h9M9 10h6',
	'zyklop-kugelarretierung': 'M5 10V8a7 7 0 0 1 14 0v2M4 10h16v11H4zM12 14v3',
	'zyklop-schnelldreher': 'M4 10a8 8 0 1 1 2 8M4 4v6h6M12 7v5l4 2',
	'zyklop-schraubendreher': 'M14 4l3-2 5 5-2 3-6 6-6-6zM11 13l-8 8m0-3v3h3',
	'zyklop-frei-schwenkbar': 'M3 19h18M5 17 18 4M6 4a14 14 0 0 1 14 12M16 13l4 3 2-4',
	'zyklop-umschaltbar': 'M3 8h18l-5-5m5 13H3l5 5',
	'zyklop-niedriger-rueckschwenkwinkel': 'M21 19H3L20 6M13 19a10 10 0 0 0-2-6'
};
const symbols = {
	cube: 'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10',
	layers: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
	ruler: 'M2 16L16 2l6 6L8 22zM6 12l3 3m0-6 2 2m1-5 3 3',
	tool: 'M14 4a6 6 0 0 0-3 7L3 19a2 2 0 0 0 3 3l8-8a6 6 0 0 0 7-8l-4 4-4-4 4-4z',
	case: 'M3 7h18v13H3zM8 7V4h8v3M3 12h18M10 12v2h4v-2',
	shape: 'M12 2l10 6v9l-10 5-10-5V8zM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
	driver: featureIcons['zyklop-schraubendreher'],
	dial: 'M21 13a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 13l4-4M10 2h4M5 6 3 4',
	shine: 'M10 4q0 9 8 9-8 0-8 9 0-9-8-9 8 0 8-9ZM19 2v6m-3-3h6',
	display: featureIcons['monitor-arm'],
	rails: featureIcons['tool-panel'],
	adjust: featureIcons['electric-lift'],
	bolt: 'M14 2 4 14h7l-1 8 10-13h-7z',
	bus: 'M8 3h8v6H8zM4 16h6v5H4zM14 16h6v5h-6zM12 9v4m-5 3v-3h10v3',
	cooling: 'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3',
	light: 'M9 18c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9zM10 22h4',
	users: 'M3 20v-2a6 5 0 0 1 12 0v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M17 4q6 3 0 6M18 14q4 1 4 6',
	warning: 'M12 3 1 21h22zM12 10v4m0 3v.1',
	lock: featureIcons['zyklop-kugelarretierung'],
	sound: 'M3 9h4l6-5v16l-6-5H3zM16 8q4 4 0 8M19 5q6 7 0 14',
	camera: 'M2 7h5l2-3h6l2 3h5v13H2zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
	mouse: 'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM12 6v4',
	keys: 'M2 5h20v14H2zM6 9h.1m4 0h.1m4 0h.1m4 0h.1M7 14h10',
	zoom: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6M7 10h6M10 7v6'
};
const productIcons: Record<string, (keyof typeof symbols)[]> = {
	'tool-check-plus': ['tool', 'driver', 'case'],
	joker: ['tool', 'shape', 'shine'],
	'kraftform-xxl': ['driver', 'shape', 'layers'],
	'ph-kreuzschlitz': ['driver', 'tool', 'shape'],
	'kraftform-kompakt': ['case', 'driver', 'tool'],
	'kraftform-kompakt-20': ['case', 'ruler', 'driver'],
	winkelschluessel: ['tool', 'case', 'ruler'],
	chronograph: ['dial', 'layers', 'shine'],
	nocturne: ['cube', 'rails', 'shine'],
	'logitech-brio-500': ['camera', 'light', 'display'],
	'logitech-ergo-k860': ['keys', 'layers', 'rails'],
	'logitech-m750': ['mouse', 'dial', 'bus'],
	'logitech-z407': ['sound', 'dial', 'bus'],
	'item-profile': ['ruler', 'rails', 'layers'],
	'item-connector': ['tool', 'layers', 'shape'],
	'item-end-cap': ['cube', 'shape', 'zoom'],
	'item-impact-protector': ['shape', 'ruler', 'warning'],
	'item-robot': ['layers', 'shape', 'zoom'],
	'item-shelving': ['ruler', 'layers', 'rails'],
	'item-assembly-table': ['ruler', 'layers', 'adjust'],
	'wurm-asv101': ['layers', 'dial', 'bus'],
	'wurm-hks-g4': ['bus', 'cooling', 'dial'],
	'wurm-atv230': ['dial', 'bolt', 'light'],
	'wurm-dsp-lcd': ['display', 'cooling', 'tool'],
	'wurm-dsp002': ['ruler', 'cooling', 'bus'],
	'wurm-fkl003': ['cooling', 'display', 'light'],
	'wurm-fkp003': ['cooling', 'display', 'warning'],
	'wurm-multigate3': ['bus', 'lock', 'users']
};

export function optimizedSpatialElement(product: ShowcaseProduct): SpatialElementData {
	const asset = assets.find((item) => item.spatialElementId === product.id);
	if (!asset) throw new Error('Missing showcase assets: ' + product.id);
	const presentation = presentations[product.id as keyof typeof presentations] as Pick<
		SpatialElementData,
		'model' | 'camera' | 'minimap' | 'gridView' | 'carouselView'
	>;
	const featureSections =
		product.id === 'zyklop-speed'
			? zyklopSplitSections
			: product.id === 'item-workstation'
				? workstationFeatures
				: undefined;
	const geometry = geometryFromLodPair(asset.pair as unknown as SpatialElementLodPair);
	// The catalog uses the batched model. On detail pages even the first
	// representation needs the independently visible assembly steps.
	if (asset.pair.sequenceLow) {
		geometry.preview = geometry.low;
		geometry.low = asset.pair.sequenceLow as typeof geometry.low;
	}
	return {
		...presentation,
		...(['item-workstation', 'item-assembly-table', 'item-shelving'].includes(product.id) && {
			model: { ...presentation.model, previewMaterialGain: furniturePreview }
		}),
		id: product.id,
		brandId: 'showcase',
		title: product.title,
		pageTitle: product.title + ' | Spatial Elements',
		eyebrow: product.productNumber ?? product.manufacturer.name + ' \u00b7 Demonstration',
		features: featureSections
			? featureSections.map(({ title, id }) => ({
					label: title,
					href: '#' + id,
					iconPath: featureIcons[id]
				}))
			: product.features.map((label, index) => ({
					label,
					iconPath: symbols[productIcons[product.id]?.[index] ?? 'cube']
				})),
		hdr: product.manufacturerId === 'item' ? industrialHdr : showcaseHdr,
		...detailEnvironment(product.id, product.segment.id),
		geometry,
		...(product.id === 'item-workstation' ? { modelSequence: { steps: 35 } } : {}),
		fallbackImage: `/assets/showcase/${product.id}/${product.id}-poster.webp`,
		fallbackImageSize: [1024, 1024],
		action: {
			label:
				product.manufacturerId === 'atelier'
					? 'Explore the collection'
					: product.segment.id === 'industrial'
						? `Visit ${product.manufacturer.name.toLowerCase()}`
						: `Visit ${product.manufacturer.name}`,
			href: product.manufacturer.href
		},
		breadcrumbs: [
			{ label: 'Showcase', href: '/showcase/' },
			{ label: product.segment.title, href: '/showcase/' + product.segment.id + '/' },
			{ label: product.title }
		],
		media: [
			{ id: 'three-dimensional-view', kind: 'minimap', label: 'Interactive 3D view' },
			...[
				...product.photos,
				...(itemMedia.find((entry) => entry.productId === product.id)?.images ?? [])
			].map((photo) => ({
				id: photo.id,
				kind: 'image' as const,
				label: photo.label,
				src: photo.src,
				thumbnail: photo.small.src,
				fit: photo.fit as 'contain' | 'cover',
				alt: photo.alt
			})),
			...(product.video
				? [
						{
							id: 'product-video',
							kind: 'youtube' as const,
							label: product.video.label,
							videoId: product.video.id,
							poster: product.video.poster?.small.src
						}
					]
				: [])
		]
	};
}
