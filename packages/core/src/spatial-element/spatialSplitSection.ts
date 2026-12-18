import type { SpatialInspectionSession } from './spatialInspection.js';
import type { StageCameraSettings } from '../stage/stageTypes.js';

/** Camera angles follow StageCameraSettings; focus uses the fitted world bounds. */
export interface SpatialSectionView extends Pick<StageCameraSettings, 'azimuth' | 'elevation'> {
	/** Fractions of the model's post-rotation bounding box: [0.5, 0.5, 0.5] is its centre. */
	focus?: readonly [number, number, number];
	/** Magnification relative to the fitted overview. Must be positive. */
	zoom?: number;
}
export interface SpatialSplitRegistration {
	id: string;
	view: SpatialSectionView;
	element: HTMLElement;
	modelArea: HTMLElement;
	callout?: SpatialSectionCallout;
	/** Selected locally; only the page's bounded active section may apply it. */
	assembly?: { selectedStep: number; stepFocus?: boolean; overview?: boolean; parts?: SpatialInspectionSession };
	inspection?: SpatialInspectionSession;
}
/** Values supplied to SpatialAssemblySection's unrestricted content snippet. */
export interface SpatialAssemblyContentState {
	selectedStep: number;
	steps: number;
	/** True after an explicit step change, including the final step of a guided build. */
	started: boolean;
	hoveredItemId?: string;
	/** Physical placement under the mouse, including earlier steps. */
	hoveredTargetId?: string;
	/** Whether the current step has a live selection session. */
	partsReady?: boolean;
	/** Selected group in this step only. Pass no id to clear the selection. */
	selectedItemId?: string;
	selectItem?(id?: string): void;
	setHoveredItem(id?: string): void;
	active: boolean;
	ready: boolean;
	/** Positions 1…steps select physical steps. steps + 1 restores the complete overview.
	 * Ignored while inactive or unavailable. Never changes the camera. */
	setStep(step: number): void;
}
export interface SpatialSectionCallout {
	/** Fixed point in the model's post-rotation bounding box, as fractions [x, y, z]. */
	anchor: readonly [number, number, number];
}
export interface DetailSectionFrame {
	/** Document-space input is retained while the presentation playhead settles. */
	documentScrollY?: number;
	story?: { position: number; from: number; to: number; progress: number; ownerId?: string; opacity: number; settling: boolean };
	/** Shared display selection for navigation, panel emphasis and feature lines; camera ownership is unchanged. */
	contentPresentation?: { ownerId?: string; opacity: number };
	/** Internal adapter notification; presentation never changes document scroll. */
	onPresentation?: (frame: DetailSectionFrame) => void;
	inspection?: SpatialInspectionSession;
	/** Effective sequence owner; absent outside its bounded reading interval. */
	assembly?: { id: string; selectedStep: number };
	/** Scroll blend from the complete product (0) to a section's selected build (1). */
	assemblyPresentation?: { id: string; selectedStep: number; progress: number; side?: 'enter' | 'exit' };
	activeId: string;
	scrollY: number;
	nativeScrollY: number;
	/** The shared visual document has reached the native scroll destination. */
	scrollSettled?: boolean;
	readingHeight: number;
	readingTop?: number;
	readingBottom?: number;
	/** The 3XL model pane is independent of document translation and hero parallax. */
	fixedStage?: boolean;
	/** A regular, full-width section covers the model at the reading line. */
	modelCovered?: boolean;
	/** On compact layouts the model belongs to its document slot above the panel. */
	documentStage?: boolean;
	callouts?: readonly SpatialSplitRegistration[];
	/** Layout/restoration notifications never resume a manually owned view. */
	scrollIntent: number;
	/** One direct camera leg while the document animates to an anchor. */
	navigation?: { token: number; fromY: number; toY: number; targetId?: string; progress?: number };
	anchors: {
		id: string;
		scrollY: number;
		/** Hold the preceding view until this scroll position, then approach this pose. */
		transitionStart?: number;
		view?: SpatialSectionView;
		/** Stable viewport framing and document reading interval, measured on layout changes. */
		modelFrame?: { left: number; top: number; width: number; height: number };
		top?: number;
		bottom?: number;
	}[];
	modelArea?: HTMLElement;
	modelFrame?: { left: number; top: number; width: number; height: number };
}
/** A docked summary can coexist with a visible product. Use the same section
 * and reading window as the camera, including before its first rendered frame. */
export function hasVisibleSplitModel(frame?: DetailSectionFrame) {
	if (!frame) return false;
	if (frame.fixedStage) return true;
	if (frame.modelCovered) return false;
	const section = frame.anchors.find(anchor => anchor.id === frame.activeId && anchor.id !== 'overview');
	if (!section) return false;
	if (!frame.documentStage) return true;
	const rect = frame.modelFrame ?? section.modelFrame;
	if (!rect) return false;
	const top = frame.readingTop ?? 0;
	const bottom = frame.readingBottom ?? top + frame.readingHeight;
	const centre = rect.top + rect.height / 2;
	return rect.height > 0 && centre >= top && centre <= bottom;
}

export const SPATIAL_SPLIT_CONTEXT = Symbol('spatial-split-section');
export interface SpatialSplitContext {
	register(read: () => SpatialSplitRegistration): () => void;
	activeId(): string | undefined;
	composition(): 'flow' | 'split';
	fallback(): string | undefined;
	assemblyActiveId(): string | undefined;
	inspectionActiveId(): string | undefined;
	presentationOpacity?(id: string): number;
	/** Assembly content and controls share a completion-only fade, independent of pose. */
	assemblyOpacity?(id: string): number;
	/** Neutral section bounds on the shared visual scroll clock, before zoom transforms. */
	sectionBounds?(id: string): { top: number; bottom: number } | undefined;
	elementKey(): string;
	sequence(): { key: string; steps: number; ready: boolean } | undefined;
	refresh(): void;
}
