import type { SpatialHeroScene } from '@spatial-elements/sveltekit';
import { brickItems } from './bricks';
import { playgroundEnvironment, placements } from './environments';
export const playgroundHero: SpatialHeroScene = {
	environment: playgroundEnvironment,
	camera: { position: [0, 0.24, 0.64], target: [0, 0.085, 0], fov: 36 },
	portraitCamera: { position: [0, 0.52, 1.05], target: [0, 0.14, 0], fov: 36 },
	compactCamera: { position: [0, 0.23, 0.66], target: [0, 0.09, 0], fov: 36 },

	elements: brickItems.map((element) => ({ element, ...placements[element.id] }))
};
