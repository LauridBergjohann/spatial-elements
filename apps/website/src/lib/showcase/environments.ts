import type {
	SpatialPlacement,
	SpatialEnvironment,
	SpatialDetailEnvironment
} from '@spatial-elements/sveltekit';
import shadows from './assembly-shadows.json';

export const showcaseHdr = '/assets/environments/studio.loghdr.webp';
export const industrialHdr = '/assets/environments/industrial.loghdr.webp';
export const brickHdr = '/assets/playground/brick-studio.hdr';
const base = '/assets/showcase/hero/';
function previewMaps(texture: string, normal?: string, roughness?: string) {
	const url = (key: string) => base + 'cards/' + key + '.webp';
	return {
		texture: url(texture),
		normalMap: normal && url(normal),
		roughnessMap: roughness && url(roughness)
	};
}
function interior(name: string, yaw: number): NonNullable<SpatialEnvironment['objects']>[number] {
	return {
		layer: 'room',
		rotation: [0, yaw, 0],
		resource: {
			url: base + name + '.glb',
			format: 'glb',
			revision: name === 'study' ? 'room-2' : 'room-1',
			requirements: {
				decoders: ['draco'],
				extensions: ['KHR_draco_mesh_compression', 'KHR_materials_unlit']
			}
		},
		castShadow: false,
		receiveShadow: false
	};
}

export const playgroundEnvironment: SpatialEnvironment = {
	hdr: brickHdr,
	objects: [
		interior('living-room', 0.095),
		{
			resource: {
				url: base + 'oak-frame.glb',
				format: 'glb',
				revision: 'oak-1',
				requirements: { decoders: ['draco'], extensions: ['KHR_draco_mesh_compression'] }
			},
			position: [0, -0.001, 0],
			rotation: [0, 0.08, 0]
		}
	],
	rotation: Math.PI,
	intensity: 0.46,
	exposure: 0.86,
	depthOfField: { near: 1.4, far: 2.4, radius: 0.0125 },
	darkLightIntensity: 0.81,
	darkBackgroundIntensity: 0.38,
	surface: {
		size: [1.2, 2.8],
		rotation: Math.PI / 2 + 0.08,
		color: '#e6dfdb',
		texture: '/assets/playground/hero/wood.webp',
		previewMaps: previewMaps('wood', 'wood-normal', 'wood-roughness'),
		textureRepeat: [0.94, 2.193],
		normalMap: '/assets/playground/hero/wood-normal.webp',
		normalScale: 0.55,
		roughnessMap: '/assets/playground/hero/wood-roughness.webp',
		roughness: 0.61,
		thickness: 0.036,
		bevel: 0.003
	},
	lights: [
		{ position: [-1, 1.15, 0.65], intensity: 3.15, color: '#e5efff', castShadow: true },
		{ position: [1, 0.7, -0.5], intensity: 0.85, color: '#e3eeff' }
	]
};
// Positions are in metres. Leave a clear lane in front of the garage doors
// and turn the truck down the right edge on narrow screens.
const brickPlacements: Record<string, SpatialPlacement> = {
	'brick-firestation': {
		position: [-0.317, 0, -0.184],
		rotation: [0, -2.39, 0],
		portrait: { position: [-0.046, 0, -0.31], rotation: [0, -2.55, 0] }
	},
	'brick-volcano-truck': {
		position: [0.287, 0, -0.12],
		rotation: [0, -1.24, 0],
		portrait: { position: [0.163, 0, 0.205], rotation: [0, -0.29, 0] }
	},
	'brick-police-micro': {
		position: [-0.355, 0, 0.205],
		rotation: [0, 0.49, 0],
		portrait: { position: [-0.17, 0, 0.052] }
	},
	'brick-police-medi': {
		position: [-0.153, 0, 0.23],
		rotation: [0, 0.57, 0],
		portrait: { position: [-0.006, 0, 0.106], rotation: [0, -0.42, 0] }
	},
	'brick-police-maxi': {
		position: [0.084, 0, 0.219],
		rotation: [0, -0.57, 0],
		portrait: { position: [-0.145, 0, 0.243], rotation: [0, 0.58, 0] }
	},
	'brick-volcano-atv': {
		position: [0.324, 0, 0.163],
		rotation: [0, -0.64, 0],
		portrait: { position: [-0.055, 0, 0.42], rotation: [0, -0.45, 0] }
	}
};
// One bake defines both the light projection and its placement in every view.
function cast(id: keyof typeof shadows.tiles): SpatialPlacement {
	const { index, yaw } = shadows.tiles[id];
	return {
		rotation: [0, yaw, 0],
		shadowTile: {
			index,
			bakedYaw: yaw,
			size: shadows.size,
			offset: [shadows.offsetX, shadows.offsetZ]
		}
	};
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
		hdr: industrialHdr,
		// The HDR supplies ambient light and reflections. The camera moves through a real
		// hall with an independently shaded epoxy floor at y = 0.
		rotation: -0.47,
		intensity: 0.53,
		exposure: 0.93,
		themes: {
			light: {
				intensity: 0.62,
				roomMaterials: {
					'Painted steel and daylight': { color: '#edf3ff', intensity: 1.92 },
					Clerestory: { color: '#d8eaff', intensity: 2 },
					'Daylight glazing': { color: '#e1efff', intensity: 1.56 }
				}
			},
			dark: {
				intensity: 0.45,
				taskLights: true,
				roomMaterials: {
					'Painted steel and daylight': { color: '#636566' },
					Clerestory: { color: '#5a6064' },
					'Daylight glazing': { color: '#809098' },
					'High bay LEDs': { color: '#ffd1a0', intensity: 8.5 }
				},
				surface: {
					color: '#48535e',
					roughness: 0.55,
					reflectionIntensity: 0.025,
					bakedLight: { lightColor: '#665b51', wallReflection: '#131b20' }
				},
				lights: [
					{ position: [-2.45, 10, 1.275], color: '#fff2e4', intensity: 0.92 },
					{ position: [4, 2.8, 3], color: '#daeaff', intensity: 0.62 }
				]
			}
		},
		depthOfField: { near: 10, far: 15, radius: 0.0075 },
		surface: {
			kind: 'floor',
			shadowAtlas: {
				texture: base + 'assembly-shadows.webp?v=' + shadows.revision,
				columns: Object.keys(shadows.tiles).length
			},
			size: [30, 48],
			position: [0, 0, -8],
			texture: base + 'assembly-floor.webp',
			previewMaps: previewMaps('assembly-floor'),
			detailMap: { texture: base + 'concrete-detail.webp', size: 1.8 },
			rotation: hallYaw,
			color: '#c6dffa',
			roughness: 0.55,
			reflectionIntensity: 0.35,
			bakedLight: {
				lightColor: '#566372',
				overlayColor: '#ffca00',
				reflectionHeight: 5.865,
				wallReflection: '#67788a'
			}
		},
		objects: [
			{
				resource: { url: base + 'assembly-hall.glb', format: 'glb', revision: 'hall-8' },
				position: [8 * Math.sin(hallYaw), 0, 8 * Math.cos(hallYaw) - 8],
				rotation: [0, hallYaw, 0],
				castShadow: false,
				receiveShadow: false
			}
		],
		lights: [
			{ position: [-2.45, 10, 1.275], color: '#fff5e6', intensity: 1.84 },
			{ position: [-1.9, 2.45, -5], color: '#e1efff', intensity: 0.51 }
		]
	},
	workbench: {
		hdr: base + 'small_workshop.loghdr.webp',
		darkLightIntensity: 0.81,
		darkBackgroundIntensity: 0.4,
		rotation: -1.19,
		intensity: 0.72,
		depthOfField: { near: 1.4, far: 2.4, radius: 0.0125 },
		objects: [
			interior('workshop', 0.79),
			{
				resource: { url: base + 'cabinet.glb', format: 'glb', revision: 'cabinet-1' },
				position: [0, -0.045, -0.115]
			}
		],
		lights: windowLight,
		surface: {
			size: [1.96, 1.08],
			position: [0, 0, -0.115],
			thickness: 0.045,
			bevel: 0.003,
			edgeLayers: 17,
			...wood('plywood'),
			texture: base + 'plywood-finish.webp',
			previewMaps: previewMaps('plywood-finish', 'plywood-nor_gl', 'plywood-rough'),
			textureRepeat: [3.92, 2.16]
		}
	},
	consumer: {
		hdr: base + 'poly_haven_studio.loghdr.webp',
		darkLightIntensity: 0.81,
		darkBackgroundIntensity: 0.45,
		// Thin highlights between the books need more samples before filtering.
		depthOfField: { near: 1.8, far: 2.8, radius: 0.012, previewResolution: 192 },
		rotation: 0.48,
		intensity: 0.82,
		surface: {
			size: [1.6, 0.8],
			position: [0, 0, 0],
			thickness: 0.028,
			bevel: 0.004,
			color: '#d7bb9c',
			...wood('oak_veneer_03'),
			previewMaps: previewMaps('oak_veneer_03-diff', 'oak_veneer_03-nor_gl', 'oak_veneer_03-rough'),
			textureRepeat: [1.6, 0.8]
		},
		objects: [
			interior('study', 0.125),
			{
				resource: {
					url: base + 'desk-frame.glb',
					format: 'glb',
					revision: 'desk-1',
					requirements: { decoders: ['draco'], extensions: ['KHR_draco_mesh_compression'] }
				},
				position: [0, 0, 0]
			},
			{
				spatialElementId: 'logitech-brio-500',
				resource: {
					url: base + 'home-office.glb',
					format: 'glb',
					revision: 'studio-3',
					requirements: { decoders: ['draco'], extensions: ['KHR_draco_mesh_compression'] }
				},
				position: [0, 0, 0]
			}
		],
		lights: windowLight
	},
	exclusive: {
		hdr: showcaseHdr,
		// The original detail stage used only image-based lighting.
		intensity: 0.5,
		exposure: 1.15,
		darkLightIntensity: 0.87,
		background: base + 'forest.svg',
		surface: {
			size: [0.352, 0.188],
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
	'ph-kreuzschlitz': { restOnSurface: true, position: [0, 0, -0.06], rotation: [0, 0.16, 0] },
	'item-shelving': {
		scale: 1.8,
		restOnSurface: true,
		...cast('item-shelving'),
		position: [-2.1, 0, -4.65],
		portrait: { position: [-1.36, 0, -6.1] }
	},
	'item-workstation': {
		scale: 2.26223,
		// Diffuser beneath the front cross rail, clear of the sliding carriage.
		taskLight: {
			position: [-0.22, 0.469, 0.177],
			direction: [0.3, -1, -0.22],
			size: [0.26, 0.012, 0.028],
			color: '#ffb976',
			intensity: 12,
			range: 4.1
		},
		...cast('item-workstation'),
		rotation: [0, -0.36, 0],
		restOnSurface: true,
		position: [2.29, 0, -4.95],
		portrait: { position: [1.04, 0, -6.58], rotation: [0, 0, 0] }
	},
	'item-assembly-table': {
		scale: 1.6,
		restOnSurface: true,
		...cast('item-assembly-table'),
		rotation: [0, 0, 0],
		position: [-0.25, 0, -4.78],
		portrait: {
			position: [0.09, 0, -3.72],
			rotation: [0, shadows.tiles['item-assembly-table'].yaw, 0]
		}
	},
	'item-impact-protector': {
		scale: 0.405,
		...cast('item-impact-protector'),
		restOnSurface: true,
		position: [-2.95, 0, -4.33],
		portrait: { position: [-1.19, 0, -3.79] }
	},
	'tool-check-plus': {
		restOnSurface: true,
		position: [0, 0, -0.09],
		rotation: [0, 0.11, 0]
	},
	// Display scales give the loose tools more visual weight in both layouts.
	'kraftform-kompakt': {
		restOnSurface: true,
		scale: 0.94,
		position: [-0.147, 0, -0.092],
		rotation: [0, 0.13, 0],
		portrait: { position: [0, 0, -0.194], rotation: [0, 0.046, 0] }
	},
	'zyklop-speed': {
		restOnSurface: true,
		scale: 1.38,
		position: [0.239, 0, 0.012],
		rotation: [Math.PI / 2, 0, -0.32],
		portrait: { position: [-0.107, 0, 0.129] }
	},
	'kraftform-kompakt-20': {
		restOnSurface: true,
		position: [0.2, 0, -0.11],
		rotation: [0, 0.32, 0],
		portrait: { position: [0.121, 0, 0.112] }
	},
	joker: {
		restOnSurface: true,
		scale: 1.29,
		position: [0.181, 0, -0.222],
		rotation: [0, 0.32, 0],
		portrait: { position: [-0.061, 0, 0.012] }
	},
	'logitech-z407': {
		restOnSurface: true,
		position: [-0.521, 0, -0.094],
		portrait: { position: [-0.46, 0, -0.094] },
		scale: 0.39,
		rotation: [0, 0.19, 0]
	},
	'logitech-ergo-k860': {
		restOnSurface: true,
		position: [0.038, 0, 0.185],
		rotation: [0, -0.086, 0],
		scale: 0.4572,
		portrait: { position: [0.006, 0, 0.172] }
	},
	'logitech-m750': {
		restOnSurface: true,
		position: [0.352, 0, 0.175],
		rotation: [0, Math.PI - 0.18, 0],
		scale: 0.108,
		portrait: { position: [0.328, 0, 0.185] }
	},
	'logitech-brio-500': {
		// The front lip is 41 mm in front of the origin. Its bridge rests on
		// the 428 mm bezel and the sprung pad grips the rear at z = -262.5 mm.
		contacts: [],
		position: [0.052, 0.42125, -0.288],
		scale: 0.11
	},
	nocturne: {
		position: [0.07, 0.0017, -0.012],
		portrait: { position: [0.063, 0.0017, -0.012] },
		rotation: [0, 0.12, 0],
		scale: 0.194,
		restOnSurface: true
	},
	chronograph: {
		restOnSurface: true,
		position: [-0.072, 0.0017, 0.013],
		portrait: { position: [-0.063, 0.0017, 0.013] },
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
			softBackgroundBelow: segment !== 'exclusive',
			splitSections:
				segment === 'playground' || id === 'item-workstation'
					? 'keep'
					: segment === 'consumer' || segment === 'exclusive'
						? 'background'
						: 'isolate'
		}
	};
}
