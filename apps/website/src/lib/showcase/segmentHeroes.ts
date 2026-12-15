import { spatialHeroFrom, type SpatialScene } from '@spatial-elements/sveltekit';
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
	const object =
		fullDetail && geometry
			? { ...element, geometry: { ...geometry, low: geometry.high } }
			: element;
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
		portraitFallbackImage: base + name + '-portrait.webp'
	};
}
import { environments, placements } from './environments';
export const segmentScenes: Record<Segment, SpatialScene> = {
	industrial: {
		...metadata('industrial'),
		environment: environments.industrial,
		camera: {
			position: [0, 1.5, 0],
			target: [0, 1.16, -4],
			fov: 41,
			minAspect: 2.32,
			parallax: 0.35
		},
		portraitCamera: {
			position: [0, 1.5, 0],
			target: [0, 1.18, -4],
			fov: 59,
			minAspect: 0.68,
			parallax: 0.3
		},
		placements: [
			{ ...product('item-shelving', true), ...placements['item-shelving'] },
			{ ...product('item-assembly-table', true), ...placements['item-assembly-table'] },
			{ ...product('item-impact-protector', true), ...placements['item-impact-protector'] }
		]
	},
	workbench: {
		...metadata('workbench'),
		environment: environments.workbench,
		camera: { position: [0, 0.61, 0.465], target: [0, 0.065, -0.122], fov: 38, minAspect: 1.73 },
		portraitCamera: {
			position: [0, 1.12, 0.26],
			target: [0, 0.03, -0.14],
			fov: 48,
			minAspect: 0.69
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
		camera: { position: [0.098, 0.52, 0.96], target: [0, 0.15, 0], fov: 41, minAspect: 1.4 },
		portraitCamera: {
			position: [0, 0.81, 1.36],
			target: [0, 0.19, -0.035],
			fov: 53,
			minAspect: 0.47
		},
		placements: [
			{ ...product('logitech-z407'), ...placements['logitech-z407'] },
			{ ...product('logitech-ergo-k860'), ...placements['logitech-ergo-k860'] },
			{ ...product('logitech-m750'), ...placements['logitech-m750'] },
			{ ...product('logitech-brio-500'), ...placements['logitech-brio-500'] }
		]
	},
	exclusive: {
		...metadata('exclusive'),
		environment: environments.exclusive,
		camera: { position: [0.069, 0.177, 0.268], target: [0, 0.083, 0], fov: 39, minAspect: 0.94 },
		portraitCamera: {
			position: [0.082, 0.225, 0.326],
			target: [0, 0.075, 0],
			fov: 43,
			minAspect: 0.445
		},
		placements: [{ ...product('chronograph'), ...placements['chronograph'] }]
	}
};

export function segmentHero(segment: Segment) {
	return {
		...spatialHeroFrom(segmentScenes[segment]),
		fallbackImage: base + segment + '.webp',
		height: segment === 'industrial' || segment === 'workbench' ? selection : undefined
	};
}
