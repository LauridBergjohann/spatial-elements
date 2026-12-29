/** Package-owned interface copy. Product content remains part of SpatialElementData. */
export interface SpatialMessages {
	assembly?: {
		group: string;
		previous: string;
		next: string;
		previousLabel: string;
		nextLabel: string;
		step: string;
		stepValue: string;
		overview: string;
		unavailable: string;
	};
	navigation?: {
		current: string;
		overview: string;
		sections: string;
		media: string;
		highlights: string;
		previousMedia: string;
		nextMedia: string;
		previousSections: string;
		nextSections: string;
	};
	carousel?: {
		navigation: string;
		previous: string;
		next: string;
		selection: string;
		select: string;
		more: string;
	};
	hero?: {
		models: string;
		interactive: string;
		highlight: string;
		top: string;
		scroll: string;
	};
	controls: {
		help: string;
		overview?: string;
		closeHelp: string;
		detailView: string;
		fullscreen: string;
		stepFocus?: string;
		fullMaterial?: string;
	};
	interactionHelp: {
		title: string;
		rotate: string;
		zoom: string;
		pan: string;
		mouseRotate: string;
		mouseZoom: string;
		mousePan: string;
		/** Plain text; {spacemouse} inserts the external SpaceMouse link. */
		mouseNavigationHint: string;
		spaceMousePermission: string;
		spaceMouseTitle: string;
		spaceMouseConnected: string;
		spaceMouseConnecting: string;
		spaceMouseReady: string;
		spaceMouseCancelled: string;
		spaceMousePermissionTitle: string;
		spaceMouseUnavailableTitle: string;
		spaceMouseUnavailable: string;
		spaceMouseDiscover: string;
		spaceMouseClose: string;
		spaceMouseConfirm: string;
		spaceMouseDenied: string;
		touchRotate: string;
		touchZoom: string;
		touchPan: string;
		touchHint: string;
		touchScrollHint: string;
	};
}

/** Override individual strings; omitted groups/keys use the English defaults. */
export type SpatialMessagesInput = { [K in keyof SpatialMessages]?: Partial<NonNullable<SpatialMessages[K]>> };

export const defaultSpatialMessages: Readonly<{
	[K in keyof SpatialMessages]-?: Readonly<NonNullable<SpatialMessages[K]>>;
}> = Object.freeze({
	assembly: Object.freeze({
		group: '{title}: building steps',
		previous: 'Previous',
		next: 'Next',
		previousLabel: 'Previous building step',
		nextLabel: 'Next building step',
		step: 'Building step',
		stepValue: 'Step {step} of {total}',
		overview: 'Assembly overview',
		unavailable: 'The building controls become available with the interactive 3D view.'
	}),
	navigation: Object.freeze({
		current: 'Current element',
		overview: 'Overview',
		sections: 'Element sections',
		media: 'Product media',
		highlights: 'SpatialElement highlights',
		previousMedia: 'Previous media',
		nextMedia: 'Next media',
		previousSections: 'Previous sections',
		nextSections: 'Next sections'
	}),
	carousel: Object.freeze({
		navigation: 'Carousel navigation',
		previous: 'Previous product',
		next: 'Next product',
		selection: '{title}: element selection',
		select: 'Select {title}',
		more: 'More information: {title}'
	}),
	hero: Object.freeze({
		models: 'Models in the scene',
		interactive: 'Highlight interactive elements',
		highlight: 'Highlight interactive models',
		top: 'Back to top',
		scroll: 'Explore the examples'
	}),
	controls: Object.freeze({ help: '3D controls', overview: 'To overview', closeHelp: 'Close help', detailView: 'Detail view', fullscreen: 'Fullscreen', stepFocus: 'Focus on new parts', fullMaterial: 'Full Material' }),
	interactionHelp: Object.freeze({
		title: 'Explore in 3D',
		rotate: 'Rotate',
		zoom: 'Zoom',
		pan: 'Pan',
		mouseRotate: 'Drag with the left mouse button',
		mouseZoom: 'Ctrl / Command + scroll wheel, or pinch on a trackpad to zoom',
		mousePan: 'Drag with the right mouse button',
		mouseNavigationHint: 'Alternatively, use a {spacemouse} to navigate.',
		spaceMousePermission: 'To use your SpaceMouse, allow this website to access the local 3Dconnexion driver. Select OK to try again and allow access when your browser asks.',
		spaceMouseTitle: 'click to connect spacemouse for 3d navigation',
		spaceMouseConnected: 'spacemouse is connected, click to disconnect',
		spaceMouseConnecting: "Searching for SpaceMouse, click to cancel",
		spaceMouseReady: "SpaceMouse connected. You can now navigate the model.",
		spaceMouseCancelled: "SpaceMouse search cancelled at your request.",
		spaceMousePermissionTitle: "Allow SpaceMouse access",
		spaceMouseUnavailableTitle: "No SpaceMouse found",
		spaceMouseUnavailable: "No SpaceMouse connection could be established. Connect your device and check that the 3Dconnexion 3DxWare driver is installed and running.",
		spaceMouseDiscover: "Discover SpaceMouse at 3dconnexion.com",
		spaceMouseClose: "Close",
		spaceMouseConfirm: "OK",
		spaceMouseDenied: 'Access is blocked. Allow access to apps on this device in your browser’s site settings, then try again.',
		touchRotate: 'Drag with one finger',
		touchZoom: 'Pinch with two fingers',
		touchPan: 'Drag with two fingers',
		touchHint: '3D · Drag with one finger to rotate',
		touchScrollHint: 'Touch outside the model to scroll the page.'
	})
});

export function resolveSpatialMessages(input: SpatialMessagesInput = {}): Required<SpatialMessages> {
	const merge = <T extends object>(defaults: T, overrides?: Partial<T>): T => {
		const result = { ...defaults };
		for (const key of Object.keys(defaults) as (keyof T)[]) {
			const value = overrides?.[key];
			if (typeof value === 'string') result[key] = value as T[keyof T];
		}
		return result;
	};
	return {
		assembly: merge(defaultSpatialMessages.assembly, input.assembly),
		navigation: merge(defaultSpatialMessages.navigation, input.navigation),
		carousel: merge(defaultSpatialMessages.carousel, input.carousel),
		hero: merge(defaultSpatialMessages.hero, input.hero),
		controls: merge(defaultSpatialMessages.controls, input.controls),
		interactionHelp: merge(defaultSpatialMessages.interactionHelp, input.interactionHelp)
	};
}
