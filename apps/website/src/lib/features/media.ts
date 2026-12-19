import type { ComparisonData, LoopVideoData, ContentAction } from '@page-sections/core';
import { features, type FeatureId } from './catalog';
const folder = '/assets/features/';
const movies: Record<string, [number, number, string]> = {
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
};
export function movie(id: FeatureId): LoopVideoData {
	const name = features[id].media;
	const [width, height, label] = movies[name];
	return {
		mode: 'loop',
		provider: 'html5',
		src: folder + name + '.mp4',
		poster: folder + name + '.webp',
		label,
		width,
		height,
		objectFit: 'contain',
		controls: {
			play: 'Play recording',
			pause: 'Pause recording',
			open: 'Open recording',
			error: 'The recording could not be played.'
		}
	};
}
export function shot(name: string, alt: string, width: number, height: number) {
	return { src: folder + name + '.webp', alt, width, height };
}
const pair = (label: string, src: string, alt: string, width: number, height: number) => ({
	label,
	image: shot(src, alt, width, height)
});
export const comparisons: Record<string, ComparisonData> = {
	surfaces: {
		a: pair('Frosted', 'frosted', 'Soft edges of the watch behind the frosted panel', 760, 570),
		b: pair('Glass', 'glass', 'Watch dial visible behind the glass panel', 760, 570),
		description: 'Compare the same watch and panel with two different material settings.',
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
		description: 'Recorded views of the workstation instructions',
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
		description: 'The same product page at two viewport sizes',
		unavailable: 'Layout comparison unavailable.'
	}
};
export function actions(id: FeatureId, docsLabel: string, primary = false): ContentAction[] {
	const f = features[id];
	return [
		{ label: f.action, href: f.demo, variant: primary ? 'primary' : 'secondary' },
		{ label: docsLabel, href: f.docs, variant: 'text' }
	];
}
