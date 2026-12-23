import {
	spatialHeroFrom,
	type SpatialObject,
	type SpatialScene
} from '@spatial-elements/sveltekit';
import { playgroundScene } from './playgroundHero';
import { showcaseElements } from './collection';
import { showcaseSegments } from './segments';

type Segment = (typeof showcaseSegments)[number]['id'];
const base = '/assets/showcase/hero/';
function product(id: string, fullDetail = false) {
	const element = showcaseElements.find((item) => item.id === id);
	if (!element) throw new Error('Missing hero product ' + id);
	// Thin shelves visibly change shading between levels. The complete industrial
	// models cost only a few extra kilobytes and keep these details during flight.
	const geometry = element.geometry;
	let object = element;
	if (geometry && fullDetail)
		object = { ...element, geometry: { ...geometry, low: geometry.high } };
	// Share the first assembly LOD with the incoming detail page. The overview
	// still uses the five-draw preview and never preloads the full CAD model.
	if (geometry && id === 'item-workstation') {
		object = { ...element, geometry: { ...geometry, heroLod: 'low' } };
	}
	return { id, object };
}
const selection = { viewportFraction: 2 / 3, maxPx: 720 };
function metadata(name: Segment) {
	const { title, eyebrow, description } = showcaseSegments.find((segment) => segment.id === name)!;
	return {
		kind: 'scene' as const,
		id: name,
		title,
		eyebrow,
		description,
		href: '/showcase/' + name + '/',
		fallbackImage: '/assets/showcase/previews/' + name + '.webp',
		darkFallbackImage: '/assets/showcase/previews/' + name + '-dark.webp',
		portraitFallbackImage: base + name + '-portrait.webp'
	};
}
import { environments, placements } from './environments';
const pickup = playgroundScene.placements.find(({ id }) => id === 'brick-police-maxi')!;
const photoModel = base + 'photo-frame.glb';
const photoFrame: SpatialObject = {
	kind: 'object',
	id: 'photo-frame',
	title: 'Helicopter flight',
	geometry: { low: photoModel, high: photoModel },
	hdr: environments.consumer.hdr!
};
export const segmentScenes: Record<Segment, SpatialScene> = {
	industrial: {
		...metadata('industrial'),
		environment: environments.industrial,
		camera: {
			position: [0, 1.5, 0],
			target: [0, 1.53, -4],
			fov: 44,
			minAspect: 2.32,
			parallax: 0.35,
			previewParallax: 0.95
		},
		portraitCamera: {
			position: [0, 1.5, 0],
			target: [0, 1.48, -4],
			fov: 58,
			minAspect: 0.64,
			parallax: 0.3
		},
		placements: [
			{ ...product('item-shelving', true), ...placements['item-shelving'] },
			{ ...product('item-workstation'), ...placements['item-workstation'] },
			{ ...product('item-impact-protector', true), ...placements['item-impact-protector'] },
			{ ...product('item-assembly-table', true), ...placements['item-assembly-table'] }
		]
	},
	workbench: {
		...metadata('workbench'),
		environment: environments.workbench,
		camera: {
			position: [0.01, 0.403, 0.67],
			target: [0, 0.117, -0.1],
			fov: 39.5,
			minAspect: 1.73,
			previewDistance: 0.79,
			previewParallax: 0.7,
			previewShift: 0.08
		},
		portraitCamera: {
			position: [0, 0.68, 0.65],
			target: [0, 0.099, -0.094],
			fov: 45,
			minAspect: 0.72
		},
		placements: [
			{ ...product('kraftform-kompakt'), ...placements['kraftform-kompakt'] },
			{ ...product('zyklop-speed'), ...placements['zyklop-speed'] },
			{ ...product('kraftform-kompakt-20'), ...placements['kraftform-kompakt-20'] },
			{ ...product('joker'), ...placements.joker }
		]
	},
	consumer: {
		...metadata('consumer'),
		environment: environments.consumer,
		camera: {
			position: [0.105, 0.539, 1.492],
			target: [0, 0.361, 0],
			fov: 42,
			minAspect: 1.72,
			previewDistance: 0.8,
			previewParallax: 0.76,
			previewShift: 0.105
		},
		portraitCamera: {
			position: [-0.068, 0.84, 1.48],
			target: [-0.068, 0.325, -0.035],
			fov: 49,
			minAspect: 0.86
		},
		placements: [
			{ ...product('logitech-z407'), ...placements['logitech-z407'] },
			{ ...product('logitech-ergo-k860'), ...placements['logitech-ergo-k860'] },
			{ ...product('logitech-m750'), ...placements['logitech-m750'] },
			{ ...product('logitech-brio-500'), ...placements['logitech-brio-500'] },
			{
				id: 'personal-photo',
				object: photoFrame,
				href: 'https://www.bergjohann.com/',
				label: 'Visit bergjohann.com',
				position: [0.582, 0, -0.062],
				rotation: [0, -0.38, 0],
				restOnSurface: true,
				portrait: { position: [0.365, 0, 0.008], rotation: [0, -0.49, 0] }
			},
			{
				id: pickup.id,
				object: pickup.object,
				href: playgroundScene.href,
				label: 'Big Police Pickup Truck · Explore the Playground',
				position: [0.55, 0, 0.22],
				rotation: [0, -0.83, 0],
				portrait: { position: [-0.367, 0, 0.237], rotation: [0, 0.7, 0] }
			}
		]
	},
	exclusive: {
		...metadata('exclusive'),
		environment: environments.exclusive,
		camera: { position: [0.076, 0.217, 0.458], target: [0, 0.145, 0], fov: 43, minAspect: 1.24 },
		portraitCamera: {
			position: [0.076, 0.247, 0.57],
			target: [0, 0.136, 0],
			fov: 48,
			minAspect: 0.5
		},
		placements: [
			{ ...product('chronograph'), ...placements.chronograph },
			{ ...product('nocturne', true), ...placements.nocturne }
		]
	}
};

export function segmentHero(segment: Segment) {
	return {
		...spatialHeroFrom(segmentScenes[segment]),
		preloadScenes: segment === 'consumer' ? [playgroundScene] : undefined,
		fallbackImage: base + segment + '.webp',
		...(segment === 'industrial' && {
			darkFallbackImage: base + 'industrial-dark.webp',
			darkPortraitFallbackImage: base + 'industrial-portrait-dark.webp'
		}),
		height: segment === 'exclusive' ? { viewportFraction: 1 } : selection
	};
}
