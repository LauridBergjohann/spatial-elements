import type { SpatialScene } from './spatialContent.js';
import type { SpatialElementSectionDefinition, SpatialListItem } from './types.js';
import type { SpatialElementAssetResource } from '../catalog/spatialElementAssets.js';

export type SpatialHeroVector = readonly [number, number, number];
/** A logical DOM rectangle in a live hero. Local +X is right, +Y up, +Z faces the viewer. */
export interface SpatialSurfaceOptions {
	id: string;
	/** Use the positioned parent and resolution aspect ratio in the hero backdrop, without a mesh. */
	projection?: 'world' | 'backdrop';
	/** Show this surface with author-provided CSS positioning on the hero poster before WebGPU is ready. */
	poster?: boolean;
	/** Mesh name, or a material for unnamed glTF primitives. Scope repeated names with placementId. */
	target?: string | { material: string };
	placementId?: string;
	/** Left, top, width and height as fractions of the display. */
	region?: readonly [number, number, number, number];
	/** Offset from the region centre, placement origin or world origin, respectively. */
	position?: SpatialHeroVector;
	/** Local XYZ Euler angles in radians. */
	rotation?: SpatialHeroVector;
	/** Physical dimensions. Defaults to the target region. Required in world space without a target. */
	size?: readonly [number, number];
	resolution: readonly [number, number];
	visible?: boolean;
	opacity?: number;
	interactive?: boolean;
	/** Hide the surface below this projected width in CSS pixels. */
	minWidth?: number;
}

export interface SpatialSurfaceBinding {
	element: HTMLElement;
	options: SpatialSurfaceOptions;
	/** Column-major transform from logical CSS pixels to world space. */
	worldMatrix?: readonly number[];
}
/** Positions use the authored model units; rotations are radians. */
export interface SpatialHeroPose {
	position?: SpatialHeroVector;
	rotation?: SpatialHeroVector;
	scale?: number | SpatialHeroVector;
}
export interface SpatialHeroHeight {
	/** Fraction of the small viewport height, greater than zero and at most one. */
	viewportFraction?: number;
	/** Optional positive upper bound in CSS pixels. */
	maxPx?: number;
}
export interface SpatialGroundProjection {
	/** Lens height above Y = 0, in scene units. */
	captureHeight: number;
	/** Radius of the projected environment in the same units. */
	radius: number;
	/** Optional distance from the capture origin to upright walls. In scene units. */
	wallRadius?: number;
	/** Cube face resolution. Defaults to 512. */
	resolution?: 512 | 1024;
}
export interface SpatialHeroCamera {
	/** Optional limits relative to the authored shot. Omit angular limits
	 * for continuous rotation on both axes. Angles in degrees, zoom as a factor,
	 * pan as a fraction of the frame. Set on the primary camera. */
	orbit?: false | {
		yaw?: number;
		pitch?: number;
		maxZoom?: number;
		pan?: number;
		previewYaw?: number;
		previewPitch?: number;
	};
	/** Scene card distance relative to the hero target distance. Values below 1 move closer.
	 * Omit for the default pullback. Interpolates to 1 during the live hero flight. */
	previewDistance?: number;
	/** Shift the card crop down by a fraction of its height. Defaults to zero. */
	previewShift?: number;
	/** Orbit multiplier for the card camera. Blends back to parallax during the hero flight. */
	previewParallax?: number;
	/** Pixels per CSS pixel including pointer and orientation motion (1–2, default 1). Set on the primary camera.
	 * The renderer caps the total pixel count and keeps previews and flights at their normal budget. */
	renderScale?: number;
	/** Reduce pointer and device travel near a photographic capture point. */
	parallax?: number;
	/** Device tilt multiplier on the open hero. Defaults to parallax. Zero disables tilt. */
	sensorParallax?: number;
	/** Widen the field of view on narrower crops to retain the authored framing. */
	minAspect?: number;
	position: SpatialHeroVector;
	target: SpatialHeroVector;
	fov?: number;
}
/** Independent overrides of the same room. Light lists replace the whole list, including []. */
export interface SpatialEnvironmentVariant {
	intensity?: number;
	exposure?: number;
	backgroundIntensity?: number;
	lights?: SpatialEnvironment['lights'];
	/** Linear multipliers for named, baked room materials. RGB is specified in sRGB. */
	roomMaterials?: Readonly<Record<string, { color: string; intensity?: number }>>;
	/** Enable local lamps defined on product placements. */
	taskLights?: boolean;
	/** @deprecated Retained for compatibility. Silhouettes adapt to local contrast. */
	outlineKeyline?: boolean;
	surface?: {
		color?: string;
		roughness?: number;
		/** Multiplier for the HDR reflected by this surface. */
		reflectionIntensity?: number;
		bakedLight?: Partial<SpatialSurfaceLight>;
	};
}

/** Re-light one shared, linear RGBA surface texture. R is diffuse irradiance,
 * G is local illumination, B segments the overlay, inverse alpha is its coverage. */
export interface SpatialSurfaceLight {
	lightColor: string;
	overlayColor: string;
	segmented?: boolean;
	/** Height of a parallel light plane reflected in a flat floor. Zero disables the reflection. */
	reflectionHeight?: number;
	/** Tint of reflected wall light. The perimeter of B stores a soft light profile
	 * along each wall. Requires a flat floor and a positive reflection height. */
	wallReflection?: string;
}

/** A reusable environment, independent of the interactive elements. */
export interface SpatialEnvironment {
	/** Expand unowned room geometry around the world origin to contain the camera orbit. */
	fit?: 'camera-orbit';
	/** Clearance beyond the near plane, in world units. */
	padding?: number;
	/** Optional inner wall radius for irregular shells. Defaults to the nearest X/Z bound. */
	roomRadius?: number;
	/** Uses the resolved PageShell mode. Only a missing dark variant applies legacy dimming. */
	themes?: Partial<Record<'light' | 'dark', SpatialEnvironmentVariant>>;
	roomMaterials?: SpatialEnvironmentVariant['roomMaterials'];
	taskLights?: boolean;
	/** @deprecated Retained for compatibility. Silhouettes adapt to local contrast. */
	outlineKeyline?: boolean;
	hdr?: string;
	intensity?: number;
	rotation?: number;
	/** Local image, or use the HDR panorama as the visible background. */
	background?: string | 'hdr';
	backgroundBlur?: number;
	/** Linear brightness of the visible backdrop, independent of lighting. */
	backgroundIntensity?: number;
	/** Project the visible HDR onto a sphere. Height above the origin and radius use scene units. */
	panoramaProjection?: { height: number; radius: number };
	/** Dark theme multiplier for image-based and directional lighting. */
	darkLightIntensity?: number;
	/** Multiplier for the backdrop and support in a dark Page Sections theme. */
	darkBackgroundIntensity?: number;
	/** Keep products sharp, blur the distant floor and unowned architecture.
	 * Near/far are view distances. Radius is a fraction of the shorter viewport side. */
	depthOfField?: {
		near: number;
		far: number;
		radius: number;
		/** Minimum long edge of the blurred room capture in cards (pixels, capped at 384). */
		previewResolution?: number;
	};
	/** Project the panorama onto a floor at Y = 0 instead of using a solid surface. */
	groundProjection?: SpatialGroundProjection;
	exposure?: number;
	lights?: readonly {
		position: SpatialHeroVector;
		color?: string;
		intensity?: number;
		castShadow?: boolean;
	}[];
	objects?: readonly (SpatialHeroPose & {
		resource: SpatialElementAssetResource;
		/** A complete baked colour pass. Skip dynamic BRDF and shadows for static opaque props. */
		baked?: boolean;
		/** Linear irradiance for standard materials with a separate UV set. GLB orientation. */
		lightMap?: { texture: string; channel?: 0 | 1 | 2 | 3; intensity?: number };
		/** Render architecture in the depth-of-field pass, independently of a fading
		 * tabletop. Defaults to room for unowned floor props and support otherwise. */
		layer?: 'room' | 'support';
		/** Optional accessory owner. Only this product keeps the object on detail. */
		spatialElementId?: string;
		castShadow?: boolean;
		receiveShadow?: boolean;
	})[];
	/** Lightweight real geometry for a tabletop or ground plane. */
	surface?: {
		/** A floor stays visible at eye level and uses room-scale shadows. Defaults to tabletop. */
		kind?: 'tabletop' | 'floor';
		/** RGBA contact shadows for static product poses. Defaults to one row. */
		shadowAtlas?: {
			texture: string;
			columns: number;
			/** Two equally sized rows, with light contacts above dark contacts. */
			themeRows?: boolean;
		};
		size: readonly [number, number];
		/** A solid slab below the specified top. All lengths are scene units. */
		thickness?: number;
		bevel?: number;
		edgeLayers?: number;
		inset?: { margin: number; color: string };
		position?: SpatialHeroVector;
		/** In-plane rotation in radians, applied to all material layers together. */
		rotation?: number;
		color?: string;
		texture?: string;
		/** Interpret texture as a shared light and overlay mask instead of sRGB. */
		bakedLight?: SpatialSurfaceLight;
		reflectionIntensity?: number;
		/** Lower-resolution equivalents only used while a scene is a card.
		 * Missing previews fall back to the full map. */
		previewMaps?: { texture?: string; normalMap?: string; roughnessMap?: string };
		/** Tiled, neutral grey detail map applied over the base colour. */
		detailMap?: { texture: string; size: number };
		textureRepeat?: readonly [number, number];
		/** Tangent-space OpenGL normal texture and uniform relief strength. */
		normalMap?: string;
		normalScale?: number;
		/** Linear green channel, multiplied by roughness. */
		roughnessMap?: string;
		roughness?: number;
		/** Use the visible HDR panorama for surface lighting at this intensity. */
		panoramaIntensity?: number;
	};
}
export interface SpatialImageTransition {
	/** Stable destination element ID, without the fragment marker. */
	target: string;
	mediaId: string;
	type: 'shared-image';
}
export interface SpatialPlacement extends SpatialHeroPose {
	/** Map a projected print to a document image independent of its URL. */
	transition?: SpatialImageTransition;
	/** A small emissive fixture in normalized model space. Range is in world units. */
	taskLight?: {
		position: SpatialHeroVector;
		size: SpatialHeroVector;
		/** Local direction of the centre of the beam. Defaults to straight down. */
		direction?: SpatialHeroVector;
		color: string;
		intensity: number;
		range: number;
	};
	/** Align the lowest vertex to the placement's Y coordinate after rotation. */
	restOnSurface?: boolean;
	/** Optional individual foot pads [x, z, diameter] in model-frame units. */
	contacts?: readonly (readonly [number, number, number])[];
	/** Zero-based tile, width and depth in model units and world-aligned X/Z offset.
	 * Overrides contact pads when the shared atlas is available. */
	shadowTile?: { /** Model yaw at bake time, in radians. */ bakedYaw?: number; index: number; size: number; offset: readonly [number, number] };
	/** Explicit composition for portrait viewports, preserving physical scale. */
	portrait?: SpatialHeroPose;
}
/** Visibility policies are independent of environment lighting. */
export interface SpatialEnvironmentOptions {
	/** Product pose in the authored world, before detail normalization. */
	placement?: SpatialPlacement;
	/** Hide supports near grazing angles by default. */
	surfaceVisibility?: 'auto' | 'always' | 'hidden';
	/** Fade the visible room with the support at low viewing angles, keeping product lighting. */
	fadeBackgroundWithSurface?: boolean;
	/** Retain a softly blurred room below the product instead of a solid colour. */
	softBackgroundBelow?: boolean;
	/** Appearance from the first split section onwards. Defaults to keep. */
	splitSections?: 'keep' | 'background' | 'isolate';
}
export interface SpatialDetailEnvironment {
	/** Opt into the same environment renderer as SpatialHeroSection. */
	environment?: SpatialEnvironment;
	environmentOptions?: SpatialEnvironmentOptions;
}
export interface SpatialHeroElement extends SpatialPlacement {
	placementId?: string;
	element: SpatialListItem;
	/** Inherit the object URL, override it, or use null or '' for decoration. */
	href?: string | null;
	/** Link and tooltip text. Blank labels use the object title. */
	label?: string;
}
/** A missing link still participates in depth tests and lighting. */
export function resolveHeroLink({ element, href, label }: SpatialHeroElement) {
	const target = href === undefined ? element.href : href;
	if (!target) return;
	return { href: target, label: label?.trim() || element.title, detail: target === element.href };
}

export function heroScanEnabled({ elements, highlight }: Pick<SpatialHeroScene, 'elements' | 'highlight'>) {
	return !!highlight && elements.some(resolveHeroLink);
}

export interface SpatialHeroHighlightOptions {
	/** Run once after the first visible frame. Defaults to true. */
	autoStart?: boolean;
	/** Show the replay control in the open hero. Defaults to true. */
	button?: boolean;
	/** Bottom corner of the replay button. Defaults to bottom-left. */
	buttonPosition?: 'bottom-left' | 'bottom-right';
	/** Tooltip and accessible label for the replay control. */
	label?: string;
}
export interface SpatialHeroScene {
	/** Explicit composition identity. Omit for standalone heroes. */
	sceneId?: string;
	/** Opt into a brief outline sweep on interactive models and surfaces. */
	highlight?: boolean | SpatialHeroHighlightOptions;
	environment: SpatialEnvironment;
	elements: readonly SpatialHeroElement[];
	camera: SpatialHeroCamera;
	portraitCamera?: SpatialHeroCamera;
	/** Optional subtle camera movement; ignored with reduced motion. */
	compactCamera?: SpatialHeroCamera;
}
export interface SpatialHeroScrollHeader {
	/** Keep the compact title pinned. Set false to collapse past it and pin the site navigation instead. */
	sticky?: boolean;
	height?: number;
	backToTopLabel?: string;
}
export type SpatialHeroContentAlignment = 'left' | 'center' | 'right';
export type SpatialHeroContentVerticalAlignment = 'top' | 'center' | 'bottom';

/** Responsive layout never shortens readable copy. Pixel limits apply to the open hero. */
export interface SpatialHeroLayout {
	mode?: 'auto' | 'split' | 'stacked' | 'overlay';
	/** Stack below this width (840 by default). */
	stackBelow?: number;
	/** Also stack on taller viewports, independently of width. */
	stackPortrait?: boolean;
	maxHeight?: 'viewport' | number;
	gap?: 'sm' | 'md' | 'lg' | number;
	reserveControls?: boolean;
	/** Preferred width / height of the area below the copy. */
	sceneAspectRatio?: number;
	minSceneHeight?: number;
	maxSceneHeight?: number;
	/** Vertical bounds in the authored camera frame. Crop unused space above the subject. */
	subject?: { top: number; bottom: number; minHeight?: number };
}

export function heroLayoutMode(layout: SpatialHeroLayout, width: number, viewport: number) {
	if (layout.mode && layout.mode !== 'auto') return layout.mode;
	return width < (layout.stackBelow ?? 840) || (layout.stackPortrait && width <= viewport) ? 'stacked' : 'split';
}

export function fitHeroLayout(layout: SpatialHeroLayout, box: {
	width: number; viewport: number; preferred: number; copyEnd: number; controls: number;
}) {
	const { width, viewport, preferred, copyEnd } = box;
	const mode = heroLayoutMode(layout, width, viewport);
	const gap = typeof layout.gap === 'number' ? Math.max(0, layout.gap) :
		({ sm: 12, md: 24, lg: 40 })[layout.gap ?? 'md'];
	const limit = Math.min(viewport, typeof layout.maxHeight === 'number' ? layout.maxHeight : Infinity);
	const safe = layout.reserveControls === false ? 0 : box.controls;
	const subject = mode === 'stacked' && layout.subject;
	let height = Math.min(preferred, limit);
	let shift = 0, scale = 1;
	if (subject && subject.top >= 0 && subject.bottom > subject.top && subject.bottom <= 1) {
		// Preserve the lower edge when only the unused upper band needs trimming.
		// A shorter viewport can also shrink the projected subject uniformly.
		const room = Math.max(1, limit - copyEnd - gap);
		const reference = Math.min(preferred, room / (1 - subject.top),
			Math.max(1, room - safe) / (subject.bottom - subject.top));
		const tail = Math.max(safe, reference * (1 - subject.bottom));
		const fitted = copyEnd + gap + (subject.bottom - subject.top) * reference + tail;
		height = Math.max(Math.min(height, subject.minHeight ?? 0), fitted);
		scale = reference / height;
		shift = (reference * (subject.bottom - 0.5) + tail) / height - 0.5;
	} else if (mode === 'stacked') {
		const min = Math.max(0, layout.minSceneHeight ?? 160);
		const ideal = Math.min(layout.maxSceneHeight ?? Infinity, width / Math.max(0.01, layout.sceneAspectRatio ?? 1.6));
		height = Math.max(copyEnd + gap + min + safe, Math.min(limit, copyEnd + gap + ideal + safe));
	} else {
		height = Math.max(height, copyEnd + safe);
	}
	return { mode, height, shift, scale, sceneHeight: Math.max(0, height - copyEnd - gap - safe) };
}

export interface SpatialHeroSectionOptions extends SpatialHeroScene {
	/** Local hero destinations for placement, menu and ordinary links. Hover or focus prepares the matching scene. */
	preloadScenes?: readonly SpatialScene[];
	section: SpatialElementSectionDefinition;
	title?: string;
	eyebrow?: string;
	description?: string;
	/** Align the open text block, text and actions. Either axis opts into block layout.
	 * An omitted axis centres the block. Omit both to keep the original high title. */
	contentAlignment?: SpatialHeroContentAlignment;
	/** Position the entire block between the navigation and the bottom controls. */
	contentVerticalAlignment?: SpatialHeroContentVerticalAlignment;
	height?: string | SpatialHeroHeight;
	/** Opt into automatic fitting of the open hero. */
	layout?: SpatialHeroLayout;
	/** Keep the enclosing page's breadcrumb trail over the open hero. */
	showBreadcrumbs?: boolean;
	/** Shade and text contrast. Auto follows the shell color scheme. Defaults to dark. */
	overlayTone?: 'dark' | 'light' | 'auto';
	/** Keep the accessible heading but show it visually only in the compact header. */
	titleVisibility?: 'always' | 'compact';
	/** Omit the open hero's gradient without affecting the compact header. */
	overlay?: 'gradient' | 'none';
	scrollHeader?: boolean | SpatialHeroScrollHeader;
	fallbackImage: string;
	/** Alternative composition for the static portrait fallback. */
	portraitFallbackImage?: string;
	/** Optional dark posters for the same hero shot, before the first live frame. */
	darkFallbackImage?: string;
	darkPortraitFallbackImage?: string;
	scrollIndicatorLabel?: string;
}

const defaultCompactHeight = 66;

export function spatialHeroCompactHeight(value = defaultCompactHeight) {
	return Number.isFinite(value) ? Math.max(48, value) : defaultCompactHeight;
}

/** Resolve in CSS before hydration, including the space occupied by the overlaid navigation. */
export function spatialHeroHeightCSS(
	height: SpatialHeroSectionOptions['height'],
	compact = defaultCompactHeight
) {
	const minimum = spatialHeroCompactHeight(compact);
	if (typeof height === 'string' && height.trim()) return `max(${minimum}px, ${height})`;
	const { viewportFraction = 1, maxPx = 0 } = typeof height === 'object' && height ? height : {};
	const size = viewportFraction > 0 && viewportFraction <= 1 ? viewportFraction : 1;
	const limit = maxPx > 0 && Number.isFinite(maxPx) ? `, ${maxPx}px` : '';
	return `max(${minimum}px, min(${size * 100}svh${limit}))`;
}

/** Stable document range. The visual height never feeds back into the scroll distance. */
export function sampleSpatialHero(
	scroll: number,
	height: number,
	compactHeight = defaultCompactHeight
) {
	const compact = spatialHeroCompactHeight(compactHeight);
	height = Number.isFinite(height) ? Math.max(compact, height) : compact;
	const distance = height - compact;
	const progress = distance > 0 ? Math.max(0, Math.min(1, (scroll || 0) / distance)) : 1;
	return {
		progress,
		height: height - distance * progress,
		contentOpacity: Math.max(0, 1 - progress * 2.5)
	};
}

/** Resolve only explicitly connected local scenes. A placement pointing
 * back to this page makes the destination the closing end of the dissolve. */
export function linkedHero(
	source: SpatialHeroScene,
	destinations: readonly SpatialScene[] | undefined,
	from: URL,
	to: URL
) {
	if (!destinations?.length || to.hash || from.origin !== to.origin || from.pathname === to.pathname) return;
	const matches = (href: string | null | undefined, base: URL, page: URL) => {
		if (!href || !URL.canParse(href, base)) return false;
		const url = new URL(href, base);
		return !url.hash && url.origin === page.origin && url.pathname === page.pathname;
	};
	const scene = destinations.find(item => matches(item.href, from, to));
	if (!scene || scene.id === source.sceneId) return;
	const shared = source.elements.filter(item =>
		scene.placements.some(placement => placement.object.id === item.element.id));
	const outgoing = shared.find(item => matches(item.href, from, to));
	const returning = scene.placements.find(item => matches(item.href, to, from) &&
		shared.some(candidate => candidate.element.id === item.object.id));
	const id = outgoing?.element.id ?? returning?.object.id ?? shared[0]?.element.id;
	if (id) return { scene, id, inward: !outgoing && !!returning };
}

/** Runtime registration contains only DOM and authoring data, never a renderer. */
export interface SpatialHeroRegistration {
	canvas: HTMLCanvasElement;
	surfaces?: { entries: Map<string, SpatialSurfaceBinding>; revision: number };
	/** A preview shares world resources but does not bind product interaction. */
	preview?: { occurrence: string; hitArea: HTMLElement };
	read(): SpatialHeroScene;
	destinations?(): readonly SpatialScene[] | undefined;
	frame(): {
		width: number;
		height: number;
		contentTop?: number;
		/** Positive shifts move the product composition up, leaving space for copy. */
		shift?: number;
		portraitMix?: number;
		/** Ratio of the authored to visible vertical field, in tangent space. */
		viewScale?: number;
		previewWeight?: number;
		flight?: boolean;
		progress: number;
		reducedMotion: boolean;
	};
	/** Mount model links only for the live scene, then sync their projected positions. */
	onReady(ready: boolean, syncLinks?: () => void): void;
	/** The scene binds these controls only while its canvas is attached. */
	onHighlightControls?(controls?: {
		present(): void;
		play(): void;
		focus(index?: number): void;
		cancel(): void;
	}): void;
	onHover(index: number | undefined): void;
}
