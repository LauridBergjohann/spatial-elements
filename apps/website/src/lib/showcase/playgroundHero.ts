import { spatialHeroFrom, type SpatialScene } from '@spatial-elements/sveltekit';
import { brickItems, brickElements } from './bricks';
import previews from './brick-previews.json';
import { playgroundEnvironment, placements } from './environments';
export const playgroundScene: SpatialScene = {
	kind: 'scene',
	id: 'playground',
	title: 'Playground',
	eyebrow: 'BRICK BUILDS · PLAY · DISCOVERY',
	description: 'Take original brick models apart and put them together, one step at a time.',
	href: '/showcase/playground/',
	fallbackImage: '/assets/showcase/previews/playground.webp',
	darkFallbackImage: '/assets/showcase/previews/playground-dark.webp',
	portraitFallbackImage: '/assets/playground/hero/portrait.webp',
	environment: playgroundEnvironment,
	camera: {
		position: [0, 0.565, 1.08],
		target: [0, 0.164, 0],
		fov: 36,
		minAspect: 1.66,
		previewParallax: 0.56
	},
	portraitCamera: { position: [0, 1.12, 1.1], target: [0, 0.225, 0.02], fov: 42, minAspect: 0.54 },
	compactCamera: { position: [0, 0.52, 1.09], target: [0, 0.14, 0], fov: 36 },

	placements: brickElements.map((element, index) => ({
		id: element.id,
		object: {
			...element,
			kind: 'object',
			href: brickItems[index].href,
			// Use the batched preview in flight. The full hero uses the detail geometry.
			geometry: {
				...element.geometry,
				heroLod: 'high',
				preview: {
					...previews[element.id as keyof typeof previews],
					format: 'glb',
					requirements: { decoders: ['draco'], extensions: ['KHR_draco_mesh_compression'] }
				}
			}
		},
		...placements[element.id]
	}))
};
export const playgroundHero = {
	...spatialHeroFrom(playgroundScene),
	fallbackImage: '/assets/playground/hero/desktop.webp'
};
