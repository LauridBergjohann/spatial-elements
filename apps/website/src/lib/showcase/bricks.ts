import { getSpatialListItems, type SpatialElementData } from '@spatial-elements/sveltekit';
import assets from './brick-assets.json';
import photos from './brick-photo-assets.json';
import { brickHdr, detailEnvironment } from './environments';
export { brickHdr };

export const brickModels = assets.map((model, index) => ({
	...model,
	href: `/showcase/playground/${model.id}/`,
	description: [
		'A compact patrol car packed with personality. Start with the chassis and build your way up.',
		'A little more room for adventure. Explore the bodywork, cabin and finishing touches.',
		'The biggest build in the collection. Discover how small pieces become a detailed patrol car.'
	][index]
}));

export const brickElements: SpatialElementData[] = brickModels.map((model) => ({
	id: model.id,
	brandId: 'showcase',
	title: model.title,
	pageTitle: `${model.title} · Playground | Spatial Elements`,
	eyebrow: 'BRICK BUILDS · ORIGINAL DESIGN',
	description: model.description,
	features: [
		{ label: `${model.bricks} bricks`, marker: '▦' },
		{ label: `${model.steps} building steps`, marker: '↗' },
		{ label: 'Designed by Laurid Bergjohann', marker: '✳' }
	],
	geometry: model.geometry as unknown as SpatialElementData['geometry'],
	modelSequence: { steps: model.steps },
	hdr: brickHdr,
	...detailEnvironment(model.id, 'playground'),
	camera: { azimuth: 35, elevation: 25 },
	carouselView: { azimuth: 35, elevation: 0 },
	fallbackImage: `/assets/playground/${model.id}-poster.webp`,
	fallbackImageSize: [1024, 1024],
	media: [
		{ id: 'three-dimensional-view', kind: 'minimap', label: 'Interactive 3D view' },
		...(photos.find((entry) => entry.id === model.id)?.images ?? []).map((photo) => ({
			id: photo.id,
			kind: 'image' as const,
			label: photo.label,
			src: photo.src,
			thumbnail: photo.thumbnail.src,
			alt: photo.alt,
			fit: photo.id.endsWith('-diorama') ? ('cover' as const) : ('contain' as const)
		}))
	],
	breadcrumbs: [
		{ label: 'Showcase', href: '/showcase/' },
		{ label: 'Playground', href: '/showcase/playground/' },
		{ label: model.title }
	]
}));

export const brickItems = getSpatialListItems(brickElements, '/showcase/playground').map(
	(item) => ({ ...item, href: item.href + '/' })
);
