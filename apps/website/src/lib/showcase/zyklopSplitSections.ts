import type { SpatialSectionView, SpatialSectionCallout } from '@spatial-elements/sveltekit';

// Post-rotation world bounds: head at -X, handle at +X. The mesh is a fixed assembly.
// Callout anchors are sampled on the mesh surface in this same reference frame.
// Edit these six views together; focus is a bounding-box fraction, zoom is a fit multiplier.
export const zyklopSplitSections = [
	{
		id: 'zyklop-kugelarretierung',
		title: 'Secure hold. Quick release.',
		description:
			'The ball lock holds sockets and accessories securely in place while you work. Press the release button to change attachments quickly in any locked head position.',
		image: '/assets/showcase/zyklop-speed/features/zyklop_kugelarretierung.avif',
		width: 832,
		height: 832,
		callout: { anchor: [0.08, 0.95534, 0.5] },
		view: {
			azimuth: 25,
			elevation: 55,
			focus: [0.13, 0.5, 0.5],
			zoom: 2.5
		}
	},
	{
		id: 'zyklop-schnelldreher',
		title: 'Spin faster. Finish sooner.',
		description:
			'The flywheel design accelerates screwdriving. The symmetrical Kraftform handle and free-turning sleeve make fast spinning effortless, even when a loose thread offers too little resistance to engage the ratchet.',
		image: '/assets/showcase/zyklop-speed/features/zyklop_schnelldreher.avif',
		width: 832,
		height: 832,
		callout: { anchor: [0.56558, 0.80509, 0.52011] },
		view: {
			azimuth: 15,
			elevation: 25,
			focus: [0.67, 0.5, 0.5],
			zoom: 1.55
		}
	},
	{
		id: 'zyklop-schraubendreher',
		title: 'A screwdriver in a twist.',
		description:
			'Lock the head in the 0° position and add an adapter and bit to use the ratchet like a conventional screwdriver.',
		image: '/assets/showcase/zyklop-speed/features/zyklop_schraubendreher.webp',
		width: 416,
		height: 416,
		callout: { anchor: [0.81358, 0.9641, 0.47965] },
		view: {
			azimuth: 65,
			elevation: 25,
			focus: [0.45, 0.5, 0.5],
			zoom: 1.15
		}
	},
	{
		id: 'zyklop-frei-schwenkbar',
		title: 'Reach every angle.',
		description:
			'The freely swivelling head gives your hand room to move, even in tight or hard-to-reach spaces. A sliding switch on either side locks the head securely at 0°, or at 15° and 90° to the left and right.',
		image: '/assets/showcase/zyklop-speed/features/zyklop_frei_schwenkbar.avif',
		width: 832,
		height: 832,
		callout: { anchor: [0.24, 0.67685, 0.5] },
		view: {
			azimuth: -25,
			elevation: 35,
			focus: [0.2, 0.5, 0.5],
			zoom: 2.1
		}
	},
	{
		id: 'zyklop-umschaltbar',
		title: 'Reverse in an instant.',
		description:
			'Switch between clockwise and anticlockwise rotation quickly and easily with the thumbwheel, whatever the head position. Less fiddling, more progress.',
		image: '/assets/showcase/zyklop-speed/features/zyklop_umschaltbar.avif',
		width: 832,
		height: 832,
		callout: { anchor: [0.12998, 0.76226, 0.6999] },
		view: {
			azimuth: 10,
			elevation: 70,
			focus: [0.12, 0.5, 0.5],
			zoom: 3
		}
	},
	{
		id: 'zyklop-niedriger-rueckschwenkwinkel',
		title: 'Turn in just 5°.',
		description:
			'The fine 72-tooth mechanism needs a return angle of just 5°. Short strokes make precise, efficient work possible even where space is limited.',
		image: '/assets/showcase/zyklop-speed/features/zyklop_niedriger_rueckschwenkwinkel.avif',
		width: 832,
		height: 832,
		callout: { anchor: [0.12026, 0.90824, 0.50439] },
		view: {
			azimuth: -40,
			elevation: 50,
			focus: [0.14, 0.5, 0.5],
			zoom: 2.3
		}
	}
] satisfies {
	id: string;
	title: string;
	description: string;
	image: string;
	width: number;
	height: number;
	view: SpatialSectionView;
	callout: SpatialSectionCallout;
}[];
