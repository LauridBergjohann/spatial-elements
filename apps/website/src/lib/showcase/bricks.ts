import { brickView } from './brickView';
import { getSpatialListItems, type SpatialElementData } from '@spatial-elements/sveltekit';
import assets from './brick-assets.json';
import photos from './brick-photo-assets.json';
import { brickStories } from './brickStories';
import { brickHdr, detailEnvironment } from './environments';
export { brickHdr };

export const brickModels = assets.map((model) => ({
	...model,
	href: `/showcase/playground/${model.id}/`,
	...brickStories[model.slug]
}));

export const brickElements: SpatialElementData[] = brickModels.map((model) => ({
	id: model.id,
	brandId: 'showcase',
	title: model.title,
	pageTitle: `${model.title} · Playground | Spatial Elements`,
	eyebrow: model.series ?? 'Brick builds · Original design',
	description: model.description,
	features: [
		{ label: `${model.steps} building steps`, href: '#assembly-instructions', marker: '↗' },
		{ label: `${model.bricks.toLocaleString('en-US')} bricks`, href: '#parts-list', marker: '↗' },
		{
			label: 'Designed by ' + model.designer,
			iconPath: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0'
		},
		{
			label: `Recommended age ${model.age}+`,
			iconPath: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M8 14q4 5 8 0 M9 9h.01 M15 9h.01'
		}
	],
	geometry: model.geometry as unknown as SpatialElementData['geometry'],
	modelSequence: { steps: model.steps },
	hdr: brickHdr,
	...detailEnvironment(model.id, 'playground'),
	camera: brickView(model.id),
	carouselView: brickView(model.id, 35, 0),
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
			fit: photo.fit === 'cover' ? ('cover' as const) : ('contain' as const)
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
