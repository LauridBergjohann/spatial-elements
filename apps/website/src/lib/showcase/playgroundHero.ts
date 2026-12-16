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
	camera: { position: [0, 0.24, 0.64], target: [0, 0.085, 0], fov: 36, previewParallax: 0.56 },
	portraitCamera: { position: [0, 0.52, 1.05], target: [0, 0.14, 0], fov: 36, minAspect: 0.465 },
	compactCamera: { position: [0, 0.23, 0.66], target: [0, 0.09, 0], fov: 36 },

	placements: brickElements.map((element, index) => ({
		id: element.id,
		object: {
			...element,
			kind: 'object',
			href: brickItems[index].href,
			// Assembly steps are only combined in this scene's small card mesh.
			geometry: {
				...element.geometry,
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
