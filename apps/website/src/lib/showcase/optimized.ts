import { detailEnvironment, showcaseHdr } from './environments';
import { zyklopSplitSections } from './zyklopSplitSections';
import { workstationFeatures } from './workstation';
import assets from './geometry-assets.json';
import presentations from './presentation.json';
import { geometryFromLodPair, type SpatialElementLodPair } from '@spatial-elements/core';
import type { SpatialElementData } from '@spatial-elements/sveltekit';
import type { ShowcaseProduct } from './products';

/** Shared by the product pages, category cards and the offline poster renderer. */
export { showcaseHdr };

// Isolated previews receive the studio HDR without the hall's two window lights.
const previewGain: Record<string, Readonly<Record<string, number>>> = {
	'item-workstation': { 'Anodised aluminium': 1.42, Grooves: 1.42 },
	'item-assembly-table': { 'Anodised aluminium': 1.42 },
	'item-shelving': { 'Anodised aluminium': 1.42 },
	'item-robot': { Aluminium: 1.42, Aufkleber: 1.42 },
	'item-profile': { 'Profil.002': 1.42, 'Profil_Kante.002': 1.42 }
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
		...(previewGain[product.id] && {
			model: { ...presentation.model, previewMaterialGain: previewGain[product.id] }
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
					marker: '•'
				}))
			: product.features.map((label) => ({ label, marker: '•' })),
		hdr: showcaseHdr,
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
			...product.photos.map((photo) => ({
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
