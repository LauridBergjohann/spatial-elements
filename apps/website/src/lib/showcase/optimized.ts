import { detailEnvironment, showcaseHdr } from './environments';
import { zyklopSplitSections } from './zyklopSplitSections';
import assets from './geometry-assets.json';
import presentations from './presentation.json';
import { geometryFromLodPair, type SpatialElementLodPair } from '@spatial-elements/core';
import type { SpatialElementData } from '@spatial-elements/sveltekit';
import type { ShowcaseProduct } from './products';

/** Shared by the product pages, category cards and the offline poster renderer. */
export { showcaseHdr };

export function optimizedSpatialElement(product: ShowcaseProduct): SpatialElementData {
	const asset = assets.find((item) => item.spatialElementId === product.id);
	if (!asset) throw new Error('Missing showcase assets: ' + product.id);
	const presentation = presentations[product.id as keyof typeof presentations] as Pick<
		SpatialElementData,
		'model' | 'camera' | 'minimap' | 'gridView' | 'carouselView'
	>;
	return {
		...presentation,
		id: product.id,
		brandId: 'showcase',
		title: product.title,
		pageTitle: product.title + ' | Spatial Elements',
		eyebrow: product.productNumber ?? product.manufacturer.name + ' \u00b7 Demonstration',
		features:
			product.id === 'zyklop-speed'
				? zyklopSplitSections.map(({ title, id }) => ({
						label: title,
						href: '#' + id,
						marker: '•'
					}))
				: product.features.map((label) => ({ label, marker: '•' })),
		hdr: showcaseHdr,
		...detailEnvironment(product.id, product.segment.id),
		geometry: geometryFromLodPair(asset.pair as unknown as SpatialElementLodPair),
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
