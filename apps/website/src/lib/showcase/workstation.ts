import type { SpatialSectionView, SpatialSectionCallout } from '@spatial-elements/sveltekit';

// Fractions of the common CAD frame, including the display at the left.
export const workstationFeatures = [
	{
		id: 'electric-lift',
		title: 'Electric height adjustment',
		headline: 'Bring the work to elbow height',
		description:
			'Two electric lifting columns raise the worktop and its rear frame together. Move from seated assembly to standing work without resetting the height of every bin and tool holder.',
		caption: '1,500 × 750 mm work surface',
		callout: { anchor: [0.744, 0.229, 0.245] },
		view: { azimuth: 37, elevation: 8, focus: [0.61, 0.26, 0.48], zoom: 1.65 }
	},
	{
		id: 'tool-panel',
		title: 'Tool organisation',
		headline: 'Keep the next tool within reach',
		description:
			'Swing the side panel towards the operator for a repeated task, then move it aside for a larger assembly. Individual hooks and holders slot into the grooves so each tool can have a dedicated place.',
		caption: 'Pivoting panel with two handles',
		callout: { anchor: [0.981, 0.603, 0.631] },
		view: { azimuth: 5, elevation: 19, focus: [0.79, 0.612, 0.52], zoom: 2.45 }
	},
	{
		id: 'monitor-arm',
		title: 'Articulated monitor arm',
		headline: 'Keep instructions in sight',
		description:
			'The arm carries a display above the left side of the bench, leaving the beech surface free for parts. Set the viewing distance and height independently of the worktop.',
		caption: 'Optional display shown on the VESA mount',
		callout: { anchor: [0.108, 0.761, 0.872] },
		view: { azimuth: 49, elevation: 21, focus: [0.16, 0.728, 0.608], zoom: 2.15 }
	}
] satisfies {
	id: string;
	title: string;
	headline: string;
	description: string;
	caption: string;
	view: SpatialSectionView;
	callout: SpatialSectionCallout;
}[];
