import type {
	SpatialPlacement,
	SpatialEnvironment,
	SpatialDetailEnvironment
} from '@spatial-elements/sveltekit';
export const showcaseHdr = '/assets/environments/studio.hdr';
export const brickHdr = '/assets/playground/brick-studio.hdr';
export const playgroundEnvironment: SpatialEnvironment = {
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
};
const brickPlacements: Record<string, SpatialPlacement> = Object.fromEntries(
	['brick-police-micro', 'brick-police-medi', 'brick-police-maxi'].map((id, index) => [
		id,
		{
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
		}
	])
);
const base = '/assets/showcase/hero/';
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
// The hall's local centre is eight metres behind the capture origin.
const hallYaw = -0.5;
const windowLight = [
	{ position: [-1.25, 1.9, 0.6], intensity: 1.65, castShadow: true },
	{ position: [1, 0.6, -0.5], intensity: 0.52, color: '#e1efff' }
] as const;

export const environments: Record<string, SpatialEnvironment> = {
	industrial: {
		hdr: base + 'hall.hdr',
		// The HDR supplies ambient light and reflections. The camera moves through a real
		// hall with an independently shaded concrete floor at y = 0.
		rotation: -0.625,
		intensity: 0.53,
		exposure: 0.88,
		surface: {
			kind: 'floor',
			size: [30, 48],
			position: [0, 0, -8],
			texture: base + 'assembly-floor.webp',
			rotation: hallYaw,
			color: '#c4c0bb',
			roughness: 0.67
		},
		objects: [
			{
				resource: { url: base + 'assembly-hall.glb', format: 'glb', revision: 'hall-1' },
				position: [8 * Math.sin(hallYaw), 0, 8 * Math.cos(hallYaw) - 8],
				rotation: [0, hallYaw, 0],
				castShadow: false,
				receiveShadow: false
			}
		],
		lights: [
			{ position: [-5, 7, 2.8], color: '#fff7ed', intensity: 1.65, castShadow: true },
			{ position: [4, 3.5, -5], color: '#d3eaff', intensity: 0.53 }
		]
	},
	workbench: {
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
	consumer: {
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
				spatialElementId: 'logitech-brio-500',
				resource: { url: base + 'stand.glb', format: 'glb', revision: 'graphite-1' },
				position: [0.246, 0, -0.14],
				rotation: [0, -0.2, 0]
			}
		],
		lights: windowLight
	},
	exclusive: {
		hdr: showcaseHdr,
		// The original detail stage used only image-based lighting.
		intensity: 0.5,
		exposure: 1.15,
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
		}
	}
};
export const placements: Record<string, SpatialPlacement> = {
	...brickPlacements,
	// Tools outside the collection hero get the centre of the same worktop.
	// The rear rack sits 47 mm higher in this asset. Bring the two
	// longest tips in the front and back rows down to the same plane.
	'kraftform-xxl': { restOnSurface: true, position: [0, 0, -0.11], rotation: [-0.397, -0.2, 0] },
	'ph-kreuzschlitz': { restOnSurface: true, position: [0, 0, -0.06], rotation: [0, 0.16, 0] },
	winkelschluessel: {
		restOnSurface: true,
		position: [0, 0, -0.08],
		rotation: [-Math.PI / 2, 0, Math.PI / 2]
	},
	'item-shelving': {
		scale: 1.8,
		restOnSurface: true,
		contacts: feet(0.58, 0.23, 1.8),
		position: [-2.1, 0, -4.65],
		rotation: [0, 0.39, 0],
		portrait: { position: [-0.91, 0, -5.32] }
	},
	'item-assembly-table': {
		scale: 1.6,
		restOnSurface: true,
		contacts: feet(0.73, 0.33, 1.6),
		position: [1.62, 0, -4.38],
		rotation: [0, -0.39, 0],
		portrait: { position: [0.72, 0, -4.33] }
	},
	'item-impact-protector': {
		scale: 0.405,
		restOnSurface: true,
		position: [-2.74, 0, -3.82],
		rotation: [0, 0.8, 0],
		portrait: { position: [-1.18, 0, -3.74] }
	},
	'tool-check-plus': {
		restOnSurface: true,
		position: [0, 0, -0.09],
		rotation: [0, 0.11, 0]
	},
	// One scene unit is one metre. Match the 8000 A in the open W 1
	// to the same 152 mm ratchet beside it. Both GLBs have their own scale.
	'kraftform-kompakt': {
		restOnSurface: true,
		scale: 152 / 126.619,
		position: [-0.145, 0, -0.102],
		rotation: [0, 0.13, 0],
		portrait: { position: [0, 0, -0.213], rotation: [0, 0.046, 0] }
	},
	'zyklop-speed': {
		restOnSurface: true,
		scale: 152 / 147.319,
		position: [0.28, 0, 0.004],
		rotation: [Math.PI / 2, 0, -0.32],
		portrait: { position: [-0.119, 0, 0.105] }
	},
	'kraftform-kompakt-20': {
		restOnSurface: true,
		position: [0.25, 0, -0.117],
		rotation: [0, 0.32, 0],
		portrait: { position: [0.093, 0, 0.089] }
	},
	joker: {
		restOnSurface: true,
		// 05073273001, 13 mm ring spanner.
		scale: 177 / 184.375,
		position: [0.216, 0, -0.243],
		rotation: [0, 0.32, 0],
		portrait: { position: [-0.094, 0, 0.031] }
	},
	'logitech-z407': {
		restOnSurface: true,
		position: [-0.295, 0, -0.15],
		scale: 0.45,
		rotation: [0, 0.2, 0],
		portrait: { position: [-0.086, 0, -0.19] }
	},
	'logitech-ergo-k860': {
		restOnSurface: true,
		position: [0.038, 0, 0.185],
		rotation: [0, -0.086, 0],
		scale: 0.4572,
		portrait: { position: [-0.045, 0, 0.172] }
	},
	'logitech-m750': {
		restOnSurface: true,
		position: [0.352, 0, 0.175],
		rotation: [0, Math.PI - 0.18, 0],
		scale: 0.108,
		portrait: { position: [0.229, 0, 0.19] }
	},
	'logitech-brio-500': {
		// The separate weighted stand is the part touching the oak.
		contacts: [],
		position: [0.246, 0.164, -0.14],
		scale: 0.11,
		rotation: [0, -0.2, 0]
	},
	chronograph: {
		restOnSurface: true,
		position: [0, 0.0017, 0],
		scale: 0.145,
		// Match the detail's baked presentation so the studio keeps its original axes.
		rotation: [Math.PI / 4, 0, 0]
	}
};
export function detailEnvironment(id: string, segment: string): SpatialDetailEnvironment {
	if (!Object.hasOwn(placements, id)) return {};
	return {
		environment: segment === 'playground' ? playgroundEnvironment : environments[segment],
		environmentOptions: {
			placement: placements[id],
			surfaceVisibility: segment === 'exclusive' ? 'hidden' : 'auto',
			fadeBackgroundWithSurface:
				segment === 'playground' || segment === 'workbench' || segment === 'industrial',
			splitSections:
				segment === 'playground'
					? 'keep'
					: segment === 'consumer' || segment === 'exclusive'
						? 'background'
						: 'isolate'
		}
	};
}
