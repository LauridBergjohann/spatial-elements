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
function feet(x: number, z: number, scale: number) {
	return [-1, 1].flatMap((i) =>
		[-1, 1].map((j) => [(i * x) / scale, (j * z) / scale, 0.17 / scale] as const)
	);
}
function wood(name: string) {
	return {
		texture: base + name + '-diff.webp',
		normalMap: base + name + '-nor_gl.webp',
		roughnessMap: base + name + '-rough.webp',
		normalScale: 0.32,
		roughness: 0.8
	};
}
const windowLight = [
	{ position: [-1.25, 1.9, 0.6], intensity: 1.65, castShadow: true },
	{ position: [1, 0.6, -0.5], intensity: 0.52, color: '#e1efff' }
] as const;
export const segmentHeroes: Partial<Record<Segment, Hero>> = {
	industrial: {
		...posters('industrial'),
		height: selection,
		environment: {
			hdr: base + 'hall.hdr',
			background: base + 'hall.webp',
			rotation: -2.36,
			intensity: 0.79,
			groundProjection: { captureHeight: 1.5, radius: 25, resolution: 1024 },
			backgroundBlur: 0,
			lights: [{ position: [-3, 7, 0.2], intensity: 1.55, castShadow: true }]
		},
		camera: {
			position: [0, 1.5, 0],
			target: [0, 0.82, -4],
			fov: 39,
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
			{
				element: product('item-shelving'),
				scale: 1.8,
				restOnSurface: true,
				contacts: feet(0.58, 0.23, 1.8),
				position: [-2.1, 0, -4.65],
				rotation: [0, 0.39, 0],
				portrait: { position: [-0.91, 0, -5.32] }
			},
			{
				element: product('item-assembly-table'),
				scale: 1.6,
				restOnSurface: true,
				contacts: feet(0.73, 0.33, 1.6),
				position: [1.62, 0, -3.98],
				rotation: [0, -0.39, 0],
				portrait: { position: [0.72, 0, -4.33] }
			},
			{
				element: product('item-impact-protector'),
				scale: 0.405,
				restOnSurface: true,
				position: [-2.74, 0, -3.82],
				rotation: [0, 0.8, 0],
				portrait: { position: [-1.18, 0, -3.74] }
			}
		]
	},
	workbench: {
		...posters('workbench'),
		height: selection,
		environment: {
			hdr: base + 'small_workshop.hdr',
			background: 'hdr',
			rotation: -1.19,
			intensity: 0.72,
			backgroundBlur: 0.58,
			objects: [
				{
					resource: { url: base + 'cabinet.glb', format: 'glb', revision: 'cabinet-1' },
					position: [0, -0.045, -0.115]
				}
			],
			lights: windowLight,
			surface: {
				size: [1.72, 0.65],
				position: [0, 0, -0.115],
				thickness: 0.045,
				bevel: 0.003,
				edgeLayers: 17,
				...wood('plywood'),
				textureRepeat: [3.44, 1.3]
			}
		},
		camera: { position: [0, 0.63, 0.69], target: [0, 0.053, -0.085], fov: 40, minAspect: 1.75 },
		portraitCamera: {
			position: [0, 1.09, 0.54],
			target: [0, 0.035, -0.105],
			fov: 48,
			minAspect: 0.69
		},
		elements: [
			{
				element: product('tool-check-plus'),
				restOnSurface: true,
				position: [-0.18, 0, -0.09],
				rotation: [0, 0.11, 0],
				portrait: { position: [0, 0, -0.13] }
			},
			{
				element: product('zyklop-speed'),
				restOnSurface: true,
				position: [0.27, 0, 0.065],
				rotation: [Math.PI / 2, 0, -0.36],
				portrait: { position: [-0.13, 0, 0.141] }
			},
			{
				element: product('kraftform-kompakt-20'),
				restOnSurface: true,
				position: [0.305, 0, -0.072],
				rotation: [0, 0.27, 0],
				portrait: { position: [0.116, 0, 0.141] }
			}
		]
	},
	consumer: {
		...posters('consumer'),
		environment: {
			hdr: base + 'poly_haven_studio.hdr',
			background: base + 'window.webp',
			rotation: -2.43,
			intensity: 0.82,
			surface: {
				size: [1.6, 0.8],
				position: [0, 0, 0],
				thickness: 0.028,
				bevel: 0.004,
				color: '#d7bb9c',
				...wood('oak_veneer_03'),
				textureRepeat: [1.6, 0.8]
			},
			objects: [
				{
					resource: { url: base + 'stand.glb', format: 'glb', revision: 'graphite-1' },
					position: [0.246, 0, -0.14],
					rotation: [0, -0.2, 0]
				}
			],
			lights: windowLight
		},
		camera: { position: [0.098, 0.52, 0.96], target: [0, 0.15, 0], fov: 41, minAspect: 1.4 },
		portraitCamera: {
			position: [0, 0.81, 1.36],
			target: [0, 0.19, -0.035],
			fov: 53,
			minAspect: 0.47
		},
		elements: [
			{
				element: product('logitech-z407'),
				restOnSurface: true,
				position: [-0.295, 0, -0.15],
				scale: 0.45,
				rotation: [0, 0.2, 0],
				portrait: { position: [-0.086, 0, -0.19] }
			},
			{
				element: product('logitech-ergo-k860'),
				restOnSurface: true,
				position: [0.038, 0, 0.185],
				rotation: [0, -0.086, 0],
				scale: 0.4572,
				portrait: { position: [-0.045, 0, 0.172] }
			},
			{
				element: product('logitech-m750'),
				restOnSurface: true,
				position: [0.352, 0, 0.175],
				rotation: [0, -0.18, 0],
				scale: 0.108,
				portrait: { position: [0.229, 0, 0.19] }
			},
			{
				element: product('logitech-brio-500'),
				// The separate weighted stand is the part touching the oak.
				contacts: [],
				position: [0.246, 0.164, -0.14],
				scale: 0.11,
				rotation: [0, -0.2, 0]
			}
		]
	},
	exclusive: {
		...posters('exclusive'),
		environment: {
			hdr: base + 'ferndale_studio_11.hdr',
			rotation: -0.53,
			intensity: 1.82,
			background: base + 'forest.svg',
			surface: {
				size: [0.23, 0.164],
				color: '#805436',
				position: [0, 0, 0],
				thickness: 0.013,
				bevel: 0.003,
				...wood('black_walnut_veneer_01'),
				textureRepeat: [0.36, 0.24],
				inset: { margin: 0.013, color: '#152520' }
			},
			lights: [{ position: [-0.85, 1.6, 0.5], intensity: 1.05, castShadow: true }]
		},
		camera: { position: [0.069, 0.177, 0.268], target: [0, 0.083, 0], fov: 39, minAspect: 0.94 },
		portraitCamera: {
			position: [0.082, 0.225, 0.326],
			target: [0, 0.075, 0],
			fov: 43,
			minAspect: 0.445
		},
		elements: [
			{
				element: product('chronograph'),
				restOnSurface: true,
				position: [0, 0.0017, 0],
				scale: 0.145,
				rotation: [0.7, 0, 0]
			}
		]
	}
};
