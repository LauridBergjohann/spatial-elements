import type { ComparisonData } from '@page-sections/core';
const folder = '/assets/features/';
const movies = {
	'room-flight': [1440, 716, 'Opening the M750 mouse from the desk and returning to the room'],
	'adaptive-minimap': [1440, 820, 'Zooming into the ratchet head and returning via the minimap'],
	'comparison-rail': [
		1440,
		712,
		'Moving from shelving to the ergonomic workstation and back using the arrow keys'
	],
	'build-return': [1916, 740, 'Leaving step 22 for the parts list and returning to step 22'],
	'part-history': [896, 556, 'Selecting the left door at step 22 to revisit step 19'],
	'linked-inventory': [1440, 660, 'Locating the Zyklop Speed ratchet in the case and the list'],
	'guided-features': [1440, 762, 'Reading about the ratchet head and spinning sleeve'],
	'guided-build': [1640, 800, 'Using Next, selecting a door and moving the step slider']
} as const;
const seconds: Record<keyof typeof movies, number> = {
	'room-flight': 8.7,
	'adaptive-minimap': 6.93,
	'comparison-rail': 5.7,
	'build-return': 8.23,
	'part-history': 7.4,
	'linked-inventory': 6.87,
	'guided-features': 5.73,
	'guided-build': 6.27
};

function shot(name: string, alt: string, width: number, height: number) {
	return { src: folder + name + '.webp', alt, width, height };
}
const pair = (label: string, src: string, alt: string, width: number, height: number) => ({
	label,
	image: shot(src, alt, width, height)
});
const comparisons = {
	surfaces: {
		a: pair('Frosted', 'frosted', 'Soft edges of the watch behind the frosted panel', 760, 570),
		b: pair('Glass', 'glass', 'Watch dial visible behind the glass panel', 760, 570),
		description: 'Watch dial behind the price panel.',
		unavailable: 'Watch comparison unavailable.'
	},
	baseline: {
		mode: 'toggle',
		a: pair(
			'3D enabled',
			'enabled',
			'Interactive workstation with assembly controls and PDF download',
			1440,
			900
		),
		b: pair(
			'JavaScript disabled',
			'fallback',
			'Workstation instructions and PDF link without JavaScript',
			1440,
			900
		),
		description: 'Workstation instructions with and without JavaScript.',
		unavailable: 'Instruction screenshots unavailable.'
	},
	outlines: {
		a: pair('Original', 'drawer', 'Workstation with the drawer partially hidden', 650, 560),
		b: pair(
			'Selected',
			'drawer-selected',
			'The outline traces the drawer behind the worktop',
			650,
			560
		),
		description: 'Compare the drawer before and after selection.',
		unavailable: 'Drawer comparison unavailable.'
	},
	layout: {
		mode: 'toggle',
		a: pair('Ultrawide', 'wide', 'Workstation beside a reading pane', 2754, 980),
		b: pair('Phone', 'portrait', 'Workstation above its summary', 390, 844),
		description: 'Workstation on two screen sizes.',
		unavailable: 'Layout comparison unavailable.'
	}
} satisfies Record<string, ComparisonData>;

const planned = {
	links: 'Opening a carousel product in a separate tab',
	gestures: 'Pinching and panning around the ratchet head',
	tilt: 'Tilting a phone to look into the desk scene',
	controller: 'Turning the workstation with a SpaceMouse',
	scan: 'The first scan and keyboard focus on the desk',
	header: 'The hall shrinking into a return link',
	cards: 'Turning an aluminium profile in its card',
	scenes: 'Looking into a room through the collection grid',
	'rail-switch': 'Switching between a model and its front elevation',
	fullscreen: 'Opening a filtered tool list in fullscreen'
};
export type MediaId =
	keyof typeof movies | keyof typeof comparisons | keyof typeof planned | 'desk' | 'states';
export function medium(id: MediaId) {
	if (id === 'desk')
		return {
			kind: 'image',
			image: shot('content-pages', 'Products arranged together in the home office', 606, 404)
		} as const;
	if (id === 'states') return { kind: 'states' } as const;
	if (id in planned)
		return { kind: 'planned', motif: planned[id as keyof typeof planned] } as const;
	if (id in movies) {
		const key = id as keyof typeof movies;
		const [width, height, label] = movies[key];
		return {
			kind: 'video',
			width,
			height,
			label,
			seconds: seconds[key],
			src: folder + id + '.mp4',
			poster: folder + id + '.webp'
		} as const;
	}
	const data: ComparisonData = comparisons[id as keyof typeof comparisons];
	return { kind: 'comparison', data } as const;
}
