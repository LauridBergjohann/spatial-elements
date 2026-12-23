import { CatalogGeometryFade } from './CatalogGeometryFade.js';
import { CarouselDeviceCamera, projectCarousel } from './CarouselDeviceCamera.js';
import { carouselRenderClip } from './carouselRenderClip.js';
import { isCatalogActivationFocus } from './catalogActivationFocus.js';
import { isDeviceOrientationPaused, getListDeviceYaw, getListDevicePitch, getListDeviceRoll, subscribeListDeviceYaw } from './listDeviceOrientation.js';
import { CardPointerMotion, cardProximity, ScenePointerEntry, setCardProximity } from './cardProximity.js';
import { cardAngles, cardMotionFit, extendCardSupport } from './cardModelFit.js';
import { CardTurn } from './CardTurn.js';
import { cardRotation } from '../stage/spatialDrag.js';
import { createStagedDetailGeometry } from './stagedDetailGeometry.js';
import { createStagedDockGeometry, type StagedDockTargetOptions } from './stagedDockGeometry.js';
import { sourceDomProjectiveMatrix } from './SourceDomMotion.js';
import { withRendererState } from '../stage/rendererState.js';
import { resolveDetailLayout, type LayoutRect } from '../spatial-element/responsiveLayout.js';
import { CatalogDepthBlur, type BlurRect } from './CatalogDepthBlur.js';
import { CatalogModelOutline } from './CatalogModelOutline.js';
import { DEFAULT_INTERACTION_THEME } from '../stage/stageConstants.js';
import type { StageInteractionTheme } from '../stage/stageTypes.js';
import { recordCarouselPanel } from './carouselPanelProjection.js';
import type { SpatialElementProjection } from './SpatialGeometryCapture.js';
import { prepareSpatialElementFrame } from '../stage/spatialElementFrame.js';
import type { SpatialElementRefinement } from '../stage/SpatialElementRefinement.js';
import { resolveSpatialElementLodPair } from './spatialElementLodPair.js';
import * as THREE from 'three/webgpu';
import { lightPreviewMaterial } from '../stage/modelLighting.js';
import type { SpatialListItem } from '../spatial-element/types.js';
import { getSpatialElementScene, hasSpatialElementScene, type SpatialElementScene } from '../spatial-element/spatialElementScene.js';
import { getStageVisualScrollPosition } from '../stage/scrollFrame.js';
import {
	getCameraOrbitQuaternion,
	setPanelLocalPerspectiveMatrix
} from '../stage/stageMath.js';
import {
	applyModelMaterialOverrides,
	centerAndScale,
	getMeshBounds,
	getMeshBoundsPoints,
	getMeshMaterials,
	isMesh
} from '../stage/stageSceneUtils.js';
import { SpatialElementAssetManager, type SpatialElementAssetInstance } from './assets/SpatialElementAssetManager.js';
import { getSpatialElementEntityKey } from './spatialElementAssets.js';
import { applyCatalogMaterialOpacity, captureCatalogMaterialOpacity } from './catalogPresentation.js';
import { CATALOG_POSE_CHANGED, CAROUSEL_MODEL_SIZE, type CatalogPoseProvider } from './catalogPose.js';
import { getProjectiveCssMatrix3d, type CssProjectionQuad } from '../stage/cssProjection.js';
import { CarouselGlassCompositor } from './CarouselGlassCompositor.js';
import { CarouselGround } from './CarouselGround.js';
import { CarouselSectionSurfaces } from './CarouselSectionSurfaces.js';
import { carouselProximity } from './carouselProximity.js';
import { carouselSupport } from './carouselSupport.js';
import type { CatalogWarmOutputContext } from './CatalogWarmOutputContext.js';

interface Rect {
	left: number;
	top: number;
	width: number;
	height: number;
}

interface CatalogActor {
	key: string;
	brandId: string;
	spatialElementId: string;
	occurrence?: string;
	pose?: CatalogPoseProvider;
	clip?: Rect;
	band?: 'front' | 'rear';
	stage: SpatialElementScene;
	instance: SpatialElementAssetInstance;
	model: THREE.Group;
	/** Canonical import frame; interaction transforms live on ancestors, never in this descriptor. */
	detailFrame: THREE.Matrix4;
	detailBounds: THREE.Box3;
	/** Actual included Low bounds, before catalog placement; declared pair bounds can be larger. */
	detailLowBounds: THREE.Box3;
	detailLowBoundsPoints: THREE.Vector3[];
	root: THREE.Group;
	tilt: THREE.Group;
	view: THREE.Group;
	viewOrientation: THREE.Quaternion;
	presentationScale: number;
	radius: number;
	hitCorners: THREE.Vector3[];
	fitCorners: THREE.Vector3[];
	supportPoints: THREE.Vector3[];
	cardScale: number;
	entry: ScenePointerEntry;
	turn?: CardTurn;
	drag?: ReturnType<typeof cardRotation>;
	cardSupport?: THREE.Vector3;
	hover: number;
	blur?: number;
	/** Fade the resolved silhouette, preserving authored material depth and alpha. */
	carouselOpacity?: number;
	renderRect?: BlurRect;
	referencePoint: THREE.Vector3;
	overrides: Set<THREE.Material>;
	materials: ReturnType<typeof captureCatalogMaterialOpacity>;
	card?: HTMLElement;
	slot?: HTMLElement;
	cardRect?: Rect;
	slotRect?: Rect;
	/** Allowed carousel render area; translated with scroll without per-frame DOM reads. */
	sectionRect?: Rect;
	hitTarget?: HTMLElement;
	summaryPanel?: HTMLElement;
	summarySize?: { width: number; height: number };
	summaryOrigin?: { x: number; y: number };
	scrollX: number;
	scrollY: number;
	rotationX: number;
	rotationY: number;
	deviceYaw: number;
	devicePitch: number;
	deviceRoll: number;
	lift: number;
	rendered: boolean;
}

interface Handoff {
	sourceEnvironmentIntensity: number;
	sourceEnvironment: THREE.Texture | null;
	high?: THREE.Object3D;
	blend?: SpatialElementRefinement;
	blendProgress?: number;
	highEnvironment?: THREE.Texture;
	actor: CatalogActor;
	sourceClip: THREE.Matrix4;
	sourceModel: THREE.Matrix4;
	sourceCamera: THREE.Matrix4;
	target?: {
		camera: THREE.PerspectiveCamera;
		model: THREE.Object3D;
		progress: number;
		environmentIntensity?: number;
	};
}

/** Removes irrelevant homogeneous scale so the reference point follows a continuous screen path. */
export function normalizeSpatialElementClipMatrix(matrix: THREE.Matrix4, point: THREE.Vector3) {
	const clip = new THREE.Vector4(point.x, point.y, point.z, 1).applyMatrix4(matrix);
	if (clip.w > 0.000001) matrix.multiplyScalar(1 / clip.w);
	return matrix;
}

/** Factor camera-relative rotation out of clip space before interpolating framing.
 * Interpolating complete MVP matrices collapses opposite rotations into a flat image.
 * Residual matrices retain authored shear and exact endpoint projections.
 */
export function getSpatialElementHandoffProjection(
	sourceClip: THREE.Matrix4,
	targetClip: THREE.Matrix4,
	progress: number,
	modelWorld: THREE.Matrix4,
	cameraWorld: THREE.Matrix4,
	poses: {
		sourceModel: THREE.Matrix4;
		sourceCamera: THREE.Matrix4;
		targetModel: THREE.Matrix4;
		targetCamera: THREE.Matrix4;
		reference?: THREE.Vector3;
	},
	target = new THREE.Matrix4()
) {
	const t = THREE.MathUtils.clamp(progress, 0, 1);
	const rotation = (model: THREE.Matrix4, camera: THREE.Matrix4) => {
		const q = new THREE.Quaternion();
		camera.clone().invert().multiply(model).decompose(new THREE.Vector3(), q, new THREE.Vector3());
		return q.normalize();
	};
	const from = rotation(poses.sourceModel, poses.sourceCamera);
	const to = rotation(poses.targetModel, poses.targetCamera);
	const a = sourceClip
		.clone()
		.multiply(new THREE.Matrix4().makeRotationFromQuaternion(from.clone().invert()));
	const b = targetClip
		.clone()
		.multiply(new THREE.Matrix4().makeRotationFromQuaternion(to.clone().invert()));
	for (let i = 0; i < 16; i++)
		target.elements[i] = THREE.MathUtils.lerp(a.elements[i], b.elements[i], t);
	target.multiply(new THREE.Matrix4().makeRotationFromQuaternion(from.slerp(to, t)));
	// Keep the framing anchor on its screen path even for an off-centre asset pivot.
	const point = poses.reference ?? new THREE.Vector3();
	const project = (matrix: THREE.Matrix4) =>
		new THREE.Vector4(point.x, point.y, point.z, 1).applyMatrix4(matrix);
	const start = project(sourceClip),
		end = project(targetClip),
		current = project(target);
	const dx = THREE.MathUtils.lerp(start.x / start.w, end.x / end.w, t) - current.x / current.w;
	const dy = THREE.MathUtils.lerp(start.y / start.w, end.y / end.w, t) - current.y / current.w;
	target.premultiply(new THREE.Matrix4().makeTranslation(dx, dy, 0));
	return target.multiply(modelWorld.clone().invert()).multiply(cameraWorld);
}

// Both collection and detail pages may host a grid of spatial cards.
const catalogPageSelector = ':is([data-catalog-list], [data-spatial-element-root])';

/** Lightweight catalog geometry sharing the stage's renderer and foreground canvas. */
export class CatalogSpatialElementLayer {
	getRenderTargets() {
		return [
			...this.outline.getRenderTargets(),
			...this.depthBlur.getRenderTargets(),
			...this.glass.getRenderTargets(),
			...this.ground.getRenderTargets(),
			...this.geometryFade.getRenderTargets(),
			...(this.handoff?.blend?.getRenderTargets() ?? [])
		];
	}
	private readonly scene = new THREE.Scene();
	private passes = 0;
	getRenderActivity() {
		return { camera: this.carouselDeviceCamera.getRenderActivity(), pointer: { ...this.pointer },
			layoutDirty: this.layoutDirty, queueDirty: this.queueDirty, loadingActors: this.loadingKeys.size,
			preparing: this.stagedPreparing, warmups: this.stagedWarmups,
			selected: this.carouselSelection?.spatialElementId ?? null,
			actors: [...this.actors.values()].map(actor => ({ spatialElementId: actor.spatialElementId,
				visible: actor.root.visible, hover: actor.hover, rotationX: actor.rotationX, rotationY: actor.rotationY,
				lift: actor.lift, deviceYaw: actor.deviceYaw, devicePitch: actor.devicePitch, deviceRoll: actor.deviceRoll,
				materialReady: this.stagedMaterialReady(actor) })) };
	}
	getStats(renderer?: THREE.WebGPURenderer, warmOutput?: CatalogWarmOutputContext) {
		const signature = renderer && (!warmOutput || warmOutput.isCurrent(renderer)) ? this.stagedSignature(renderer, warmOutput) : undefined;
		const stagedReady = (actor: CatalogActor) => Boolean(!this.stagedReadinessBlocked && signature &&
			actor.rendered && actor.root.visible && this.desired.has(actor.key) && this.stagedMaterialReady(actor) &&
			this.stagedPrepared.get(actor) === signature);
		return {
			instances: this.actors.size,
			deviceCamera: { pitch: this.carouselDeviceCamera.angles.x, yaw: this.carouselDeviceCamera.angles.y, roll: this.carouselDeviceCamera.angles.z },
			detachedInstances: this.detachedInstances,
			visible: [...this.actors.values()].filter((actor) => actor.root.visible).length,
			passes: this.passes,
			stagedPreparation: { preparing: this.stagedPreparing,
				readyActors: [...this.actors.values()].filter(stagedReady).length,
				revision: this.stagedWarmRevision, warmups: this.stagedWarmups, failures: this.stagedWarmFailures,
				sourceFrozen: this.stagedSourceFrozen },
			glass: this.glass.getStats(),
			ground: this.ground.getStats(),
			depthBlur: this.depthBlur.getStats(),
			outline: this.outline.getStats(),
			actors: [...this.actors.values()].map((actor) => ({
				spatialElementId: actor.spatialElementId,
				stagedReady: stagedReady(actor),
				projectedCenter: actor.view.getWorldPosition(new THREE.Vector3()).project(actor.pose ? this.carouselCamera : this.camera).toArray(),
				band: actor.band,
				clip: actor.clip ? { ...actor.clip } : undefined,
				opacity: this.exitOpacity * (actor.carouselOpacity ?? 1) * (actor.materials[0]?.material.opacity ?? 0),
				materialOpacity: actor.materials[0]?.material.opacity ?? 0,
				depthWrite: actor.materials[0]?.material.depthWrite,
				modelScale: actor.view.scale.x, modelDepth: actor.view.position.z,
				blur: actor.blur ?? 0,
				hover: actor.hover,
				proximityTilt: { x: actor.rotationX, y: actor.rotationY },
				turn: actor.turn && { yaw: actor.turn.yaw, pitch: actor.turn.pitch },
				deviceTilt: { yaw: actor.deviceYaw, pitch: actor.devicePitch, roll: actor.deviceRoll }
			}))
		};
	}
	private readonly depthBlur = new CatalogDepthBlur();
	private readonly outline = new CatalogModelOutline();
	private readonly sectionSurfaces = new CarouselSectionSurfaces();
	private readonly glass = new CarouselGlassCompositor(this.depthBlur);
	refreshPanelAppearance() { this.glass.refreshAppearance(); }
	private readonly ground = new CarouselGround();
	private readonly geometryFade = new CatalogGeometryFade();
	private readonly handoffScene = new THREE.Scene();
	// Card centres are 1000 units away. Preserve precision between thin
	// printed surfaces on small models without changing the framing.
	private readonly camera = new THREE.PerspectiveCamera(45, 1, 100, 4000);
	// The carousel sits ~2500 units from the lens. A near plane of 1 wastes depth
	// precision and makes closely spaced CAD surfaces fight after the longer-lens change.
	private readonly carouselCamera = new THREE.PerspectiveCamera(45, 1, 250, 6000);
	private readonly carouselUiCamera = new THREE.PerspectiveCamera();
	private readonly carouselDeviceCamera = new CarouselDeviceCamera();
	private carouselSelection?: CatalogActor;

	private readonly handoffCamera = new THREE.PerspectiveCamera();
	private readonly actors = new Map<string, CatalogActor>();
	private readonly requests = new Set<AbortController>();
	private readonly desired = new Set<string>();
	private readonly spatialElements = new Map<string, { brandId: string; spatialElement: SpatialListItem }>();
	private readonly loadingKeys = new Set<string>();
	private readonly failedKeys = new Set<string>();
	private readonly motion = window.matchMedia('(prefers-reduced-motion: reduce)');
	private readonly unsubscribeDeviceYaw: () => void;
	private readonly cardPointer = new CardPointerMotion();
	private readonly pointer = { x: 0, y: 0, active: false, pressed: false };
	private readonly focusVisible = new WeakMap<HTMLElement, boolean>();
	private activationFocusFrame = 0;
	private activationFocusRequest?: object;
	private handoff?: Handoff;
	private stagedPanel?: { card: HTMLElement; matrix: THREE.Matrix4 };
	private stagedPanelOpacity = 1;
	private stagedSourceFrozen = false;
	private stagedSourceCapture?: { front: object; rear: object; signature?: string };
	private groundPoseSettled = false;
	private stagedPreparing = false;
	private stagedReadinessBlocked = false;
	private stagedWarmRevision = 0;
	private stagedWarmups = 0;
	private stagedWarmFailures = 0;
	private readonly stagedPrepared = new WeakMap<CatalogActor, string>();
	private readonly stagedWarmFailed = new WeakMap<CatalogActor, string>();
	private handoffPoint?: { x: number; y: number };
	private generation = 0;
	private disposed = false;
	private layoutDirty = true;
	private layoutObserver = new ResizeObserver(() => this.resize());
	private queueDirty = true;
	private lastScrollX = Number.NaN;
	private lastScrollY = Number.NaN;
	private lastTime = 0;
	private carouselCenterY?: number;
	private exitOpacity = 1;
	private transitionActive = false;
	// A scrolled-away model may lose its GPU instance. Its page-local slot
	// keeps the turn until navigation, independently for repeated products.
	private readonly turns = new WeakMap<HTMLElement, CardTurn>();
	private destinationSpatialElement?: string;
	private destinationLoad?: Promise<void>;
	get destinationReady() { return this.destinationLoad; }
	private destinationOccurrences = new Set<string>();
	private detachedInstances = 0;
	// Scene cards draw on their own canvases. Moving over them must not also
	// run the full-screen carousel glass, blur and foreground passes. Use the
	// same cached, scroll-adjusted CSS boxes as update(), including the exit.
	private affectsPointer(x: number, y: number) {
		if (this.layoutDirty) return true;
		for (const actor of this.actors.values()) {
			if (!actor.root.visible) continue;
			const rect = actor.pose ? actor.renderRect : actor.cardRect;
			if (!rect) continue;
			const margin = actor.pose ? 150 : 76;
			const left = rect.left + (actor.pose ? 0 : actor.scrollX - this.lastScrollX);
			const top = rect.top + (actor.pose ? 0 : actor.scrollY - this.lastScrollY);
			if (x >= left - margin && x <= left + rect.width + margin &&
				y >= top - margin && y <= top + rect.height + margin) return true;
		}
		return false;
	}
	private readonly pointerMove = (event: PointerEvent) => {
		if (event.defaultPrevented) return;
		if (event.pointerType !== 'mouse') {
			this.pointerLeave();
			return;
		}
		if (this.pointer.active && this.pointer.x === event.clientX && this.pointer.y === event.clientY)
			return;
		const repaint = this.affectsPointer(event.clientX, event.clientY) ||
			(this.pointer.active && this.affectsPointer(this.pointer.x, this.pointer.y));
		this.cardPointer.move(event.clientX, event.clientY, event.timeStamp);
		this.pointer.x = event.clientX;
		this.pointer.y = event.clientY;
		this.pointer.active = true;
		if (repaint) this.invalidate();
	};
	private readonly pointerDown = (event: PointerEvent) => {
		if (event.pointerType !== 'mouse') this.pointerLeave();
		if (this.pointer.pressed) return;
		this.pointer.pressed = true;
		this.invalidate();
	};
	private readonly pointerUp = (event: PointerEvent) => {
		if (!this.pointer.pressed) return;
		if (event.pointerType === 'mouse' && event.type === 'pointerup') this.pointerMove(event);
		this.pointer.pressed = false;
		this.invalidate();
	};
	private readonly pointerLeave = () => {
		if (!this.pointer.active) return;
		this.cardPointer.reset();
		this.pointer.active = false;
		this.pointer.pressed = false;
		this.invalidate();
	};
	private readonly resize = () => {
		this.stagedSourceCapture = undefined;
		this.stagedWarmRevision++;
		this.layoutDirty = true;
		this.queueDirty = true;
		this.invalidate();
	};
	private readFocusVisible(target?: HTMLElement) {
		if (!target) return false;
		const visible = Boolean(target.matches?.(':focus-visible') || target.querySelector?.(':focus-visible'));
		this.focusVisible.set(target, visible);
		return visible;
	}
	private cancelActivationFocusRequest() {
		if (this.activationFocusFrame) cancelAnimationFrame(this.activationFocusFrame);
		this.activationFocusFrame = 0;
		this.activationFocusRequest = undefined;
	}
	private deferActivationFocusRequest() {
		if (this.activationFocusRequest) return;
		const request = this.activationFocusRequest = {};
		this.activationFocusFrame = requestAnimationFrame(() => {
			if (this.activationFocusRequest !== request) return;
			this.activationFocusRequest = undefined;
			this.activationFocusFrame = 0;
			if (!this.disposed && !this.transitionActive) this.invalidate();
		});
	}
	private readonly focusChange = (event: FocusEvent) => {
		const actor = [...this.actors.values()].find(actor => {
			const candidate = actor.pose ? actor.hitTarget : actor.card;
			return candidate === event.target || Boolean(candidate?.contains?.(event.target as Node));
		});
		const target = actor && (actor.pose ? actor.hitTarget : actor.card);
		if (!actor || !target) return;
		// focusout has already lost :focus-visible. Remember the state actually
		// consumed by the last frame (or preceding focusin), including autofocus.
		const before = this.focusVisible.get(target) ?? false;
		const after = event.type === 'focusin' && this.readFocusVisible(target);
		this.focusVisible.set(target, after);
		if (before === after || this.transitionActive || (actor.pose && this.pointer.pressed)) return;
		// A carousel pointer outline already has the same target value of one.
		// Keep keyboard and genuine hover changes synchronous, without a timer.
		if (actor.pose && this.pointer.active && target.hasAttribute('data-mouse-hover')) return;
		// This is only our own programmatic link focus, never Tab/hover/press work.
		// Let Kit's first repaint opportunity stay light; an accepted transition can
		// consume the focus in its first frame. Otherwise request the ordinary next
		// Stage frame, even when the click was vetoed or no router is installed.
		if (isCatalogActivationFocus(event) && actor.pose?.read().front) {
			this.deferActivationFocusRequest();
			return;
		}
		this.invalidate();
	};
	private readonly motionChange = () => this.invalidate();
	setPageBackground(value: string) {
		this.stagedSourceCapture = undefined;
		(this.scene.fog as THREE.Fog).color.set(value);

		this.invalidate();
	}

	constructor(
		private readonly assets: SpatialElementAssetManager,
		private readonly invalidate: () => void,
		private readonly interactionTheme: () => StageInteractionTheme = () => DEFAULT_INTERACTION_THEME
	) {
		this.unsubscribeDeviceYaw = subscribeListDeviceYaw(() => {
			if (!this.transitionActive && [...this.actors.values()].some(actor =>
				actor.root.visible && this.sensorVisible(actor) && actor.card?.closest('[data-device-orientation]')))
				this.invalidate();
		});
		this.scene.environmentIntensity = 0.5;
		this.scene.fog = new THREE.Fog(0xffffff, 1200, 2500);
		this.handoffScene.fog = this.scene.fog;
		this.handoffScene.environmentIntensity = 0.5;
		this.carouselCamera.position.z = 2500;
		this.carouselCamera.updateMatrixWorld();
		this.camera.position.z = 1000;
		this.camera.updateMatrixWorld();
		window.addEventListener('pointermove', this.pointerMove, { passive: true });
		window.addEventListener('pointerdown', this.pointerDown, { capture: true, passive: true });
		window.addEventListener('pointerup', this.pointerUp, { passive: true });
		window.addEventListener('pointercancel', this.pointerUp, { passive: true });
		window.addEventListener('focusin', this.focusChange);
		window.addEventListener('focusout', this.focusChange);
		window.addEventListener('pointerleave', this.pointerLeave);
		window.addEventListener('blur', this.pointerLeave);
		window.addEventListener('resize', this.resize);
		this.motion.addEventListener('change', this.motionChange);
		window.addEventListener(CATALOG_POSE_CHANGED, this.motionChange);
	}

	async setSpatialElements(brandId: string, spatialElements: SpatialListItem[], deferUntilFrame = false) {
		if (this.disposed) return;
		this.stagedSourceCapture = undefined;
		this.cancelActivationFocusRequest();
		const generation = ++this.generation;
		this.layoutObserver.disconnect();
		const page = document.querySelector<HTMLElement>(catalogPageSelector);
		this.detailPage = page?.hasAttribute('data-spatial-element-root') ? page : undefined;
		if (page) {
			this.layoutObserver.observe(page);
			for (const section of page.querySelectorAll('section, section > .ps-section-surface')) this.layoutObserver.observe(section);
		}
		for (const request of this.requests) request.abort();
		this.requests.clear();
		this.destinationLoad = undefined;
		this.loadingKeys.clear();
		this.failedKeys.clear();
		this.desired.clear();
		this.spatialElements.clear();
		for (const spatialElement of spatialElements) {
			if (!hasSpatialElementScene(spatialElement)) continue;
			const key = JSON.stringify([
				getSpatialElementEntityKey(brandId, spatialElement.id),
				spatialElement.occurrence ?? null
			]);
			this.desired.add(key);
			this.spatialElements.set(key, { brandId, spatialElement });
		}
		for (const actor of this.actors.values()) {
			const nextElement = this.spatialElements.get(actor.key)?.spatialElement;
			actor.pose = nextElement?.pose ?? actor.pose;
			if (this.handoff && actor.rendered) continue;
			if (
				this.handoff?.actor !== actor &&
				(!this.desired.has(actor.key) ||
					JSON.stringify(actor.stage) !==
						JSON.stringify(nextElement && hasSpatialElementScene(nextElement) ? getSpatialElementScene(nextElement) : undefined))
			)
				this.disposeActor(actor);
		}
		this.layoutDirty = true;
		this.queueDirty = deferUntilFrame;
		if (deferUntilFrame) {
			this.invalidate();
			return;
		}
		if (this.destinationSpatialElement && [...this.actors.values()].some(actor =>
			this.desired.has(actor.key) && actor.spatialElementId === this.destinationSpatialElement))
			this.destinationLoad = Promise.resolve();
		await this.loadVisibleSpatialElements(generation);
		this.invalidate();
	}

	private async loadVisibleSpatialElements(generation: number) {
		if (this.disposed || generation !== this.generation) return;
		const remaining = Math.min(
			2 - this.requests.size,
			16 - this.actors.size - this.detachedInstances - this.requests.size
		);
		if (remaining <= 0) return;
		const entries = [...this.spatialElements.entries()];
		// A return target must not queue behind unrelated models. A restored
		// scroll position can also precede the virtual viewport's next frame.
		const destination = this.destinationSpatialElement;
		if (destination) entries.sort((a, b) =>
			Number(b[1].spatialElement.id === destination) - Number(a[1].spatialElement.id === destination));
		const candidates = entries
			.filter(([key, { brandId, spatialElement }]) => {
				if (this.actors.has(key) || this.loadingKeys.has(key) || this.failedKeys.has(key))
					return false;
				const list = document.querySelector<HTMLElement>(
					`${catalogPageSelector}[data-brand-id="${CSS.escape(brandId)}"]`
				);
				const slot = list?.querySelector<HTMLElement>(
					`[data-catalog-geometry][data-spatial-element-id="${CSS.escape(spatialElement.id)}"]${spatialElement.occurrence ? `[data-catalog-occurrence="${CSS.escape(spatialElement.occurrence)}"]` : ''}`
				);
				if (slot && spatialElement.id === destination) return true;
				const rect = slot?.getBoundingClientRect();
				const margin = spatialElement.pose ? 700 : 300;
				return (
					rect &&
					rect.top < window.innerHeight + margin &&
					rect.bottom > -margin &&
					rect.left < window.innerWidth &&
					rect.right > 0
				);
			})
			.slice(0, remaining);
		if (!candidates.length) return;
		const loads = candidates.map(async ([key, { brandId, spatialElement }]) => {
			if (!hasSpatialElementScene(spatialElement)) return;
			const request = new AbortController();
			this.requests.add(request);
			this.loadingKeys.add(key);
			const lease = this.assets.acquire(
				getSpatialElementScene(spatialElement).lodPair!.low,
				{ signal: request.signal }
			);
			let instance: SpatialElementAssetInstance | undefined;
			try {
				instance = await lease.createInstance();
				if (this.disposed || generation !== this.generation) {
					instance.dispose();
					return;
				}
				const actor = this.createActor(key, brandId, spatialElement.id, getSpatialElementScene(spatialElement), instance, spatialElement.pose?.kind === 'carousel' ? 'carousel' : 'grid');
				actor.occurrence = spatialElement.occurrence;
				actor.pose = spatialElement.pose;
				this.stagedSourceCapture = undefined;
				this.actors.set(key, actor);
				this.scene.add(actor.root);
				this.layoutDirty = true;
				this.invalidate();
			} catch (error) {
				instance?.dispose();
				if (!(error instanceof DOMException && error.name === 'AbortError')) {
					if (generation === this.generation) this.failedKeys.add(key);
					console.warn(`Catalog preview unavailable for ${spatialElement.id}`, error);
				}
			} finally {
				lease.release();
				this.requests.delete(request);
				if (generation === this.generation) this.loadingKeys.delete(key);
			}
		});
		if (destination && !this.destinationLoad) {
			const targets = loads.filter((_, i) => candidates[i][1].spatialElement.id === destination);
			if (targets.length) this.destinationLoad = Promise.all(targets).then(() => undefined);
		}
		await Promise.all(loads);
		await this.loadVisibleSpatialElements(generation);
	}

	private detailPage?: HTMLElement;
	private contentTop = 0;
	update(renderer: THREE.WebGPURenderer, environment: THREE.Texture | null, now: number,
		contentTop = 0, layoutHeight = window.innerHeight, deferColdLoads = false) {
		if (this.disposed) return false;
		const width = Math.max(window.innerWidth, 1);
		const height = Math.max(window.innerHeight, 1);
		const dockBottom = Number(this.detailPage?.dataset.spatialCardClipTop) || 0;
		this.contentTop = Math.min(height, Math.max(0, dockBottom, Math.ceil(contentTop)));
		this.camera.coordinateSystem = renderer.coordinateSystem;
		this.camera.aspect = width / height;
		this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(height / 2000));
		this.camera.updateProjectionMatrix();
		this.carouselCamera.coordinateSystem = renderer.coordinateSystem;
		const center = this.carouselCenterY = projectCarousel(this.carouselCamera, width, height, layoutHeight);
		this.carouselUiCamera.copy(this.carouselCamera);
		this.carouselUiCamera.position.set(0, 0, 2500);
		this.carouselUiCamera.quaternion.identity();
		this.carouselUiCamera.updateMatrixWorld(true);
		this.scene.environment = environment;
		this.handoffScene.environment = this.handoff?.sourceEnvironment ?? environment;
		const scroll = getStageVisualScrollPosition();
		if (scroll.scrollX !== this.lastScrollX || scroll.scrollY !== this.lastScrollY) {
			this.lastScrollX = scroll.scrollX;
			this.lastScrollY = scroll.scrollY;
			this.queueDirty = true;
		}
		if (this.layoutDirty) this.measureActors(scroll.scrollX, scroll.scrollY);
		this.sectionSurfaces.update(scroll.scrollX, scroll.scrollY, this.exitOpacity);
		const delta = Math.min(this.lastTime ? (now - this.lastTime) / 1000 : 1 / 60, 0.05);
		// After idle, the new pointer sample has not been acting for the whole gap.
		const cardDelta = !this.lastTime || now - this.lastTime > 80 ? 1 / 60 : delta;
		const cardResponse = this.cardPointer.response(now);
		this.lastTime = now;
		let animating = false;
		const projectCarousels: (() => void)[] = [];
		let selected: CatalogActor | undefined;
		if (this.stagedPanel) this.glass.retainFrame(this.stagedPanel.card, this.stagedPanel.matrix, this.exitOpacity, this.stagedPanelOpacity);
		else this.glass.beginFrame();
		if (!this.handoff) this.ground.beginFrame();

		for (const actor of this.actors.values()) {
			if (this.handoff?.actor === actor) continue;
			if (this.handoff || this.stagedSourceFrozen) {
				// The outgoing DOM has been snapshotted. Keep these already-rendered
				// spatialElements at their captured screen pose until the shared fade completes.
				actor.root.visible = actor.rendered && actor.root.visible && this.exitOpacity > 0.001;

				continue;
			}
			if (!actor.card?.isConnected || !actor.slot?.isConnected) {
				actor.root.visible = false;
				continue;
			}
			const card = actor.cardRect;
			const slot = actor.slotRect;
			if (!card || !slot) continue;
			const dx = actor.scrollX - scroll.scrollX;
			const dy = actor.scrollY - scroll.scrollY;
			if (slot.top + dy > height + 700 || slot.top + dy + slot.height < -700) {
				this.disposeActor(actor);
				this.queueDirty = true;
				continue;
			}
			// Free-standing carousel geometry may still be on screen after its
			// semantic section has left it. Keep the same margin as asset residency.
			const margin = actor.pose ? 700 : 96;
			actor.root.visible =
				this.exitOpacity > 0.001 &&
				slot.top + dy < height + margin &&
				slot.top + dy + slot.height > this.contentTop - margin &&
				slot.left + dx < width &&
				slot.left + dx + slot.width > 0;
			if (!actor.root.visible) {
				if (!actor.pose) setCardProximity(actor.card, 0);
				continue;
			}

			if (actor.pose) {
				actor.view.quaternion.copy(actor.viewOrientation);
				const pose = actor.pose.read();
				const approach = this.pointer.active && !this.pointer.pressed && !this.transitionActive &&
					!this.motion.matches && actor.renderRect && pose.visible
					? carouselProximity(this.pointer.x, this.pointer.y, actor.renderRect) : { x: 0, y: 0 };
				for (const [property, target] of [['rotationX', approach.x], ['rotationY', approach.y]] as const) {
					actor[property] = this.motion.matches ? 0 : THREE.MathUtils.damp(actor[property], target, 12, delta);
					if (Math.abs(actor[property] - target) < 0.0001) actor[property] = target;
					animating ||= actor[property] !== target;
				}
				// Add the remaining sensor response only to the focus model. The camera keeps 25%.
				const sensorEnabled = pose.front && !this.motion.matches && !this.transitionActive &&
					actor.card.closest('[data-device-orientation]');
				for (const [property, target] of [
					['deviceYaw', sensorEnabled ? -getListDeviceYaw() * 0.75 : 0],
					['devicePitch', sensorEnabled ? -getListDevicePitch() * 0.75 : 0],
					['deviceRoll', sensorEnabled ? -getListDeviceRoll() * 0.75 : 0]
				] as const) {
					if (!this.motion.matches && isDeviceOrientationPaused()) continue;
					actor[property] = this.motion.matches ? 0 : THREE.MathUtils.damp(actor[property], target, 40, delta);
					if (Math.abs(actor[property] - target) < 0.01) actor[property] = target;
					animating ||= actor[property] !== target;
				}
				const hoverTarget = !this.transitionActive && !this.pointer.pressed &&
					((this.pointer.active && actor.hitTarget?.hasAttribute('data-mouse-hover')) ||
						this.readFocusVisible(actor.hitTarget)) ? 1 : 0;
				actor.hover = this.motion.matches ? hoverTarget : THREE.MathUtils.damp(actor.hover, hoverTarget, hoverTarget ? 38 : 46, delta);
				if (Math.abs(actor.hover - hoverTarget) < 0.01) actor.hover = hoverTarget;
				animating ||= actor.hover !== hoverTarget;
				// Reuse the outline's settled hover state: inspecting a neighbour brings it
				// into focus without changing selection or allocating another render target.
				actor.blur = (pose.blur ?? 0) * (1 - actor.hover);
				actor.root.visible &&= pose.visible;
				actor.carouselOpacity = pose.opacity;
				applyCatalogMaterialOpacity(actor.materials, 1);
				const framing = pose.framing;
				const compact = framing?.compact ?? width < 840;
				// Summary panels must composite over every carousel model at every size,
				// including the selected seat when its silhouette overlaps a full panel.
				actor.band = 'rear';
				const frame = framing ? Math.min(framing.fit.width, framing.fit.height) : Math.min(slot.width, compact ? 360 : slot.height);
				// Every seat shares one scene origin. Depth now determines projected size
				// and spacing naturally, including scroll parallax and the foreground advance.
				const anchorX = framing ? framing.fit.x + framing.fit.width / 2 : slot.width * (compact ? 0.5 : 0.31);
				const anchorY = framing ? framing.fit.y + framing.fit.height / 2 : compact ? 180 : slot.height * 0.54;
				const x = slot.left + dx + (pose.orbit ? anchorX : slot.width * (pose.x - (framing || compact ? 0 : 0.19)));
				const y = slot.top + dy + (pose.orbit ? anchorY : slot.height * pose.y);
				const perspective = pose.orbit ? 1 : 1 - pose.depth / 2500;
				actor.root.matrix.makeTranslation(
					(x - width / 2) * perspective + (pose.orbit?.x ?? 0),
					(center - y) * perspective + (pose.orbit?.y ?? 0),
					pose.depth
				);
				actor.root.matrixWorldNeedsUpdate = true;
				// Geometry follows the seat and pointer; panel projection below excludes pointer tilt.
				actor.tilt.scale.setScalar(pose.orbit ? 1 : perspective * (pose.size / CAROUSEL_MODEL_SIZE));
				actor.tilt.rotation.set((pose.orbit?.pitch ?? 0) + actor.rotationX, pose.yaw + actor.rotationY, 0);
				actor.tilt.position.set(0, 0, 0);
				// Keep compact models in the 360px visual area even as their parent shrinks.
				// Scaling the old offset pulled side previews down into the summary panel.
				actor.view.position.set(0, compact && !pose.orbit
					? (slot.height - 360) * pose.y / (pose.size / CAROUSEL_MODEL_SIZE)
					: 0, 0);
				actor.view.scale.setScalar(
					(frame * CAROUSEL_MODEL_SIZE * actor.presentationScale) / (actor.radius * 2)
				);
				let groundMatrix: THREE.Matrix4 | undefined;
				if (pose.orbit && actor.root.visible) {
					const floor = frame * 0.32;
					const pitch = pose.orbit.pitch;
					// Stand every model on the same plane, including wide or short assets.
					actor.tilt.updateMatrix();
					actor.view.updateMatrix();
					const upright = new THREE.Matrix4().makeRotationX(-pitch).multiply(actor.tilt.matrix);
					const bottom = Math.min(...actor.supportPoints.map(point =>
						point.clone().applyMatrix4(actor.view.matrix).applyMatrix4(upright).y));
					actor.view.position.y += (-floor - bottom) / upright.elements[5];
					actor.view.updateMatrix();
					groundMatrix = new THREE.Matrix4().makeTranslation(x - width / 2, center - y, 0)
						.multiply(new THREE.Matrix4().makeRotationX(pitch))
						.multiply(new THREE.Matrix4().makeTranslation(0, -floor, 0));
				}
				// Apply after floor fitting so the model centre and UI anchors remain fixed.
				actor.view.quaternion.setFromEuler(new THREE.Euler(THREE.MathUtils.degToRad(actor.devicePitch), THREE.MathUtils.degToRad(actor.deviceYaw), THREE.MathUtils.degToRad(THREE.MathUtils.clamp(actor.deviceRoll, -cardAngles.roll, cardAngles.roll)), 'ZXY'))
					.multiply(actor.viewOrientation);
				actor.root.updateMatrixWorld(true);
				actor.clip = actor.sectionRect
					? { ...actor.sectionRect, left: actor.sectionRect.left + dx, top: actor.sectionRect.top + dy }
					: { left: 0, top: 0, width, height };
				if (this.contentTop > 0 && actor.clip.top < this.contentTop) {
					actor.clip.height = Math.max(0, actor.clip.height + actor.clip.top - this.contentTop);
					actor.clip.top = this.contentTop;
				}
				if (groundMatrix) this.ground.shadow(actor, actor.model, groundMatrix, 0.14 * pose.opacity, actor.clip);
				if (pose.front && actor.root.visible && (!selected || pose.panelOpacity > (selected.pose?.read().panelOpacity ?? 0))) selected = actor;
				projectCarousels.push(() => {
					const hitTarget = actor.hitTarget;
					if (hitTarget) {
						// Project cached model bounds, not the framing sphere: empty foreground
						// margins must not intercept clicks on visible neighbouring spatialElements.
						let left = Infinity,
							top = Infinity,
							right = -Infinity,
							bottom = -Infinity;
						const point = new THREE.Vector3();
						for (const corner of actor.hitCorners) {
							point.copy(corner).applyMatrix4(actor.view.matrixWorld).project(this.carouselCamera);
							const px = ((point.x + 1) * width) / 2 - slot.left - dx;
							const py = ((1 - point.y) * height) / 2 - slot.top - dy;
							left = Math.min(left, px);
							right = Math.max(right, px);
							top = Math.min(top, py);
							bottom = Math.max(bottom, py);
						}
						hitTarget.style.left = `${(left + right) / 2}px`;
						hitTarget.style.top = `${(top + bottom) / 2}px`;
						hitTarget.style.width = `${right - left}px`;
						hitTarget.style.height = `${bottom - top}px`;
						hitTarget.style.maxWidth = 'none';
						actor.renderRect = { left: left + slot.left + dx, top: top + slot.top + dy,
							width: right - left, height: bottom - top };
					}
					const panel = actor.summaryPanel;
					if (panel && actor.summarySize) {
						const { width: pw, height: ph } = actor.summarySize;
						// The panel follows the seat and its yaw, but not the elevated
						// product view. At rest it is parallel to the screen, also on mobile.
						const panelFrame = pose.orbit
							? actor.root.matrixWorld.clone().multiply(new THREE.Matrix4().makeRotationY(pose.yaw))
							: actor.tilt.matrixWorld.clone();
						const matrix = panelFrame
							.multiply(
								new THREE.Matrix4().makeTranslation(
									framing ? framing.summary.x + pw / 2 - anchorX : compact ? 0 : slot.width * 0.39,
									framing ? anchorY - (framing.summary.anchorY - (framing.summary.alignment === 'end' ? ph / 2 : 0)) : compact ? (pose.orbit ? 180 : slot.height / 2) - 360 - ph / 2 : 0,
									0
								)
							);
						const corners = [
							[-pw / 2, ph / 2],
							[pw / 2, ph / 2],
							[pw / 2, -ph / 2],
							[-pw / 2, -ph / 2]
						].map(([x, y]) => {
							const point = new THREE.Vector3(x, y, 0)
								.applyMatrix4(matrix)
								.project(this.carouselUiCamera);
							return {
								x: ((point.x + 1) * width) / 2 - slot.left - dx,
								y: ((1 - point.y) * height) / 2 - slot.top - dy
							};
						}) as unknown as CssProjectionQuad;
						// The semantic summary keeps its intrinsic layout slot before and after
						// enhancement. Project relative to that slot instead of moving it to (0, 0).
						const origin = actor.summaryOrigin ?? { x: 0, y: 0 };
						const localCorners = corners.map(({ x, y }) => ({
							x: x - origin.x, y: y - origin.y
						})) as unknown as CssProjectionQuad;
						panel.style.transform = getProjectiveCssMatrix3d(localCorners, pw, ph) ?? '';
						recordCarouselPanel(
							panel,
							corners.map((point) => ({
								x: point.x + slot.left + dx,
								y: point.y + slot.top + dy
							})) as unknown as CssProjectionQuad,
							pw,
							ph
						);
						const hidden =
							actor.card!.style.visibility === 'hidden' || panel.style.visibility === 'hidden';
						this.glass.panel(
							actor.card!,
							matrix,
							pw,
							ph,
							hidden ? 0 : pose.panelOpacity * this.exitOpacity,
							(1 - pose.panelOpacity) * 6,
							actor.clip
						);
					}
				});
				if (this.isDestinationActor(actor)) actor.root.visible = false;
				continue;
			}
			actor.tilt.scale.setScalar(1);
			const centerX = slot.left + dx + slot.width / 2;
			const centerY = slot.top + dy + slot.height / 2;
			const { x, y, weight } = this.pointer.active && !this.motion.matches && !this.transitionActive &&
				this.pointer.y >= this.contentTop
				? cardProximity(this.pointer.x - dx, this.pointer.y - dy, card) : { x: 0, y: 0, weight: 0 };
			setCardProximity(actor.card, weight);
			actor.entry.update(weight, now);
			const blend = actor.entry.blend(now, cardDelta * 1000, cardResponse, !!(x || y));
			for (const [key, target] of [['rotationX', y * 6.5], ['rotationY', x * 11]] as const) {
				if (actor.drag?.dragging) continue;
				const next = this.motion.matches ? 0 : THREE.MathUtils.lerp(actor[key], target, blend);
				actor[key] = Math.abs(next - target) < 0.015 ? target : next;
				animating ||= actor[key] !== target;
			}
			setPanelLocalPerspectiveMatrix(
				actor.root.matrix,
				centerX - width / 2,
				height / 2 - centerY,
				0,
				1000
			);
			actor.root.matrixWorldNeedsUpdate = true;
			actor.tilt.rotation.set(0, 0, 0);
			actor.view.position.set(0, 0, 0);
			actor.view.scale.setScalar(actor.cardScale);
			const deviceEnabled = !this.motion.matches && !this.transitionActive &&
				actor.card.closest('[data-device-orientation]');
			// Sensor motion remains available on hybrids even with a stationary mouse cursor.
			for (const [property, target] of [
				['deviceYaw', deviceEnabled ? -getListDeviceYaw() : 0],
				['devicePitch', deviceEnabled ? -getListDevicePitch() : 0],
				['deviceRoll', deviceEnabled ? -getListDeviceRoll() : 0]
			] as const) {
				if (!this.motion.matches && isDeviceOrientationPaused()) continue;
				actor[property] = this.motion.matches ? 0 : THREE.MathUtils.damp(actor[property], target, 40, delta);
				if (Math.abs(actor[property] - target) < 0.01) actor[property] = target;
				animating ||= actor[property] !== target;
			}
			// Rotate around the model's own centre, leaving the panel and copy still.
			actor.view.rotation.set(THREE.MathUtils.degToRad(THREE.MathUtils.clamp(actor.devicePitch + actor.rotationX, -cardAngles.pitch, cardAngles.pitch)),
				THREE.MathUtils.degToRad(THREE.MathUtils.clamp(actor.deviceYaw + actor.rotationY, -cardAngles.yaw, cardAngles.yaw)), THREE.MathUtils.degToRad(actor.deviceRoll), 'ZXY');
			if (actor.turn) {
				actor.drag?.advance(now, this.motion.matches);
				const moving = actor.turn.step(cardDelta, this.motion.matches);
				animating ||= moving;
				actor.turn.apply(actor.view.quaternion, actor.viewOrientation);
			} else actor.view.quaternion.multiply(actor.viewOrientation);
			if (this.isDestinationActor(actor)) actor.root.visible = false;
		}
		if (!this.transitionActive && !this.handoff && !this.stagedSourceFrozen) {
			const pivot = selected?.view.getWorldPosition(new THREE.Vector3()) ?? new THREE.Vector3();
			const enabled = selected?.card?.closest('[data-device-orientation]');
			if (this.motion.matches || !isDeviceOrientationPaused()) animating = this.carouselDeviceCamera.update(this.carouselCamera,
				enabled ? getListDeviceYaw() : 0, enabled ? getListDevicePitch() : 0,
				enabled ? getListDeviceRoll() : 0, delta, this.motion.matches) || animating;
			animating = this.carouselDeviceCamera.orbit(this.carouselCamera, pivot, delta,
				!this.motion.matches && (this.pointer.pressed || this.carouselSelection !== selected)) || animating;
			this.carouselSelection = selected;
		}
		for (const project of projectCarousels) project();
		// During a touch fling through an overview keep the native carousel
		// posters until settled, avoiding first-use glass and blur compilation.
		// Retained actors keep drawing, and navigation targets never wait.
		if (this.queueDirty && !this.handoff && !this.stagedSourceFrozen &&
			(!deferColdLoads || this.destinationSpatialElement || this.transitionActive || this.actors.size)) {
			this.queueDirty = false;
			void this.loadVisibleSpatialElements(this.generation);
		}
		this.glass.endFrame(this.stagedPanel?.card);
		if (!this.handoff) this.ground.endFrame();
		this.groundPoseSettled = !animating;
		return animating;
	}

	draw(renderer: THREE.WebGPURenderer, band: 'rear' | 'front', warmOutput?: CatalogWarmOutputContext, depthCleared = false) {
		const width = window.innerWidth,
			height = window.innerHeight;
		const all = [...this.actors.values()].filter(
			(actor) => actor.root.visible && this.handoff?.actor !== actor
		);
		if (!all.some((actor) => (actor.band ?? 'front') === band)) {
			if (band === 'front' && this.handoff) this.renderHandoff(renderer);
			return;
		}
		this.passes++;
		for (const actor of all) actor.root.visible = (actor.band ?? 'front') === band;
		this.geometryFade.render(renderer, this.exitOpacity, () => {
			if (!depthCleared) renderer.clearDepth();
			const shown = [...this.actors.values()].filter(
				(actor) => actor.root.visible && this.handoff?.actor !== actor
			);
			const clipped = shown.filter((actor) => actor.clip);
			for (const actor of clipped) actor.root.visible = false;
			// Card models share one scene and one viewport. Keep their projection intact
			// and discard fragments under the hero or detail navigation before shading. The independently
			// retained transition model is drawn later with the original scissor.
			if (shown.length > clipped.length) {
				if (!this.contentTop || warmOutput) renderer.render(this.scene, this.camera);
				else if (this.contentTop < height) {
					const target = renderer.getRenderTarget();
					const scissor = target ? target.scissor.clone() : renderer.getScissor(new THREE.Vector4());
					const test = target ? target.scissorTest : renderer.getScissorTest();
					try {
						if (target) {
							// Fades use an offscreen target at its own resolution.
							const top = Math.ceil(this.contentTop * target.height / height);
							target.scissor.set(0, top, target.width, target.height - top);
							target.scissorTest = true;
						} else {
							renderer.setScissor(0, this.contentTop, width, height - this.contentTop);
							renderer.setScissorTest(true);
						}
						renderer.render(this.scene, this.camera);
					} finally {
						if (target) {
							target.scissor.copy(scissor);
							target.scissorTest = test;
						} else {
							renderer.setScissor(scissor);
							renderer.setScissorTest(test);
						}
					}
				}
			}
			if (clipped.length) {
				const oldScissor = renderer.getScissor(new THREE.Vector4());
				const oldTest = renderer.getScissorTest();
				for (const actor of shown) actor.root.visible = false;
				// One submission per section viewport, with shared depth among its ring spatialElements.
				const groups = new Map<string, CatalogActor[]>();
				for (const actor of clipped) {
					const key = JSON.stringify(actor.clip);
					groups.set(key, [...(groups.get(key) ?? []), actor]);
				}
				for (const group of groups.values()) {
					const rect = group[0].clip!;
					const left = Math.max(0, rect.left),
						top = Math.max(0, rect.top);
					const right = Math.min(width, rect.left + rect.width),
						bottom = Math.min(height, rect.top + rect.height);
					if (right <= left || bottom <= top) continue;
					renderer.setScissor(left, top, right - left, bottom - top);
					renderer.setScissorTest(true);
					const fog = this.scene.fog;
					this.scene.fog = null;
					try {
						if (group.some((actor) => ((actor.blur ?? 0) >= 0.05 || actor.hover > 0 || (actor.carouselOpacity ?? 1) < 1) && actor.renderRect)) {
							// Resolve far-to-near into the same output; scratch buffers are shared by every seat.
							group.sort((a, b) => a.root.matrix.elements[14] - b.root.matrix.elements[14]);
							for (const actor of group) {
								actor.root.visible = true;
								this.depthBlur.render(renderer, this.carouselCamera, actor.renderRect ?? rect,
									actor.blur ?? 0, (camera) => renderer.render(this.scene, camera), rect, false, actor.carouselOpacity ?? 1);
								if (actor.hover > 0 && actor.renderRect)
									this.outline.render(renderer, this.carouselCamera, actor.model, actor.renderRect, rect,
										actor.hover * (actor.carouselOpacity ?? 1) * (actor.materials[0]?.material.opacity ?? 1), this.interactionTheme(), warmOutput);
								actor.root.visible = false;
							}
						} else {
							for (const actor of group) actor.root.visible = true;
							renderer.render(this.scene, this.carouselCamera);
						}
					} finally {
						this.scene.fog = fog;
					}
					for (const actor of group) actor.root.visible = false;
				}
				renderer.setScissor(oldScissor);
				renderer.setScissorTest(oldTest);
			}
			for (const actor of shown) actor.root.visible = true;
			for (const actor of this.actors.values()) {
				if (actor.root.visible && this.handoff?.actor !== actor) {
					actor.rendered = true;
					if (actor.card && !actor.card.hasAttribute('data-catalog-model-ready'))
						actor.card.setAttribute('data-catalog-model-ready', '');
				}
			}
		}, warmOutput, this.frozenSourceForBand(band, warmOutput));
		for (const actor of all) actor.root.visible = true;
		if (band === 'front' && this.handoff) this.renderHandoff(renderer);
	}

	/** Rear elements are the backdrop source, independent of DETAIL High/HDR ownership. */
	hasCarousel() {
		return [...this.actors.values()].some((actor) => Boolean(actor.pose));
	}
	/** A retained glass panel outlives its source actors during staged reveal. */
	hasRearOutput() {
		// The residency margin keeps nearby models warm. Don't re-render a
		// fully clipped carousel (including its glass and blur) on every scroll.
		if (!this.stagedPanel && !this.transitionActive && this.actors.size &&
			![...this.actors.values()].some(actor => actor.pose && this.inViewport(actor))) return false;
		return this.glass.hasActivePanels() || (this.exitOpacity > 0 && this.hasCarousel());
	}

	private inViewport(actor: CatalogActor) {
		const clip = actor.pose ? actor.clip : undefined;
		return !clip || (clip.top < window.innerHeight && clip.top + clip.height > this.contentTop);
	}

	private sensorVisible(actor: CatalogActor) {
		if (!this.inViewport(actor)) return false;
		const rect = actor.pose ? actor.renderRect : actor.cardRect;
		if (!rect) return true;
		const x = rect.left + (actor.pose ? 0 : actor.scrollX - this.lastScrollX);
		const y = rect.top + (actor.pose ? 0 : actor.scrollY - this.lastScrollY);
		// Projected boxes include empty corners. A sliver of a distant seat
		// mustn't keep all full-screen blur/glass passes running on tilt.
		const inset = actor.pose ? Math.min(12, rect.width / 4, rect.height / 4) : 0;
		return x + inset < window.innerWidth && x + rect.width > inset &&
			y + inset < window.innerHeight && y + rect.height > this.contentTop + inset;
	}

	renderRear(renderer: THREE.WebGPURenderer, warmOutput?: CatalogWarmOutputContext) {
		this.glass.render(renderer, this.carouselUiCamera, () => {
			// The full per-shadow signature is valid during normal focus/hover frames too;
			// any changed source/camera pose falls back to live rendering immediately.
			this.ground.draw(renderer, this.carouselCamera, this.exitOpacity,
				true, this.stagedSignature(renderer), this.stagedPreparing, warmOutput);
			this.draw(renderer, 'rear', warmOutput);
		}, this.exitOpacity === 0);
	}

	/** Warm the existing Low material passes in an offscreen preparation target. */
	renderForPreparation(renderer: THREE.WebGPURenderer) {
		const visible = [...this.actors.values()].filter(actor => actor.root.visible);
		this.geometryFade.render(renderer, 0.5, () => {
			const fog = this.scene.fog;
			try {
				// Three shares a mesh/material/context owner across cameras. Rendering a
				// Carousel mesh with List fog replaces its live no-fog owner and bindings.
				for (const actor of visible) actor.root.visible = !actor.pose;
				if (visible.some(actor => !actor.pose)) renderer.render(this.scene, this.camera);
				for (const actor of visible) actor.root.visible = Boolean(actor.pose);
				if (visible.some(actor => actor.pose)) {
					this.scene.fog = null;
					renderer.render(this.scene, this.carouselCamera);
				}
			} finally {
				this.scene.fog = fog;
				for (const actor of visible) actor.root.visible = true;
			}
		});
	}

	/** Applies only to outgoing list actors; the shared handoff geometry keeps its authored alpha. */
	setExitOpacity(opacity: number, active = false) {
		this.exitOpacity = Number.isFinite(opacity) ? Math.min(1, Math.max(0, opacity)) : 0;
		this.transitionActive = active;
		if (active) this.cancelActivationFocusRequest();
		this.invalidate();
	}

	capture(spatialElementId: string, occurrence?: string) {
		const actor = [...this.actors.values()].find(
			(item) =>
				item.spatialElementId === spatialElementId &&
				this.desired.has(item.key) &&
				(occurrence
					? item.occurrence === occurrence
					: !item.occurrence || item.card?.hasAttribute('data-catalog-selected'))
		);
		if (!actor?.rendered || !actor.root.visible) return false;
		this.stagedSourceCapture = undefined;
		this.finishHandoff();
		this.handoffPoint = undefined;
		actor.model.updateWorldMatrix(true, true);
		const camera = actor.pose ? this.carouselCamera : this.camera;
		this.handoffScene.fog = actor.pose ? null : this.scene.fog;
		camera.updateMatrixWorld();
		const sourceModel = actor.model.matrixWorld.clone();
		const sourceClip = normalizeSpatialElementClipMatrix(
			new THREE.Matrix4()
				.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
				.multiply(sourceModel),
			actor.referencePoint
		);
		this.handoff = {
			sourceEnvironmentIntensity: this.scene.environmentIntensity,
			sourceEnvironment: this.scene.environment,
			actor,
			sourceClip,
			sourceModel,
			sourceCamera: camera.matrixWorld.clone()
		};
		applyCatalogMaterialOpacity(actor.materials, 1);
		actor.root.removeFromParent();
		this.handoffScene.add(actor.model);
		actor.model.matrixAutoUpdate = false;
		actor.model.matrix.copy(sourceModel);
		this.invalidate();
		return true;
	}

	/** Computes the known detail endpoint from an already prepared Low actor, before any route mounts. */
	getStagedDetailTarget(spatialElementId: string, occurrence: string | undefined, fit: LayoutRect,
		viewport: { width: number; height: number }, target?: StagedDockTargetOptions,
		coordinateSystem: THREE.PerspectiveCamera['coordinateSystem'] = THREE.WebGPUCoordinateSystem) {
		const actor = [...this.actors.values()].find(item => item.spatialElementId === spatialElementId &&
			this.desired.has(item.key) && (occurrence ? item.occurrence === occurrence :
				!item.occurrence || item.card?.hasAttribute('data-catalog-selected')));
		if (!actor?.rendered || !actor.root.visible) return;
		if (target && resolveDetailLayout(target.layout).dock) {
			return createStagedDockGeometry({ layout: target.layout, viewport,
				lowBounds: actor.detailLowBounds, lowBoundsPoints: actor.detailLowBoundsPoints, modelMatrix: actor.detailFrame,
				center: actor.detailBounds.getCenter(new THREE.Vector3()),
				camera: actor.stage.camera ?? {}, minimap: target.minimap, coordinateSystem });
		}
		return createStagedDetailGeometry(actor.detailBounds, actor.detailFrame, actor.stage.camera ?? {}, viewport, fit, coordinateSystem);
	}

	private stagedSignature(renderer: THREE.WebGPURenderer, warmOutput?: CatalogWarmOutputContext) {
		const size = renderer.getDrawingBufferSize(new THREE.Vector2());
		return `${this.stagedWarmRevision}:${innerWidth}:${innerHeight}:${size.x}:${size.y}:${renderer.coordinateSystem}:${this.scene.environment?.uuid ?? ''}${warmOutput ? `:${warmOutput.profileKey}` : ''}`;
	}
	private stagedCandidates(renderer: THREE.WebGPURenderer, warmOutput?: CatalogWarmOutputContext) {
		const signature = this.stagedSignature(renderer, warmOutput);
		return [...this.actors.values()].filter(actor => actor.rendered && actor.root.visible &&
			this.stagedMaterialReady(actor) &&
			this.stagedPrepared.get(actor) !== signature && this.stagedWarmFailed.get(actor) !== signature);
	}
	private stagedMaterialReady(actor: CatalogActor) {
		// Capture restores authored opacity. A still-fading carousel seat would
		// otherwise change transparent/depth-write pipeline variants at the click.
		return actor.materials.every(({ material, transparent, depthWrite }) =>
			material.transparent === transparent && material.depthWrite === depthWrite);
	}
	needsStagedPreparation(renderer: THREE.WebGPURenderer, warmOutput?: CatalogWarmOutputContext) {
		return (!warmOutput || warmOutput.isCurrent(renderer)) && !this.disposed && !this.stagedPreparing && !this.handoff && !this.stagedSourceFrozen &&
			(this.stagedCandidates(renderer, warmOutput).length > 0 || (this.groundPoseSettled &&
				this.ground.needsCachePreparation(this.carouselCamera, this.stagedSignature(renderer))));
	}
	isStagedDetailReady(spatialElementId: string, occurrence: string | undefined, renderer: THREE.WebGPURenderer, warmOutput?: CatalogWarmOutputContext) {
		const actor = [...this.actors.values()].find(item => item.spatialElementId === spatialElementId &&
			this.desired.has(item.key) && (occurrence ? item.occurrence === occurrence :
				!item.occurrence || item.card?.hasAttribute('data-catalog-selected')));
		return Boolean((!warmOutput || warmOutput.isCurrent(renderer)) && !this.stagedReadinessBlocked && actor?.rendered && actor.root.visible && this.stagedMaterialReady(actor) &&
			this.stagedPrepared.get(actor) === this.stagedSignature(renderer, warmOutput));
	}
	/** Idle-only: warm the exact existing Low fade and handoff passes before a click can claim them. */
	async prepareStagedNavigation(renderer: THREE.WebGPURenderer, warmOutput?: CatalogWarmOutputContext) {
		if (!this.needsStagedPreparation(renderer, warmOutput)) return;
		const actors = this.stagedCandidates(renderer, warmOutput), signature = this.stagedSignature(renderer, warmOutput);
		// Ground pixels are independent of the outer composite profile. Preserve their live-draw key.
		const groundSignature = this.stagedSignature(renderer);
		const warmRear = actors.some(actor => Boolean(actor.pose)) || (this.groundPoseSettled &&
			this.ground.needsCachePreparation(this.carouselCamera, groundSignature));
		this.stagedPreparing = true;
		this.stagedReadinessBlocked = true;
		const fog = this.scene.fog, environment = this.handoffScene.environment, handoffFog = this.handoffScene.fog;
		const exitOpacity = this.exitOpacity;
		// The mask target is shared. Leave it sized for the seat that receives focus.
		const outlines = actors.filter(actor => actor.pose && actor.clip && actor.renderRect)
			.sort((a, b) => Number(a === this.carouselSelection) - Number(b === this.carouselSelection));
		const hover = outlines.map(actor => actor.hover);
		const handoffCamera = this.handoffCamera.clone();
		try {
			try { const draw = () => withRendererState(renderer, () => {
				// The default keeps the real Canvas output variant. An opt-in scratch
				// context retains Canvas-semantic owners without drawing to a Canvas.
				renderer.setRenderTarget(warmOutput?.target ?? null);
				renderer.setScissor(0, 0, 0, 0); renderer.setScissorTest(true);
				// Exercise the actual output bands. A glass carousel renders its rear
				// actors into an RGBA8 backdrop before compositing, and defocused seats
				// use additional resolve passes. A direct scene render misses those
				// target/pipeline variants despite compiling the same model shaders.
				this.exitOpacity = 0.5;
				// Focus fires before Kit's beforeNavigate callback. Prepare its first
				// outline while idle so that pre-navigation frame cannot compile it.
				for (const actor of outlines) actor.hover = Math.max(actor.hover, 0.5);
				if (warmRear) {
					if (this.groundPoseSettled) this.ground.prepareCaches(renderer, this.carouselCamera, groundSignature);
					this.renderRear(renderer, warmOutput);
					this.ground.prepareWindingVariants(renderer, this.carouselCamera);
				}
				this.draw(renderer, 'front', warmOutput);
				// Normal focus bypasses the fade target. With glass it composites
				// into the backdrop instead of the Canvas, a different GPU pipeline.
				const backdrop = this.glass.activeBackdrop;
				for (const actor of outlines) {
					renderer.setRenderTarget(backdrop ?? warmOutput?.target ?? null);
					renderer.setScissor(0, 0, 0, 0); renderer.setScissorTest(true);
					this.outline.render(renderer, this.carouselCamera, actor.model, actor.renderRect!, actor.clip!,
						0.5, this.interactionTheme(), warmOutput);
				}
				if (backdrop && outlines.length) renderer.setRenderTarget(warmOutput?.target ?? null);
				this.handoffScene.environment = this.scene.environment;
				for (const actor of actors) {
					const model = actor.model, parent = model.parent;
					const matrix = model.matrix.clone(), auto = model.matrixAutoUpdate;
					model.updateWorldMatrix(true, true);
					const world = model.matrixWorld.clone();
					try {
						this.handoffScene.fog = actor.pose ? null : fog;
						this.handoffCamera.copy(actor.pose ? this.carouselCamera : this.camera);
						this.handoffCamera.coordinateSystem = renderer.coordinateSystem;
						this.handoffCamera.updateProjectionMatrix();
						this.handoffScene.add(model); model.matrixAutoUpdate = false; model.matrix.copy(world);
						model.matrixWorldNeedsUpdate = true;
						renderer.render(this.handoffScene, this.handoffCamera);
					} finally {
						if (parent) parent.add(model); else model.removeFromParent();
						model.matrixAutoUpdate = auto; model.matrix.copy(matrix); model.matrixWorldNeedsUpdate = true;
					}
				}
			}); if (warmOutput) warmOutput.borrow(renderer, draw); else draw(); } finally {
				// Restore borrowed scene state before yielding to GPU completion; a
				// normal render or fallback navigation can run while that wait is pending.
				this.exitOpacity = exitOpacity;
				outlines.forEach((actor, index) => { actor.hover = hover[index]; });
				this.scene.fog = fog; this.handoffScene.environment = environment; this.handoffScene.fog = handoffFog;
				this.handoffCamera.copy(handoffCamera);
				// Optional shadow pixels must not revoke already fenced actor readiness.
				// Keep preparation serialized, but unblock only after every borrowed
				// render/scene value is restored. New actor passes still await the fence.
				if (!actors.length) this.stagedReadinessBlocked = false;
			}
			const device = (renderer.backend as unknown as { device?: GPUDevice }).device;
			await device?.queue.onSubmittedWorkDone();
			if ((!warmOutput || warmOutput.isCurrent(renderer)) && !this.disposed && !this.handoff && !this.stagedSourceFrozen && signature === this.stagedSignature(renderer, warmOutput)) {
				this.stagedWarmups++;
				for (const actor of actors) if (this.actors.get(actor.key) === actor) this.stagedPrepared.set(actor, signature);
			}
		} catch (error) {
			this.stagedWarmFailures++;
			for (const actor of actors) this.stagedWarmFailed.set(actor, signature);
			throw error;
		} finally {
			this.stagedPreparing = false;
			this.stagedReadinessBlocked = false;
		}
	}
	freezeStagedSource() {
		this.stagedSourceFrozen = true;
		this.stagedSourceCapture = { front: {}, rear: {} };
	}
	private frozenSourceForBand(band: 'front' | 'rear', warmOutput?: CatalogWarmOutputContext) {
		const capture = this.stagedSourceCapture;
		if (!this.stagedSourceFrozen || !capture || this.stagedPreparing || warmOutput) return;
		// Frozen actors keep their pose, but projection, HDR or outline settings can
		// still change through the stage. Any such change ends reuse for this freeze.
		const fog = this.scene.fog as THREE.Fog | null;
		const signature = JSON.stringify([window.innerWidth, window.innerHeight,
			this.scene.environment?.uuid, this.scene.environment?.version, this.scene.environmentIntensity,
			fog?.color.getHex(), fog?.near, fog?.far, this.interactionTheme()]);
		if (capture.signature !== undefined && capture.signature !== signature) {
			this.stagedSourceCapture = undefined;
			return;
		}
		capture.signature = signature;
		return capture[band];
	}

	/** Move the existing glass mesh with the actual DOM quad, without resizing its resources. */
	setStagedPanel(card: HTMLElement, corners: CssProjectionQuad, width: number, height: number) {
		if (card.dataset.carouselSurface !== 'glass') return true;
		if (!this.glass.hasPanel(card)) return false;
		const matrix = sourceDomProjectiveMatrix(corners, width, height);
		if (!matrix) return false;
		const screenToWorld = new THREE.Matrix4().makeTranslation(-innerWidth / 2, this.carouselCenterY ?? innerHeight / 2, 0)
			.multiply(new THREE.Matrix4().makeScale(1, -1, 1));
		const planeToLocal = new THREE.Matrix4().makeTranslation(width / 2, height / 2, 0)
			.multiply(new THREE.Matrix4().makeScale(1, -1, 1));
		this.stagedPanel = { card, matrix: screenToWorld.multiply(new THREE.Matrix4().fromArray(matrix)).multiply(planeToLocal) };
		return true;
	}
	setStagedPanelOpacity(opacity: number) { this.stagedPanelOpacity = THREE.MathUtils.clamp(opacity, 0, 1); this.invalidate(); }
	finishStagedPanel() {
		this.stagedPanel = undefined; this.stagedSourceFrozen = false; this.stagedSourceCapture = undefined;
		this.stagedPanelOpacity = 1; this.invalidate();
	}

	/** Last submitted geometry position; diagnostics never advance animation or read DOM layout. */
	setDestinationSpatialElement(spatialElementId?: string) {
		if (spatialElementId !== this.destinationSpatialElement) this.destinationLoad = undefined;
		this.destinationSpatialElement = spatialElementId;
		if (!spatialElementId) this.destinationOccurrences.clear();
		this.invalidate();
	}

	setDestinationOccurrences(endpoints: { spatialElementId: string; occurrence?: string }[]) {
		this.destinationOccurrences = new Set(
			endpoints.map((p) => JSON.stringify([p.spatialElementId, p.occurrence]))
		);
		this.invalidate();
	}

	private isDestinationActor(actor: CatalogActor) {
		return (
			this.destinationOccurrences.has(JSON.stringify([actor.spatialElementId, actor.occurrence])) ||
			(actor.spatialElementId === this.destinationSpatialElement &&
				(!actor.occurrence || actor.card?.hasAttribute('data-catalog-selected')))
		);
	}

	getDestinationProjection(spatialElementId: string, occurrence?: string): SpatialElementProjection | undefined {
		const actor = [...this.actors.values()].find(
			(item) =>
				item.spatialElementId === spatialElementId &&
				(occurrence
					? item.occurrence === occurrence
					: !item.occurrence || item.card?.hasAttribute('data-catalog-selected'))
		);
		if (!actor?.slot?.isConnected) return;
		const rect = actor.slot.getBoundingClientRect();
		const visibleRect = actor.pose && actor.renderRect ? actor.renderRect : rect;
		if (
			rect.width <= 0 ||
			rect.height <= 0 ||
			(actor.pose
				? visibleRect.left + visibleRect.width <= 0 || visibleRect.top + visibleRect.height <= 0 ||
					visibleRect.left >= innerWidth || visibleRect.top >= innerHeight
				: rect.left < 0 || rect.top < 0 || rect.right > innerWidth || rect.bottom > innerHeight)
		)
			return;
		actor.model.updateWorldMatrix(true, true);
		const camera = actor.pose ? this.carouselCamera : this.camera;
		return {
			environmentIntensity: this.scene.environmentIntensity,
			fog: actor.pose ? null : this.scene.fog,
			viewportClip: actor.clip ? { ...actor.clip } : undefined,
			model: actor.model.matrixWorld.clone(),
			camera: camera.matrixWorld.clone(),
			clip: normalizeSpatialElementClipMatrix(
				new THREE.Matrix4()
					.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
					.multiply(actor.model.matrixWorld),
				new THREE.Vector3()
			)
		};
	}

	getHandoffPoint() {
		return this.handoff && this.handoffPoint ? { ...this.handoffPoint } : null;
	}

	/** Detach the last submitted moving element without releasing the actor's Low instance. */
	detachHandoff() {
		const handoff = this.handoff;
		if (!handoff) return;
		this.stagedSourceCapture = undefined;
		const actor = handoff.actor;
		const model = actor.model;
		model.updateWorldMatrix(true, true);
		const camera = this.handoffPoint
			? this.handoffCamera
			: actor.pose
				? this.carouselCamera
				: this.camera;
		camera.updateMatrixWorld();
		const projection = {
			fog: actor.pose ? null : this.scene.fog,
			viewportClip: actor.clip ? { ...actor.clip } : undefined,
			model: model.matrixWorld.clone(),
			camera: camera.matrixWorld.clone(),
			clip: normalizeSpatialElementClipMatrix(
				new THREE.Matrix4()
					.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
					.multiply(model.matrixWorld),
				new THREE.Vector3()
			),
			environmentIntensity: this.handoffPoint
				? this.handoffScene.environmentIntensity
				: handoff.sourceEnvironmentIntensity
		};
		this.handoff = undefined;
		if (this.actors.get(actor.key) === actor) this.actors.delete(actor.key);
		this.detachedInstances++;
		let released = false;
		const release = () => {
			if (released) return;
			released = true; this.detachedInstances--; this.disposeActor(actor);
		};
		return {
			model,
			projection,
			referencePoint: actor.referencePoint.clone(),
			environment: handoff.sourceEnvironment,
			highEnvironment: handoff.highEnvironment,
			release,
			/** A pre-commit cancellation returns the same prepared instance to its live source. */
			restore: () => {
				if (released) return false;
				if (this.disposed || !this.desired.has(actor.key) || !actor.slot?.isConnected) { release(); return false; }
				released = true; this.detachedInstances--;
				this.stagedSourceCapture = undefined;
				actor.model.matrixAutoUpdate = true; actor.model.updateMatrix();
				actor.view.add(actor.model); this.scene.add(actor.root);
				this.actors.set(actor.key, actor); this.layoutDirty = true; this.invalidate();
				return true;
			}
		};
	}

	setHandoffTarget(target: {
		camera: THREE.PerspectiveCamera;
		model: THREE.Object3D;
		progress: number;
		environmentIntensity?: number;
	}) {
		if (!this.handoff) return;
		this.handoff.target = target;
		this.invalidate();
	}

	setHighHandoff(
		high: THREE.Object3D | undefined,
		blend: SpatialElementRefinement | undefined,
		progress: number,
		environment?: THREE.Texture
	) {
		if (this.handoff)
			Object.assign(this.handoff, {
				high,
				blend,
				blendProgress: progress,
				highEnvironment: environment
			});
	}

	finishHandoff() {
		const handoff = this.handoff;
		if (!handoff) return;
		this.stagedSourceCapture = undefined;
		this.handoff = undefined;
		const actor = handoff.actor;
		applyCatalogMaterialOpacity(actor.materials, 1);
		if (this.desired.has(actor.key)) {
			applyCatalogMaterialOpacity(actor.materials, 1);
			actor.model.matrixAutoUpdate = true;
			actor.model.updateMatrix();
			actor.view.add(actor.model);
			this.scene.add(actor.root);
			this.layoutDirty = true;
		} else this.disposeActor(actor);
		for (const other of this.actors.values()) {
			if (!this.desired.has(other.key)) this.disposeActor(other);
		}
		this.invalidate();
	}

	/** Crossfade the stationary Low overlay against the revealed background hero. */
	setHandoffOpacity(opacity: number) {
		if (this.handoff) applyCatalogMaterialOpacity(this.handoff.actor.materials, opacity);
	}

	dispose() {
		this.stagedSourceCapture = undefined;
		this.cancelActivationFocusRequest();
		this.ground.dispose();
		this.glass.dispose();
		this.sectionSurfaces.dispose();
		this.depthBlur.dispose();
		this.geometryFade.dispose();
		this.outline.dispose();
		if (this.disposed) return;
		this.disposed = true;
		this.unsubscribeDeviceYaw();
		this.generation += 1;
		for (const request of this.requests) request.abort();
		this.requests.clear();
		this.handoff = undefined;
		for (const actor of this.actors.values()) this.disposeActor(actor);
		window.removeEventListener('pointermove', this.pointerMove);
		window.removeEventListener('pointerdown', this.pointerDown, true);
		window.removeEventListener('pointerup', this.pointerUp);
		window.removeEventListener('pointercancel', this.pointerUp);
		window.removeEventListener('focusin', this.focusChange);
		window.removeEventListener('focusout', this.focusChange);
		window.removeEventListener('pointerleave', this.pointerLeave);
		window.removeEventListener('blur', this.pointerLeave);
		window.removeEventListener('resize', this.resize);
		this.motion.removeEventListener('change', this.motionChange);
		window.removeEventListener(CATALOG_POSE_CHANGED, this.motionChange);
		this.layoutObserver.disconnect();
	}

	private createActor(
		key: string,
		brandId: string,
		spatialElementId: string,
		stage: SpatialElementScene,
		instance: SpatialElementAssetInstance,
		kind: 'grid' | 'carousel' = 'grid'
	): CatalogActor {
		const pair = resolveSpatialElementLodPair(stage.glb, stage.lodPair);
		const rotation = pair ? undefined : stage.model?.rotation;
		if (rotation)
			instance.scene.rotation.set(
				instance.scene.rotation.x + (rotation.x ?? 0),
				instance.scene.rotation.y + (rotation.y ?? 0),
				instance.scene.rotation.z + (rotation.z ?? 0)
			);
		applyModelMaterialOverrides(instance.scene, stage.model?.materialOverrides);
		const overrides = new Set<THREE.Material>();
		const gains = stage.model?.previewMaterialGain;
		const previews = gains && new Set<THREE.Material>();
		const excluded = new Set(stage.model?.excludeMeshes ?? []);
		instance.scene.traverse((object) => {
			if (!isMesh(object)) return;
			if (excluded.has(object.name)) object.visible = false;
			if (stage.model?.materialOverrides?.[object.name])
				getMeshMaterials(object).forEach((material) => overrides.add(material));
			// Instance materials are private, but several meshes may share one.
			if (previews) getMeshMaterials(object).forEach((material) => previews.add(material));
		});
		previews?.forEach((material) => lightPreviewMaterial(material, gains));
		const sourceBounds = getMeshBounds(instance.scene, (mesh) => !excluded.has(mesh.name));
		if (sourceBounds.isEmpty()) {
			for (const material of overrides) material.dispose();
			throw new Error('Catalog asset contains no spatialElement geometry');
		}
		const referencePoint = sourceBounds.getCenter(new THREE.Vector3());
		const model = new THREE.Group();
		let bounds: THREE.Box3;
		if (pair) {
			bounds = prepareSpatialElementFrame(model, instance.scene, pair, stage.model ?? {});
			referencePoint.set(0, 0, 0);
		} else {
			model.add(instance.scene);
			centerAndScale(model, (mesh) => !excluded.has(mesh.name));
			bounds = getMeshBounds(model, (mesh) => !excluded.has(mesh.name));
		}
		if (bounds.isEmpty()) {
			for (const material of overrides) material.dispose();
			throw new Error('Catalog asset contains no spatialElement geometry');
		}
		const detailLowBounds = getMeshBounds(model, (mesh) => !excluded.has(mesh.name));
		const detailLowBoundsPoints = getMeshBoundsPoints(model, (mesh) => !excluded.has(mesh.name));
		const radius = Math.max(bounds.getBoundingSphere(new THREE.Sphere()).radius, 0.001);
		const root = new THREE.Group();
		root.matrixAutoUpdate = false;
		const tilt = new THREE.Group();
		const view = new THREE.Group();
		const collectionPose = kind === 'carousel' ? stage.carouselView : stage.gridView;
		view.quaternion.copy(
			getCameraOrbitQuaternion(collectionPose?.azimuth ?? stage.camera?.azimuth, collectionPose?.elevation ?? stage.camera?.elevation).invert()
		);
		const supportPoints = kind === 'carousel' ? carouselSupport(model, view.quaternion) : [];
		const cardSupport = kind === 'carousel' ? undefined : new THREE.Vector3();
		if (cardSupport) {
			const vertex = new THREE.Vector3();
			model.updateMatrixWorld(true);
			model.traverseVisible((mesh) => {
				if (!isMesh(mesh)) return;
				const positions = mesh.geometry.getAttribute('position');
				for (let i = 0; i < (positions?.count ?? 0); i++) {
					mesh.getVertexPosition(i, vertex).applyMatrix4(mesh.matrixWorld).applyQuaternion(view.quaternion);
					extendCardSupport(cardSupport, vertex);
				}
			});
		}
		root.add(tilt);
		tilt.add(view);
		view.add(model);
		const materials = captureCatalogMaterialOpacity(model);
		applyCatalogMaterialOpacity(materials, 1);
		const hitCorners = [bounds.min.x, bounds.max.x].flatMap((x) =>
			[bounds.min.y, bounds.max.y].flatMap((y) =>
				[bounds.min.z, bounds.max.z].map((z) => new THREE.Vector3(x, y, z))
			)
		);
		return {
			key,
			brandId,
			spatialElementId,
			stage,
			instance,
			model,
			detailFrame: model.matrix.clone(),
			detailBounds: bounds.clone(),
			detailLowBounds,
			detailLowBoundsPoints,
			root,
			tilt,
			view,
			viewOrientation: view.quaternion.clone(),
			presentationScale: Number.isFinite(collectionPose?.scale) && collectionPose!.scale! > 0 ? collectionPose!.scale! : 1,
			radius,
			hitCorners,
			fitCorners: hitCorners.map((corner) => corner.clone().applyQuaternion(view.quaternion)),
			cardSupport,
			supportPoints,
			cardScale: 1,
			entry: new ScenePointerEntry(),
			hover: 0,
			referencePoint,
			overrides,
			materials,
			scrollX: 0,
			scrollY: 0,
			rotationX: 0,
			rotationY: 0,
			deviceYaw: 0,
			devicePitch: 0,
			deviceRoll: 0,
			lift: 0,
			rendered: false
		};
	}

	private measureActors(scrollX: number, scrollY: number) {
		if (this.handoff || this.stagedSourceFrozen) return;
		const measured: Array<{ actor: CatalogActor; previousTransform: string }> = [];
		for (const actor of this.actors.values()) {
			const list = document.querySelector<HTMLElement>(
				`${catalogPageSelector}[data-brand-id="${CSS.escape(actor.brandId)}"]`
			);
			const previous = actor.slot;
			actor.slot =
				list?.querySelector<HTMLElement>(
					`[data-catalog-geometry][data-spatial-element-id="${CSS.escape(actor.spatialElementId)}"]${actor.occurrence ? `[data-catalog-occurrence="${CSS.escape(actor.occurrence)}"]` : ''}`
				) ?? undefined;
			actor.card =
				actor.slot?.closest<HTMLElement>('[data-catalog-card], [data-carousel-spatial-element]') ??
				undefined;
			if (actor.slot !== previous) {
				if (previous) this.layoutObserver.unobserve(previous);
				actor.drag?.dispose();
				actor.drag = undefined;
				actor.turn = undefined;
				actor.entry.update(0, 0);
				if (actor.card && actor.slot && !actor.pose) {
					const slot = actor.slot;
					actor.turn = this.turns.get(slot);
					actor.drag = cardRotation(actor.card, slot,
						() => actor.rendered && actor.root.visible && !this.transitionActive &&
							!this.stagedSourceFrozen && !this.handoff,
						(dx, dy, w, h, coasting) => {
							if (!actor.turn) this.turns.set(slot, actor.turn = new CardTurn());
							if (!coasting) this.invalidate();
							return actor.turn.move(dx, dy, w, h);
						}, () => this.invalidate());
				}
			}
			if (!actor.card || !actor.slot) continue;
			measured.push({ actor, previousTransform: actor.card.style.transform });
			actor.card.style.transform = 'none';
		}
		// Batch neutral-pose writes, measurements, and restoration to avoid per-card layout thrashing.
		const surfaces = new Map<HTMLElement, Rect>();
		// Measure once per layout invalidation, never during scrolling/rendering.
		const fullSections = measured.some(({ actor }) => actor.pose) ? Array.from(document.querySelectorAll<HTMLElement>(
			'.ps-section[data-background-size="full"]:not([data-background-color="transparent"])')) : [];
		const fullSurfaces = fullSections.map(section => {
			const { left, top, width, height } = section.getBoundingClientRect();
			return { left, top, width, height };
		});
		for (const { actor } of measured) {
			actor.cardRect = actor.card!.getBoundingClientRect();
			actor.slotRect = actor.slot!.getBoundingClientRect();
			if (!actor.pose) {
				this.layoutObserver.observe(actor.slot!);
				// Borrow only real media padding, retaining a gap at the edge.
				// Full-bleed overlays have no spare inset.
				const area = actor.slotRect, card = actor.cardRect;
				const inset = Math.max(0, Math.min(9, area.left - card.left - 2,
					card.left + card.width - area.left - area.width - 2, area.top - card.top - 2));
				actor.cardScale = cardMotionFit(actor.fitCorners, area.width, area.height,
					actor.presentationScale, actor.cardSupport, inset);
			}
			if (actor.pose) {
				const section = actor.card!.closest('[data-section-background-size]');
				const surface = section?.querySelector<HTMLElement>(':scope > .ps-section-surface');
				if (surface && !surfaces.has(surface)) {
					const { left, top, width, height } = surface.getBoundingClientRect();
					surfaces.set(surface, { left, top, width, height });
				}
				actor.sectionRect = surface ? carouselRenderClip(surfaces.get(surface)!, fullSurfaces,
					window.innerWidth, -scrollY, Math.max(document.documentElement.scrollHeight, window.innerHeight) - scrollY,
					fullSections.includes(section as HTMLElement)) : undefined;
				actor.hitTarget = actor.card!.querySelector<HTMLElement>('.spatial-element-target') ?? undefined;
				const panel = actor.card!.querySelector<HTMLElement>('.summary') ?? undefined;
				if (actor.summaryPanel && actor.summaryPanel !== panel)
					this.layoutObserver.unobserve(actor.summaryPanel);
				actor.summaryPanel = panel;
				actor.summarySize = panel ? { width: panel.offsetWidth, height: panel.offsetHeight } : undefined;
				actor.summaryOrigin = panel ? { x: panel.offsetLeft ?? 0, y: panel.offsetTop ?? 0 } : undefined;
				// Summary content can resize without changing its section's fixed height.
				if (panel) this.layoutObserver.observe(panel);
			}
			actor.scrollX = scrollX;
			actor.scrollY = scrollY;
		}
		this.sectionSurfaces.sync(surfaces, scrollX, scrollY);
		for (const { actor, previousTransform } of measured)
			actor.card!.style.transform = previousTransform;
		this.layoutDirty = false;
	}

	private renderHandoff(renderer: THREE.WebGPURenderer) {
		const handoff = this.handoff!;
		const target = handoff.target;
		// Otherwise Renderer would replace the custom projection on its first WebGPU draw.
		this.handoffCamera.coordinateSystem = renderer.coordinateSystem;
		if (target && target.camera.coordinateSystem !== renderer.coordinateSystem) {
			target.camera.coordinateSystem = renderer.coordinateSystem;
			target.camera.updateProjectionMatrix();
		}
		const progress = THREE.MathUtils.clamp(target?.progress ?? 0, 0, 1);
		this.handoffScene.environmentIntensity = THREE.MathUtils.lerp(
			handoff.sourceEnvironmentIntensity,
			target?.environmentIntensity ?? 0.5,
			progress
		);
		target?.model.updateWorldMatrix(true, true);
		target?.camera.updateMatrixWorld();
		const targetModel = target?.model.matrixWorld ?? handoff.sourceModel;
		const targetCamera = target?.camera.matrixWorld ?? handoff.sourceCamera;
		const targetClip = target
			? normalizeSpatialElementClipMatrix(
					new THREE.Matrix4()
						.multiplyMatrices(target.camera.projectionMatrix, target.camera.matrixWorldInverse)
						.multiply(targetModel),
					handoff.actor.referencePoint
				)
			: handoff.sourceClip;
		const modelWorld = interpolatePose(handoff.sourceModel, targetModel, progress);
		const cameraWorld = interpolatePose(handoff.sourceCamera, targetCamera, progress);
		handoff.actor.model.matrix.copy(modelWorld);
		handoff.actor.model.matrixWorldNeedsUpdate = true;
		cameraWorld.decompose(
			this.handoffCamera.position,
			this.handoffCamera.quaternion,
			this.handoffCamera.scale
		);
		this.handoffCamera.updateMatrixWorld();
		getSpatialElementHandoffProjection(
			handoff.sourceClip,
			targetClip,
			progress,
			modelWorld,
			this.handoffCamera.matrixWorld,
			{
				sourceModel: handoff.sourceModel,
				sourceCamera: handoff.sourceCamera,
				targetModel,
				targetCamera,
				reference: handoff.actor.referencePoint
			},
			this.handoffCamera.projectionMatrix
		);
		this.handoffCamera.projectionMatrixInverse.copy(this.handoffCamera.projectionMatrix).invert();
		renderer.clearDepth();
		if (handoff.high && handoff.blend && (handoff.blendProgress ?? 0) > 0) {
			const high = handoff.high;
			const parent = high.parent;
			const visibility = high.visible;
			const children = [...handoff.actor.model.children];
			const environment = this.handoffScene.environment;
			handoff.actor.model.add(high);
			try {
				handoff.blend.render(
					renderer,
					(useHigh) => {
						for (const child of children) child.visible = !useHigh;
						high.visible = useHigh;
						this.handoffScene.environment = useHigh
							? (handoff.highEnvironment ?? environment)
							: environment;
						renderer.clear();
						renderer.render(this.handoffScene, this.handoffCamera);
					},
					false,
					handoff.blendProgress
				);
			} finally {
				for (const child of children) child.visible = true;
				if (parent) parent.add(high);
				else high.removeFromParent();
				high.visible = visibility;
				this.handoffScene.environment = environment;
			}
		} else renderer.render(this.handoffScene, this.handoffCamera);
		const point = handoff.actor.referencePoint
			.clone()
			.applyMatrix4(handoff.actor.model.matrixWorld)
			.project(this.handoffCamera);
		this.handoffPoint = {
			x: ((point.x + 1) * window.innerWidth) / 2,
			y: ((1 - point.y) * window.innerHeight) / 2
		};
	}

	private disposeActor(actor: CatalogActor) {
		this.stagedSourceCapture = undefined;
		this.outline.release(actor.model);
		actor.drag?.dispose();
		if (actor.summaryPanel) this.layoutObserver.unobserve(actor.summaryPanel);
		actor.root.removeFromParent();
		actor.model.removeFromParent();
		if (actor.slot) this.layoutObserver.unobserve(actor.slot);
		if (actor.card && !actor.pose) setCardProximity(actor.card, 0);
		actor.card?.removeAttribute('data-catalog-model-ready');
		for (const material of actor.overrides) material.dispose();
		actor.instance.dispose();
		if (this.actors.get(actor.key) === actor) this.actors.delete(actor.key);
	}
}

export function interpolatePose(source: THREE.Matrix4, target: THREE.Matrix4, progress: number) {
	if (progress === 0) return source.clone();
	if (progress === 1) return target.clone();
	const position = new THREE.Vector3();
	const rotation = new THREE.Quaternion();
	const scale = new THREE.Vector3();
	const targetPosition = new THREE.Vector3();
	const targetRotation = new THREE.Quaternion();
	const targetScale = new THREE.Vector3();
	source.decompose(position, rotation, scale);
	target.decompose(targetPosition, targetRotation, targetScale);
	return new THREE.Matrix4().compose(
		position.lerp(targetPosition, progress),
		rotation.slerp(targetRotation, progress),
		scale.lerp(targetScale, progress)
	);
}
