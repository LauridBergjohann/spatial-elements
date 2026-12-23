import type { SectionDefinition, SectionBackground, SectionBackgroundColor, ContentPageData as PageContentData } from '@page-sections/core';
export type { SectionBackground, SectionBackgroundColor } from '@page-sections/core';
import type { VerifiedSpatialElementAssetManifest } from '../catalog/spatialElementAssets.js';
import type { SpatialElementGeometry } from './spatialElementGeometry.js';
import type {
	BackgroundSettings,
	StageCameraSettings,
	StageInteractionTheme,
	StageModelSettings
} from '../stage/stageTypes.js';
import type {
	StagePanelMinimapOptions,
	StagePanelShape,
	StagePanelTheme
} from '../stage/panelContext.js';

/**
 * Category-card projection created by {@link getSpatialListItems}.
 * Includes the element's assets automatically; pass these items to SpatialCardGridSection or SpatialCarouselSection.
 * Detail-only media and breadcrumbs are omitted. No catalog data belongs in the layout.
 */
export interface SpatialListItem extends Partial<
	Pick<
		SpatialElementData,
		| 'geometry'
		| 'hdr'
		| 'environment'
		| 'environmentOptions'
		| 'background'
		| 'model'
		| 'camera'
		| 'gridView'
		| 'carouselView'
		| 'minimap'
		| 'assetManifest'
		| 'fallbackImage'
		| 'fallbackImageSize'
	>
> {
	/** @internal Runtime-only pose provider installed by a section, never serialized in route data. */
	pose?: import('../catalog/catalogPose.js').CatalogPoseProvider;
	/** Optional full summary projection, sourced from the same document as the DETAIL. */
	summary?: {
		features: SpatialElementFeature[];
		action?: SpatialElementAction;
		/** Optional authored link to an existing element content section. */
		sectionLink?: { href: string; label: string;
			/** Assert that this anchor opens the fully docked content view (3XL: pane header). */
			targetPresentation?: 'dock' };
	};
	actions?: import('@page-sections/core').CardItem['actions'];
	/** Stable optional key when the same element occurs twice within a section. */
	itemKey?: string;
	/** @internal Presentation identity assigned by a section; assets retain element identity. */
	occurrence?: string;
	/** Stable element identity, shared with the detail document. */
	id: string;
	/** Ordinary link to the detail page. */
	href: string;
	/** Optional assertion for a fragment link opening fully docked detail content (3XL: pane header). */
	targetPresentation?: 'dock';
	/** Short label above the title; the helper supplies an empty string when omitted. */
	eyebrow: string;
	/** Visible card title. */
	title: string;
	/** Optional description shown below the card title. */
	description?: string;
	/** Plain-text feature labels for compact card presentation. */
	features: string[];
}

/** Shared CSS-glass controls for regular element sections. */
export interface SpatialSectionTheme {
	tint: string;
	/** Direct tint opacity from zero to one. */
	tintOpacity: number;
	/** CSS backdrop blur radius in pixels. */
	backdropBlur: number;
}

/** CSS-pixel radii for the two layout surface roles. */
export interface SpatialThemeRadii {
	control: number;
	panel: number;
}

/** Opaque section colors, independent of the flat page color and glass materials. */
export interface SpatialSectionBackgrounds {
	standard: string;
	muted: string;
}

/** CSS material used only by the fixed element header and its docked subnavigation. */
export interface SpatialDockedPanelTheme {
	/** Explicit shadow color. When omitted, inherits --ps-shadow-color. */
	shadowColor?: StagePanelTheme['shadowColor'];
	/** Gaussian CSS backdrop blur radius in pixels. */
	backdropBlur: number;
	/** Surface tint, using the same color representation as a stage panel. */
	tint: NonNullable<StagePanelTheme['tint']>;
	/** Direct tint opacity from zero to one. */
	tintOpacity: number;
	/** Normalized shadow intensity from zero to one. */
	shadowIntensity: number;
}

/** Shared visual language supplied by a brand layout to element pages beneath it. */
export interface SpatialTheme {
	/** Optional presentation overrides for the element's HDR backdrop; lighting is unchanged. */
	sceneBackground?: Partial<BackgroundSettings>;
	/** Stable namespace shared by pages and transitions, e.g. `shop`. Not an element ID. */
	id: string;
	/** Human-readable brand name used in accessible labels. */
	name: string;
	/** Opaque CSS/Three.js color behind content and the independently revealed HDR stage. */
	background: string;
	/** Optional for hand-authored legacy themes; createSpatialTheme resolves both roles. */
	radii?: SpatialThemeRadii;
	/** Optional for hand-authored legacy themes; createSpatialTheme supplies both colors. */
	sectionBackgrounds?: SpatialSectionBackgrounds;
	/** Shared minimap appearance; element-specific framing belongs in SpatialElementData.minimap. */
	minimapTheme: SpatialMinimapTheme;
	/** Hover/selection outline appearance. */
	interactionTheme: Partial<StageInteractionTheme>;
	/** Panel corner radius and content padding, in CSS pixels. */
	panelShape: StagePanelShape;
	/** Default panel material. `frosted` uses CSS blur; `glass` also uses GPU refraction. */
	panelTheme: StagePanelTheme;
	/** Appearance of the compact header and tabs shown after scrolling past the hero. */
	dockedPanelTheme: SpatialDockedPanelTheme;
	/** Appearance of ordinary HTML content sections. */
	sectionTheme: SpatialSectionTheme;
	/** Semantic text, action and navigation colors. */
	colors: {
		/** Cards and controls; defaults to ink at 18%. Use transparent to hide. */
		border?: string;
		/** Panels and navigation; defaults to ink at 12%. Use transparent to hide. */
		panelBorder?: string;
		ink: string;
		body: string;
		accent: string;
		onAccent: string;
		tabBackground: string;
	};
}

/** A single line in the spatial-element-summary feature list. */
export interface SpatialElementFeature {
	label: string;
	/** Optional detail anchor or link explaining this feature. */
	href?: string;
	/** Optional short marker displayed before the feature text. */
	marker?: string;
	/** Optional decorative SVG path in a 24 by 24 view box. */
	iconPath?: string;
}

/** Primary conversion action displayed in the element summary panel. */
export interface SpatialElementAction {
	label: string;
	/** Stable behavior identity for shared presentation; never supplies an event handler. */
	semanticId?: string;
	href?: string;
	ariaLabel?: string;
}

/** A breadcrumb link or terminal breadcrumb label. */
export interface SpatialElementBreadcrumb {
	label: string;
	href?: string;
}

/** Media entries rendered in the element rail. */
export type SpatialElementMediaItem =
	| { id: string; kind: 'minimap'; label: string }
	/** @deprecated A drawing needs a real source. Use kind: 'image' instead. */
	| { id: string; kind: 'drawing'; label: string }
	| {
		id: string; kind: 'image'; label: string; src: string; alt: string;
		/** Responsive candidates and slot sizes for the full gallery view. */
		srcset?: string;
		sizes?: string;
		/** Smaller image for the media selector. */
		thumbnail?: string;
		/** Image framing in the selector and stage. Defaults to contain. */
		fit?: 'contain' | 'cover';
	}
	| {
		id: string; kind: 'video'; label: string; src: string; poster?: string;
		/** Optional WebVTT caption tracks. Native controls remain available. */
		captions?: { src: string; language: string; label: string; default?: boolean }[];
	}
	| { id: string; kind: 'youtube'; label: string; videoId: string; poster?: string };

/** Optional CSS presentation for a regular HTML element section. */
export interface SpatialElementSectionStyle {
	/** Overrides the brand section tint. */
	tint?: string;
	/** Overrides the brand section tint opacity from zero to one. */
	tintOpacity?: number;
	/** Overrides the brand section backdrop blur radius in pixels. */
	backdropBlur?: number;
	textColor?: string;
	/** CSS max-width such as `920px`, `72rem`, or `100%`. */
	width?: string;
}

/** Metadata supplied to a composable spatial-element `Section`. */
export interface SpatialElementSectionDefinition extends Omit<SectionDefinition, 'style'> {
	id: string;
	title: string;
	/** Optional visible heading, separate from the navigation/accessibility title. */
	headline?: string;
	/** Semantic section background; legacy style remains available during migration. */
	background?: SectionBackground;
	style?: SpatialElementSectionStyle;
}

/** Minimal section metadata consumed by generated element navigation. */
export type SpatialElementSectionNavigationItem = Pick<
	SpatialElementSectionDefinition,
	'id' | 'title' | 'headingLevel'
>;

/**
 * Serializable element content AND its 3D presentation. Supply the same source data to
 * getSpatialListItems on a category page and SpatialElementPage on the detail page.
 * Only id, title, geometry and hdr are required. Layout-wide appearance belongs in SpatialTheme.
 */
export interface SpatialElementData {
	/** Optional authored scene for the detail view. */
	environment?: import('./spatialHero.js').SpatialEnvironment;
	/** Placement and visibility of the authored scene. */
	environmentOptions?: import('./spatialHero.js').SpatialEnvironmentOptions;
	/** Optional cumulative model states, controlled from the detail summary. */
	modelSequence?: import('../stage/ModelSequenceController.js').SpatialModelSequence;
	/** Stable element identity within the shell's theme namespace; also used by findSpatialElement. */
	id: string;
	/** Optional identity assertion. When supplied, must match the enclosing theme.id. */
	brandId?: string;
	/** Document title. Defaults to title. */
	pageTitle?: string;
	/** Short category/series label displayed above the title. Defaults to an empty string. */
	eyebrow?: string;
	/** Visible element name. */
	title: string;
	/** Optional description used by the category card. */
	description?: string;
	/** Summary bullets. Defaults to an empty list. */
	features?: SpatialElementFeature[];
	/** Optional primary action; omitted actions render no button. */
	action?: SpatialElementAction;
	/** Required Low/High model sources. Identical URLs share one load; both exports must share coordinates. */
	geometry: SpatialElementGeometry;
	/** Detail lighting and background HDR. Category lighting is explicitly set on ContentPage.hdr. */
	hdr: string;
	/** HDR background blur/tint. Does not change the theme's flat page background or model lighting. */
	background?: BackgroundSettings;
	/** Imported model pose, excluded meshes and material replacements. Rotations are in radians. */
	model?: StageModelSettings;
	/** Initial orbit in degrees and optional fit controls. Distance is fitted automatically. */
	camera?: StageCameraSettings;
	/** Independent CardGrid model pose. Omitted values use the detail camera orbit and scale 1. */
	gridView?: SpatialCollectionPose;
	/** Independent Carousel model pose. Ground placement is fitted after applying this pose. */
	carouselView?: SpatialCollectionPose;
	/** Advanced verified resource manifest. Omit for the normal GLB/LOD workflow. */
	assetManifest?: VerifiedSpatialElementAssetManifest;
	/** Poster URL displayed during loading, without JavaScript, or when WebGPU is unavailable. */
	fallbackImage?: string;
	/** Actual poster pixel dimensions [width, height], not physical model dimensions. */
	fallbackImageSize?: readonly [number, number];
	/** Navigation trail. Entries without href are plain text; defaults to an empty list. */
	breadcrumbs?: SpatialElementBreadcrumb[];
	/** Media rail entries. Defaults to one interactive 3D minimap; [] hides the rail's entries. */
	media?: SpatialElementMediaItem[];
	/** Element-specific minimap fit/hover/docked pose. Colors come from the theme. */
	minimap?: Omit<StagePanelMinimapOptions, keyof SpatialMinimapTheme>;
}

/** Model orientation and relative fit for one collection view; does not change the detail camera. */
export interface SpatialCollectionPose {
	/** Horizontal orbit in degrees. Zero uses the imported model's front view. */
	azimuth?: number;
	/** Vertical orbit in degrees. Zero keeps the model upright on the carousel floor. */
	elevation?: number;
	/** Positive multiplier of the automatically fitted model size; defaults to 1. */
	scale?: number;
}

/** Brand-wide minimap appearance; framing and model pose remain spatial-element-specific. */
export type SpatialMinimapTheme = Pick<
	StagePanelMinimapOptions,
	| 'expandedHeight'
	| 'overlayColor'
	| 'overlayOpacity'
	| 'overlayBlur'
	| 'contextColor'
	| 'contextOpacity'
	| 'viewportColor'
>;

/** Category/content page metadata; only title is required. */
export interface ContentPageData extends PageContentData {
	/** Browser document title; defaults to title. */
	pageTitle?: string;
	title: string;
	eyebrow?: string;
	intro?: string;
	breadcrumbs?: SpatialElementBreadcrumb[];
}
