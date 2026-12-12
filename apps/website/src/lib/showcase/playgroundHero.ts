import type { SpatialHeroScene } from '@spatial-elements/sveltekit';
import { brickHdr, brickItems } from './bricks';

export const playgroundHero: SpatialHeroScene = {
	environment: {
		hdr: brickHdr,
		background: '/assets/playground/hero/room.hdr',
		rotation: Math.PI,
		intensity: 0.5,
		exposure: 1,
		backgroundBlur: 0.08,
		surface: {
			size: [1.2, 2.8],
			rotation: Math.PI / 2 + 0.08,
			color: '#e6dfdb',
			texture: '/assets/playground/hero/wood.webp',
			textureRepeat: [0.94, 2.193],
			normalMap: '/assets/playground/hero/wood-normal.webp',
			normalScale: 0.55,
			roughnessMap: '/assets/playground/hero/wood-roughness.webp',
			roughness: 0.61,
			panoramaIntensity: 0.32
		},
		lights: [
			{ position: [-1, 1.15, 0.65], intensity: 3.8, color: '#e5efff', castShadow: true },
			{ position: [1, 0.7, -0.5], intensity: 0.85, color: '#e3eeff' }
		]
	},
	camera: { position: [0, 0.24, 0.64], target: [0, 0.085, 0], fov: 36 },
	portraitCamera: { position: [0, 0.52, 1.05], target: [0, 0.14, 0], fov: 36 },
	compactCamera: { position: [0, 0.23, 0.66], target: [0, 0.09, 0], fov: 36 },
	elements: brickItems.map((element, index) => ({
		element,
		position: [
			[-0.21, 0, 0.015],
			[0.21, 0, 0.005],
			[0, 0, -0.025]
		][index] as [number, number, number],
		rotation: [0, [-0.65, -0.45, -0.65][index], 0],
		portrait: {
			position: [
				[-0.065, 0, 0.23],
				[0.08, 0, 0.02],
				[-0.04, 0, -0.18]
			][index] as [number, number, number]
		}
	}))
};
