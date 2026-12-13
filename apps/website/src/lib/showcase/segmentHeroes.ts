import type { SpatialHeroSectionOptions } from '@spatial-elements/sveltekit';
import { showcaseItems } from './collection';
import type { showcaseSegments } from './segments';

type Segment = (typeof showcaseSegments)[number]['id'];
type Hero = Omit<SpatialHeroSectionOptions, 'section'>;
const base = '/assets/showcase/hero/';
function product(id: string) {
	const element = showcaseItems.find((item) => item.id === id);
	if (!element) throw new Error('Missing hero product ' + id);
	return element;
}
const selection = { viewportFraction: 2 / 3, maxPx: 720 };
function posters(name: Segment) {
	return {
		fallbackImage: base + name + '.webp',
		portraitFallbackImage: base + name + '-portrait.webp'
	};
}
import { environments, placements } from './environments';
export const segmentHeroes: Partial<Record<Segment, Hero>> = {
	industrial: {
		...posters('industrial'),
		height: selection,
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
		elements: [
			{ element: product('item-shelving'), ...placements['item-shelving'] },
			{ element: product('item-assembly-table'), ...placements['item-assembly-table'] },
			{ element: product('item-impact-protector'), ...placements['item-impact-protector'] }
		]
	},
	workbench: {
		...posters('workbench'),
		height: selection,
		environment: environments.workbench,
		camera: { position: [0, 0.61, 0.465], target: [0, 0.065, -0.122], fov: 38, minAspect: 1.73 },
		portraitCamera: {
			position: [0, 1.12, 0.26],
			target: [0, 0.03, -0.14],
			fov: 48,
			minAspect: 0.69
		},
		elements: [
			{ element: product('kraftform-kompakt'), ...placements['kraftform-kompakt'] },
			{ element: product('zyklop-speed'), ...placements['zyklop-speed'] },
			{ element: product('kraftform-kompakt-20'), ...placements['kraftform-kompakt-20'] },
			{ element: product('joker'), ...placements.joker }
		]
	},
	consumer: {
		...posters('consumer'),
		environment: environments.consumer,
		camera: { position: [0.098, 0.52, 0.96], target: [0, 0.15, 0], fov: 41, minAspect: 1.4 },
		portraitCamera: {
			position: [0, 0.81, 1.36],
			target: [0, 0.19, -0.035],
			fov: 53,
			minAspect: 0.47
		},
		elements: [
			{ element: product('logitech-z407'), ...placements['logitech-z407'] },
			{ element: product('logitech-ergo-k860'), ...placements['logitech-ergo-k860'] },
			{ element: product('logitech-m750'), ...placements['logitech-m750'] },
			{ element: product('logitech-brio-500'), ...placements['logitech-brio-500'] }
		]
	},
	exclusive: {
		...posters('exclusive'),
		environment: environments.exclusive,
		camera: { position: [0.069, 0.177, 0.268], target: [0, 0.083, 0], fov: 39, minAspect: 0.94 },
		portraitCamera: {
			position: [0.082, 0.225, 0.326],
			target: [0, 0.075, 0],
			fov: 43,
			minAspect: 0.445
		},
		elements: [{ element: product('chronograph'), ...placements['chronograph'] }]
	}
};
