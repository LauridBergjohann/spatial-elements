import type { SpatialInspectionDefinition, SpatialInspectionSession, SpatialInspectionContentState } from '@spatial-elements/core/spatial-element/spatialInspection';
import type { Snippet } from 'svelte';
import type {
	SpatialSplitRegistration,
	SpatialSectionView,
	SpatialSectionCallout,
	SpatialAssemblyContentState
} from '@spatial-elements/core/spatial-element/spatialSplitSection';
export interface SpatialSectionFrameProps {
	/** Stable lowercase anchor, unique within this SpatialElementPage. */
	id: string;
	/** Accessible section name and navigation label. */
	title: string;
	/** Panel side in two-column flow layouts. Defaults to right; compact and 3XL layouts keep their document order. */
	contentSide?: 'left' | 'right';
	/** Only level 2 appears in the detail submenu. Match the heading in children. */
	headingLevel?: 2 | 3 | 4 | 5 | 6;
	view: SpatialSectionView;
	/** Optional model-to-heading connector. Active panel emphasis remains when omitted. */
	callout?: SpatialSectionCallout;
	/** Internal local sequence state, interpreted by the central page controller. */
	assembly?: SpatialSplitRegistration['assembly'];
	/** Internal inspection session, leased by the central stage. */
	inspection?: SpatialInspectionSession;
	/** Interactive siblings of the decorative model placeholder. */
	controls?: Snippet;
	/** Unrestricted HTML/Svelte content, kept in normal document flow. */
	children: Snippet;
}
export type SpatialFeatureSectionProps = Omit<SpatialSectionFrameProps, 'assembly' | 'inspection' | 'controls'>;
export interface SpatialAssemblySectionProps extends Omit<
	SpatialSectionFrameProps,
	'children' | 'assembly' | 'inspection' | 'controls' | 'callout'
> {
	/** Optional per-instance assembly steps and inspection surfaces in the model's canonical frame. */
	parts?: SpatialInspectionDefinition;
	/** Unrestricted content receives the remembered step and current availability. */
	children: Snippet<[SpatialAssemblyContentState]>;
}

export interface SpatialInspectionSectionProps extends Omit<SpatialSectionFrameProps, 'children' | 'assembly' | 'inspection' | 'controls' | 'callout'> {
 inspection: SpatialInspectionDefinition;
 children: Snippet<[SpatialInspectionContentState]>;
}
