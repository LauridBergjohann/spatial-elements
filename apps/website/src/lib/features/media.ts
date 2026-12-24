import type { ComparisonData } from '@page-sections/core';
const folder = '/assets/features/';
const movies = {
	journey: [
		1600,
		900,
		'From the Workbench collection card to the tool case, its sockets and back to the catalogue'
	],
	'hero-journey': [
		1440,
		834,
		'The police pickup moves from the home office desk to the Playground and back'
	],
	hover: [1200, 580, 'The camera follows the pointer across the home office desk'],
	trackpad: [1440, 820, 'Two fingers spread and pinch on a trackpad to zoom in and out'],
	wheel: [1440, 820, 'Holding Ctrl while turning the mouse wheel to zoom toward the ratchet head'],
	gestures: [
		1440,
		820,
		'Two touch points spread to zoom in, move together to pan and tap the minimap to return'
	],
	tilt: [412, 484, 'The desk responds as the simulated phone tilts from side to side'],
	controller: [
		966,
		610,
		'Simulated SpaceMouse input moves the camera toward the workstation and back'
	],
	scan: [
		1440,
		590,
		'Replay the product scan, then hover over the Chronograph and Nocturne Reserve in turn'
	],
	'compact-header': [
		1440,
		768,
		'Scrolling beneath the hall and selecting its compact header to return'
	],
	cards: [
		712,
		332,
		'Dragging the aluminium profile to turn it independently of the adjacent connector'
	],
	scenes: [944, 360, 'Moving the pointer and rotating the entire desk inside the scene card'],
	'rail-switch': [
		1440,
		608,
		'Switching between the Zyklop Speed model, an application photo and a video preview beside the properties panel'
	],
	properties: [
		1440,
		796,
		'Changing the Tool Rebel set quantity from one to two in the carousel and back to one on the detail page'
	],
	docking: [
		1440,
		792,
		'The chronograph price and action move into the scroll header and the submenu docks beneath it'
	],
	'watch-map': [
		1440,
		900,
		'Zooming in on the crown, panning the watch and returning to the full view using the minimap'
	],
	fullscreen: [
		1440,
		960,
		'Selecting the ratchet in a filtered tool list, entering fullscreen and returning to the same selection'
	],
	'adaptive-minimap': [1440, 820, 'Zooming into the ratchet head and returning via the minimap'],
	'comparison-rail': [
		1440,
		712,
		'Moving from shelving to the ergonomic workstation and back using the arrow keys'
	],
	'build-return': [1916, 740, 'Leaving step 22 for the parts list and returning to step 22'],
	'part-history': [896, 556, 'Selecting the left door at step 22 to revisit step 19'],
	'linked-inventory': [
		1440,
		650,
		'Selecting a ratchet, workstation components and FKP003 terminals in the model and list'
	],
	'part-outlines': [
		1440,
		650,
		'Tracing the hidden tow hitch, rotating the police car and deselecting the hitch from the rear'
	],
	'guided-features': [1440, 762, 'Reading about the ratchet head and spinning sleeve'],
	'guided-build': [1640, 800, 'Using Next, selecting a door and moving the step slider']
} as const;
function shot(name: string, alt: string, width: number, height: number) {
	return { src: folder + name + '.webp', alt, width, height };
}
const pair = (label: string, src: string, alt: string, width: number, height: number) => ({
	label,
	image: shot(src, alt, width, height)
});
const comparisons = {
	surfaces: {
		a: pair('Frosted', 'frosted', 'Soft edges of the watch behind the frosted panel', 312, 216),
		b: pair('Glass', 'glass', 'Watch dial visible behind the glass panel', 312, 216),
		description: 'Watch dial behind the price panel.',
		unavailable: 'Watch comparison unavailable.'
	},
	lighting: {
		unavailable: 'Light and dark views unavailable.',
		a: pair('Light', 'station-light', 'Ergonomic workstation in a daylight-filled hall', 1440, 900),
		b: pair('Dark', 'station-dark', 'Workstation lit by its task light in a dark hall', 1440, 900),
		description: 'Compare the same 3D workshop and page controls in both themes.'
	},
	baseline: {
		unavailable: 'JavaScript comparison unavailable.',
		a: pair(
			'With JavaScript',
			'enabled',
			'Live hex key model with interactive controls',
			1440,
			900
		),
		b: pair(
			'Without JavaScript',
			'fallback',
			'Hex key product image, summary and links in HTML',
			1440,
			900
		),
		description: 'Product detail page with and without JavaScript.'
	},
	'part-focus': {
		position: 64,
		a: pair(
			'Focus off',
			'focus-off',
			'The police car with all fitted bricks in full colour',
			1640,
			800
		),
		b: pair(
			'Focus on',
			'focus-on',
			'New pieces stand out against faded bricks in the same step',
			1640,
			800
		),
		description: 'Compare step 19 with part focus off and on.',
		unavailable: 'Assembly focus comparison unavailable.'
	}
} satisfies Record<string, ComparisonData>;

export type MediaId =
	keyof typeof movies | keyof typeof comparisons | 'section-layouts' | 'context' | 'layout';
export function medium(id: MediaId) {
	if (id === 'context')
		return {
			kind: 'image',
			image: shot(
				'context',
				'Illustration of the carousel link menu with Open link in new tab over a neighbouring product',
				1040,
				590
			)
		} as const;
	if (id === 'layout') return { kind: 'layout' } as const;
	if (id === 'section-layouts')
		return {
			kind: 'image',
			image: {
				src: folder + 'section-layouts.svg',
				alt: 'Examples of Page Sections layouts including a hero, card grid, carousel, comparison, timeline and video',
				width: 900,
				height: 504
			}
		} as const;
	if (id in movies) {
		const key = id as keyof typeof movies;
		const [width, height, label] = movies[key];
		return {
			kind: 'video',
			width,
			height,
			label,

			simulated: key === 'trackpad' || key === 'gestures' || key === 'tilt' || key === 'controller',
			src: folder + id + '.mp4',
			poster: folder + id + '.webp'
		} as const;
	}
	const data: ComparisonData = comparisons[id as keyof typeof comparisons];
	return { kind: 'comparison', data } as const;
}
