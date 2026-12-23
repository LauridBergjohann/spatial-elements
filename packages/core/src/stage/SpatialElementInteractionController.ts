import { InspectionRaycast } from './InspectionRaycast.js';
import { InspectionGesture } from './InspectionGesture.js';
import { TouchModelInertia } from './TouchModelInertia.js';
import type { SpatialInspectionHit } from '../spatial-element/spatialInspection.js';
import { detailWheelOwner, forwardDetailWheel } from './detailInput.js';
import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Mesh } from 'three';
import { recreateOrbitControlsForExternalNavigation } from './OrbitControlsInterop.js';
import { WHEEL_ZOOM_DAMPING, ZOOM_RESET_DAMPING } from './stageConstants.js';
import { isStageUiTarget } from './stageDom.js';
import {
	getCameraZoomFocus,
	getCameraZoomReferenceDistance,
	getEffectiveCameraDistance,
	getWheelZoomTargetDistance,
	normalizeWheelZoomDelta,
	getViewResetDuration,
	getViewResetInterpolation,
	getStageUiFocus
} from './stageMath.js';
import { markStageScrollInput } from './scrollFrame.js';
import type { SpaceMouseAdapter, SpaceMouseNavigationUpdate } from './SpaceMouseAdapter.js';
import { dampAndSnap } from './damping.js';
import { MODEL_INPUT_EVENT, type ModelInputState } from './interactionGuidance.js';
import type { SpatialElementMediaItem } from '../spatial-element/types.js';
import { DetailWheelGesture, DETAIL_WHEEL_IDLE_MS } from './DetailWheelGesture.js';
import { TrackpadGesture } from './TrackpadGesture.js';
import { WheelZoomInput } from './WheelZoomInput.js';
import { getPanelFocusOpacity, getPanelFocusProgress, getPanelFocusFromProgress } from './panelFocusMath.js';
export interface SpatialElementInteractionPorts {
	inspection?: { empty?(): SpatialInspectionHit | undefined; active?(): boolean; pick(x: number, y: number): SpatialInspectionHit | undefined; hover(hit?: SpatialInspectionHit): void; select(hit: SpatialInspectionHit): boolean };
	onManualMovement?(): void;
	onSpaceMouseStateChange?: (state: import("./spaceMousePlatform.js").SpaceMouseState) => void;
	camera: THREE.PerspectiveCamera;
	canvas: HTMLCanvasElement;
	container: HTMLElement;
	cssRoot: HTMLElement;
	requestRender(): void;
	updateProjection(): void;
	readGeometry(): {
		poseOwner: 'page' | 'transition' | 'none';
		visible: boolean;
		viewport: THREE.Vector4;
		bounds: THREE.Box3;
		detail?: { media: SpatialElementMediaItem['kind']; split: boolean; paneHidden: boolean; paneLeft: number; contentTop?: number; uiFocus?: number };
	};
}
/** Owns user navigation state; consumes the facade clock and never creates a RAF loop. */
export class SpatialElementInteractionController {
	private disposed = false;
	private readonly touchInertia = new TouchModelInertia();
	private readonly touchPan = new THREE.Vector3();
	private readonly touchOrbit = new THREE.Spherical();
	private readonly touchOffset = new THREE.Vector3();
	private readonly inspectionGesture = new InspectionGesture();
	private readonly wheelGesture = new DetailWheelGesture();
	private lastWheelTime = -Infinity;
	private lastWheelCtrlKey = false;
	private cancelledWheelUntil = -Infinity;
	private cancelledWheelCtrlKey = false;
	private pinch?: { distance: number; zoom: boolean; pan: boolean };
	private zoomAnchor?: { point: THREE.Vector3; client: THREE.Vector2; until: number };
	private tap?: { id: number; x: number; y: number; time: number };
	private pendingZoomClick?: { x: number; y: number; time: number; selected: boolean };
	private firstZoomClick?: { x: number; y: number; time: number; zoomed: boolean };
	private doubleClickReady = false;
	private touchTap?: { id: number; x: number; y: number; time: number; scrollY: number };
	private previousTouchTap?: { x: number; y: number; time: number; scrollY: number; zoomed: boolean };
	private zoomScroll?: { focus: number; scrollY: number; uiProgress: number };
	private previousZoomFocus = 0;
	private readonly trackpadGesture = new TrackpadGesture();
	private readonly wheelZoomInput = new WheelZoomInput();
	private stopWheelZoomInput?: () => void;
	private fullscreen = false;
	private _viewportCentering = 0;
	private _viewStartCentering = 0;
	private _viewEndCentering = 0;
	get viewportCentering() { return this._viewportCentering; }
	setFullscreen(fullscreen: boolean) {
		this.touchInertia.stop();
		this.clearTapSequence();
		this.fullscreen = fullscreen;
		this.cancelledWheelUntil = -Infinity;
		this.wheelGesture.reset();
		this.clearWheelZoom();
		this._viewResetActive = false;
		this._pointer.active = false;
		this.setModelHover(false);
		this.clearZoomReset();
		this.updateControlsAvailability();
		this.requestRender();
	}
	constructor(private readonly ports: SpatialElementInteractionPorts) {
		this._initialCameraFov = this._viewResetStartFov = ports.camera.fov;
	}
	private get camera() {
		return this.ports.camera;
	}
	private get backgroundCanvas() {
		return this.ports.canvas;
	}
	private get container() {
		return this.ports.container;
	}
	private get canInteract() {
		return this.ports.readGeometry().poseOwner === 'page';
	}
	private get stageViewportVisible() {
		return this.ports.readGeometry().visible;
	}
	private get viewportFrame() {
		return this.ports.readGeometry().viewport;
	}
	private get modelBounds() {
		return this.ports.readGeometry().bounds;
	}
	private requestRender() {
		this.ports.requestRender();
	}
	private updateStageCameraProjection() {
		this.ports.updateProjection();
	}
	initialize() {
		this._controls = this.createControls();
		if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
			this.stopWheelZoomInput = this.wheelZoomInput.connect(window, (delta, x, y) => {
				if (!this._controls || !this.canInteract || !this.ports.readGeometry().detail ||
					this.pinch || this.nativeTouch || this.detailTouch || this._interactionPointers.size) return false;
				if (delta) {
					this.touchInertia.stop();
					this.inspectionGesture.cancel();
					this.clearTapSequence();
					this.queueDolly(normalizeWheelZoomDelta(delta, 0, true),
						Number.isFinite(x) ? x : window.innerWidth / 2,
						Number.isFinite(y) ? y : window.innerHeight / 2);
				}
				return true;
			});
		}
		this.reducedMotion = typeof window === 'undefined' ? undefined : window.matchMedia?.('(prefers-reduced-motion: reduce)');
		this.reducedMotion?.addEventListener('change', this.motionPreferenceChanged);
	}
	releasePage() {
		this.touchInertia.stop();
		this.inspectionHover = this.nativeTouch = false;
		this.inspectionGesture.cancel(); this.ports.inspection?.hover();
		this.sectionZoomReference = undefined; this.detailTouch = undefined; this.suppressTouchClickUntil = 0;
		this.trackpadGesture.reset();
		this.wheelZoomInput.resetGesture();
		this.lastWheelTime = this.cancelledWheelUntil = -Infinity;
		this._viewportCentering = 0;
		this.tap = undefined;
		this.clearTapSequence();
		this.wheelGesture.reset();
		this.endPinch();
		this.zoomScroll = undefined;
		this.previousZoomFocus = 0;
		this._interactionPointers.clear();
		this._pointer.active = false;
		this.clearWheelZoom();
		this._zoomResetTargetDistance = undefined;
		this._viewResetActive = false;
		this._modelHover = this._modelInteractionActive = false;
		this.notifyModelInput();
		if (!this.disposed) this.recreateOrbitControls();
	}
	dispose() {
		this.releasePickIndex();
		this.touchInertia.stop();
		this.disposed = true;
		this.stopWheelZoomInput?.();
		this.reducedMotion?.removeEventListener('change', this.motionPreferenceChanged);
		this._controls?.removeEventListener('change', this._controlsChange);
		this._controls?.dispose();
		this.disconnectSpaceMouse();
	}
	captureInitialView() {
		if (!this._controls) return;
		this._initialCameraPosition.copy(this.camera.position);
		this._initialControlsTarget.copy(this._controls.target);
		this._initialCameraFov = this.camera.fov;
		this._initialViewCaptured = true;
	}
	setFocusRange(rest: number, close: number) {
		this._focusRestDistance = rest;
		this._focusCloseDistance = close;
	}
	/** Keep pending navigation in the new fitted range without initiating page reveal. */
	rebaseViewportZoom(previousMin: number, previousMax: number) {
		if (!this._controls) return;
		if (this.sectionZoomReference !== undefined) this.sectionZoomReference *= this._controls.maxDistance / previousMax;
		const remap = (distance: number) => THREE.MathUtils.lerp(this._controls!.maxDistance,
			this._controls!.minDistance, THREE.MathUtils.clamp((previousMax - distance) /
				Math.max(previousMax - previousMin, 0.001), 0, 1));
		if (this._wheelZoomTargetDistance !== undefined) this._wheelZoomTargetDistance = remap(this._wheelZoomTargetDistance);
		if (this._zoomResetTargetDistance !== undefined) this._zoomResetTargetDistance = remap(this._zoomResetTargetDistance);
		if (this._zoomResetStartDistance !== undefined) this._zoomResetStartDistance = remap(this._zoomResetStartDistance);
		this.previousZoomFocus = this.getRevealFocus();
	}
	stopViewReset() {
		this._viewResetActive = false;
	}
	private readonly pickIndex = new InspectionRaycast();
	private pickPreparation?: number;
	private releasePickIndex() {
		if (this.pickPreparation !== undefined) window.cancelIdleCallback(this.pickPreparation);
		this.pickPreparation = undefined;
		this.pickIndex.clear();
	}
	setPickTargets(model: THREE.Object3D | undefined, include: (mesh: Mesh) => boolean) {
		this.releasePickIndex();
		this._modelPickTargets.length = 0;
		model?.traverse((child) => {
			if ((child as Mesh).isMesh && include(child as Mesh))
				this._modelPickTargets.push(child as Mesh);
		});
		// Prepare only dense, static meshes. Keep the existing exact raycast
		// until the idle task has finished, including during Low/High handoffs.
		if (!model || typeof window === 'undefined' || !window.requestIdleCallback) return;
		const pending = new Map<THREE.BufferGeometry, Mesh>();
		let budget = 150_000;
		for (const mesh of this._modelPickTargets) {
			if (mesh.raycast !== THREE.Mesh.prototype.raycast || mesh.morphTargetInfluences?.length ||
				'isSkinnedMesh' in mesh || 'isInstancedMesh' in mesh || pending.has(mesh.geometry)) continue;
			const triangles = (mesh.geometry.index?.count ?? mesh.geometry.attributes.position?.count ?? 0) / 3;
			if (triangles < 2000 || triangles > budget) continue;
			pending.set(mesh.geometry, mesh);
			budget -= triangles;
		}
		const meshes = pending.values();
		const schedule = () => {
			const mesh = meshes.next().value;
			if (!mesh) return;
			this.pickPreparation = window.requestIdleCallback(() => {
				this.pickPreparation = undefined;
				this.pickIndex.prepare(mesh);
				schedule();
			});
		};
		schedule();
	}
	private readonly _raycaster = new THREE.Raycaster();
	private readonly _pointerNdc = new THREE.Vector2();
	private readonly _wheelZoomDirection = new THREE.Vector3();
	private readonly _wheelZoomForward = new THREE.Vector3();
	private readonly zoomAnchorPlane = new THREE.Plane();
	private readonly zoomAnchorNormal = new THREE.Vector3();
	private readonly zoomAnchorIntersection = new THREE.Vector3();
	private readonly zoomAnchorShift = new THREE.Vector3();
	private advancingOrbit = false;
	private readonly beforeOrbit = new THREE.Vector3();
	private readonly beforeTarget = new THREE.Vector3();
	private readonly beforeRotation = new THREE.Quaternion();
	private readonly _controlsChange = () => {
		if (!this.advancingOrbit) this.requestRender();
	};

	/** Spherical reconstruction can exceed maxDistance by one ULP. OrbitControls
	 * then reports a zoom on every update even at an identical pose. The frame
	 * already in progress owns its change event and schedules any real damping. */
	private advanceOrbit() {
		const controls = this._controls;
		if (!controls) return false;
		const camera = this.camera;
		this.beforeOrbit.copy(camera.position);
		this.beforeTarget.copy(controls.target);
		this.beforeRotation.copy(camera.quaternion);
		this.advancingOrbit = true;
		try {
			if (!controls.update()) return false;
			return this.beforeOrbit.distanceToSquared(camera.position) > 1e-22 ||
				this.beforeTarget.distanceToSquared(controls.target) > 1e-22 ||
				1 - Math.abs(this.beforeRotation.dot(camera.quaternion)) > 1e-14;
		} finally {
			this.advancingOrbit = false;
		}
	}
	private readonly _pointer = { x: 0, y: 0, active: false };
	private readonly _modelPickTargets: Mesh[] = [];
	private readonly _modelHits: THREE.Intersection[] = [];
	private readonly _spaceMouseMatrix = new THREE.Matrix4();
	private readonly _spaceMouseScale = new THREE.Vector3();
	private readonly _spaceMouseDirection = new THREE.Vector3();
	private readonly _spaceMouseFrustumMin = new THREE.Vector2();
	private readonly _spaceMouseFrustumMax = new THREE.Vector2();
	private _controls?: OrbitControls;
	private _spaceMouse?: SpaceMouseAdapter;
	private _spaceMouseConnecting = false;
	private spaceMouseGeneration = 0;
	private spaceMouseAbort?: AbortController;
	private _spaceMouseMoving = false;
	private spaceMouseRevealPending = false;
	private _modelHover = false;
	private inspectionHover = false;
	private _modelInteractionActive = false;
	private readonly _interactionPointers = new Map<number, { x: number; y: number }>();
	private readonly touchSphere = new THREE.Sphere();
	private reducedMotion?: MediaQueryList;
	private readonly motionPreferenceChanged = () => {
		this.touchInertia.stop();
		this.requestRender();
	};
	private _focusRestDistance = 1;
	private _focusCloseDistance = 0.4;
	private _zoomResetTargetDistance?: number;
	private _zoomResetStartDistance?: number;
	private _zoomResetScrollDistance = 0;
	private _wheelZoomTargetDistance?: number;
	private _wheelZoomOut = false;
	private readonly _initialCameraPosition = new THREE.Vector3();
	private readonly _initialControlsTarget = new THREE.Vector3();
	private _initialCameraFov = 45;
	private _initialViewCaptured = false;
	private _viewResetActive = false;
	private readonly _viewResetStartCameraPosition = new THREE.Vector3();
	private readonly _viewResetStartControlsTarget = new THREE.Vector3();
	private _viewResetStartFov = 45;
	private _viewResetElapsed = 0;
	private _viewResetDuration = 0;
	private readonly _viewEndPosition = new THREE.Vector3();
	private readonly _viewEndTarget = new THREE.Vector3();
	private _viewEndFov = 45;
	resetView() {
		this.touchInertia.stop();
		if (!this._controls || !this._initialViewCaptured) return;
		this._viewEndCentering = 0;
		this._viewEndPosition.copy(this._initialCameraPosition);
		this._viewEndTarget.copy(this._initialControlsTarget);
		this._viewEndFov = this._initialCameraFov;
		this.startViewAnimation();
	}
	private startViewAnimation() {
		if (!this._controls) return;
		this.ports.onManualMovement?.();
		// A click supersedes the previous wheel burst, including hardware/trackpad
		// inertia delivered after pointerup. A fresh burst still interrupts normally.
		if (performance.now() - this.lastWheelTime < DETAIL_WHEEL_IDLE_MS) {
			this.cancelledWheelUntil = this.lastWheelTime + DETAIL_WHEEL_IDLE_MS;
			this.cancelledWheelCtrlKey = this.lastWheelCtrlKey;
		}
		this.wheelGesture.reset();

		this.clearWheelZoom();
		this.clearZoomReset();
		this._viewResetStartCameraPosition.copy(this.camera.position);
		this._viewResetStartControlsTarget.copy(this._controls.target);
		this._viewResetStartFov = this.camera.fov;
		this._viewStartCentering = this._viewportCentering;
		this._viewResetElapsed = 0;
		this._viewResetDuration = getViewResetDuration(this.getZoomFocusFactor());
		this._viewResetActive = true;
		this.requestRender();
	}
	/** A tap reaches the shared UI/minimap endpoint; another tap restores the fitted view. */
	private toggleEnlargedView() {
		if (!this._controls || !this._initialViewCaptured) return;
		if (this.getEffectiveCameraDistance() < this._controls.maxDistance - 0.001) {
			this.resetView();
			return;
		}
		this.normalizeCameraFovForOrbitControls();
		// The camera focus is eased; solve its clearance endpoint rather than
		// zooming all the way to the minimum distance or starting a second UI clock.
		if (!this.ports.readGeometry().detail?.split && window.scrollY > 0 && !this.zoomScroll) {
			this.zoomScroll = { focus: this.getRevealFocus(), scrollY: window.scrollY,
				uiProgress: getPanelFocusProgress(this.getUiFocus(this.getZoomFocusFactor())) };
		}
		let near = this._controls.minDistance, far = this._controls.maxDistance;
		for (let i = 0; i < 32; i++) {
			const distance = (near + far) / 2;
			const focus = getCameraZoomFocus(distance, this._initialCameraFov, this._initialCameraFov,
				this._focusCloseDistance, this._focusRestDistance);
			if (this.getUiFocus(focus, distance) >= 0.96) near = distance;
			else far = distance;
		}
		this._viewEndTarget.copy(this._initialControlsTarget);
		this._viewEndPosition.copy(this.camera.position).sub(this._controls.target).setLength(near).add(this._viewEndTarget);
		this._viewEndFov = this._initialCameraFov;
		this._viewEndCentering = 1;
		this.startViewAnimation();
	}
	createControls() {
		const controls = new OrbitControls(this.camera, this.backgroundCanvas);
		controls.enableDamping = true;
		controls.dampingFactor = 0.06;
		controls.zoomToCursor = true;
		if (this.ports.readGeometry().detail) {
			controls.touches = { ONE: null!, TWO: null! };
		}
		controls.enabled = false;
		controls.addEventListener('change', this._controlsChange);
		// Single-finger background gestures retain native page scrolling. The shell
		// blocks browser magnification; detail pinch gestures are routed below.
		this.backgroundCanvas.style.touchAction = 'manipulation';

		return controls;
	}
	async initializeSpaceMouse() {
		if (
			!this._controls ||
			!this._initialViewCaptured ||
			this._spaceMouse ||
			this._spaceMouseConnecting ||
			this.disposed
		)
			return;
		this._spaceMouseConnecting = true;
		const generation = ++this.spaceMouseGeneration;
		this.spaceMouseAbort = new AbortController();

		this.ports.onSpaceMouseStateChange?.('connecting');
		try {
			const { SpaceMouseAdapter } = await import('./SpaceMouseAdapter.js');
			if (this.disposed || generation !== this.spaceMouseGeneration) return;
			const adapter = await SpaceMouseAdapter.connect({
				onStateChange: (state) => { if (!this.disposed && generation === this.spaceMouseGeneration) this.ports.onSpaceMouseStateChange?.(state); },
				signal: this.spaceMouseAbort.signal,
				// The SDK follows focus/blur on this target. Canvas focus hands the device
				// back to browser scrolling as soon as another part of the page is clicked.
				viewport: window,
				applicationName: 'Spatial Panels SpatialElement Viewer',
				getViewMatrix: () => {
					this.camera.updateMatrixWorld(true);
					return [...this.camera.matrixWorld.elements];
				},
				getFov: () => THREE.MathUtils.degToRad(this.camera.fov),
				getViewFrustum: () => this.getSpaceMouseViewFrustum(),
				getViewTarget: () => this._controls?.target.toArray() ?? [0, 0, 0],
				getModelExtents: () => [
					this.modelBounds.min.x,
					this.modelBounds.min.y,
					this.modelBounds.min.z,
					this.modelBounds.max.x,
					this.modelBounds.max.y,
					this.modelBounds.max.z
				],
				applyNavigationUpdate: (update) => this.applySpaceMouseNavigationUpdate(update),
				onMotionChange: (moving) => this.setSpaceMouseMoving(moving)
			});
			if (this.disposed || generation !== this.spaceMouseGeneration) {
				adapter.dispose();
				return;
			}
			this._spaceMouseConnecting = false;
			this._spaceMouse = adapter;
		} catch {
			if (!this.disposed && generation === this.spaceMouseGeneration) {
				this._spaceMouseConnecting = false;
				this.ports.onSpaceMouseStateChange?.('unavailable');
			}
		}
	}
	disconnectSpaceMouse() {
		this.spaceMouseGeneration++;
		this.ports.onSpaceMouseStateChange?.('idle');
		this.spaceMouseAbort?.abort();
		this.spaceMouseAbort = undefined;
		this._spaceMouseConnecting = false;
		this._spaceMouse?.dispose();
		this._spaceMouse = undefined;
		this.setSpaceMouseMoving(false);
	}
	getSpaceMouseViewFrustum() {
		this.updateStageCameraProjection();
		this.camera.getViewBounds(
			this.camera.near,
			this._spaceMouseFrustumMin,
			this._spaceMouseFrustumMax
		);

		return [
			this._spaceMouseFrustumMin.x,
			this._spaceMouseFrustumMax.x,
			this._spaceMouseFrustumMin.y,
			this._spaceMouseFrustumMax.y,
			this.camera.near,
			this.camera.far
		];
	}
	applySpaceMouseNavigationUpdate(update: SpaceMouseNavigationUpdate) {
		if (!this._controls || this.disposed || !this.canInteract) return;
		const previousFocus = this.getZoomFocusFactor();
		const before = [...this.camera.position.toArray(), ...this._controls.target.toArray(), ...this.camera.quaternion.toArray(), this.camera.fov];

		this.clearWheelZoom();
		this.clearZoomReset();
		this._viewResetActive = false;
		const previousTargetDistance = this.camera.position.distanceTo(this._controls.target);
		const previousTarget = this._controls.target.clone();
		const previousDirection = this.camera.position.clone().sub(previousTarget).normalize();

		if (update.viewMatrix) {
			this._spaceMouseMatrix.fromArray(update.viewMatrix);
			this._spaceMouseMatrix.decompose(
				this.camera.position,
				this.camera.quaternion,
				this._spaceMouseScale
			);
			this.camera.scale.set(1, 1, 1);
		}

		if (update.target) {
			this._controls.target.fromArray(update.target);
		} else if (update.viewMatrix) {
			this.camera.getWorldDirection(this._spaceMouseDirection);
			this._controls.target
				.copy(this.camera.position)
				.addScaledVector(this._spaceMouseDirection, Math.max(previousTargetDistance, 0.001));
		}

		if (update.fov !== undefined) {
			this.camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(update.fov), 1, 179);
		}

		if (this.ports.readGeometry().detail && (update.viewMatrix || update.target)) {
			// 3DxWare can dolly camera and target together. Keep the orbit focus at
			// its depth instead of carrying it along the view axis: the camera pose
			// stays unchanged, while wheel and SpaceMouse share the same zoom distance.
			// The mean view axis cancels pure rotation; lateral pan remains untouched.
			const direction = this.camera.position.clone().sub(this._controls.target).normalize();
			const axis = previousDirection.add(direction).multiplyScalar(0.5);
			const dolly = this._controls.target.clone().sub(previousTarget).dot(axis);
			const distance = this.camera.position.distanceTo(this._controls.target) + dolly;
			this._controls.target.copy(this.camera.position).addScaledVector(direction, -distance);
			// A large driver step must stop before crossing the focus plane.
			if (distance < this._controls.minDistance) this.camera.position.copy(this._controls.target).addScaledVector(direction, this._controls.minDistance);
		}

		const distance = this.camera.position.distanceTo(this._controls.target);
		if (distance < this._controls.minDistance || distance > this._controls.maxDistance) {
			this.setCameraDistance(
				THREE.MathUtils.clamp(distance, this._controls.minDistance, this._controls.maxDistance)
			);
		}

		this.camera.updateProjectionMatrix();
		this.constrainEffectiveZoom();
		this.camera.lookAt(this._controls.target);
		this.camera.updateMatrixWorld(true);
		const after = [...this.camera.position.toArray(), ...this._controls.target.toArray(), ...this.camera.quaternion.toArray(), this.camera.fov];
		if (after.some((value, index) => Math.abs(value - before[index]) > 1e-8)) { this.ports.onManualMovement?.(); }
		if (!this.ports.readGeometry().detail && this.spaceMouseRevealPending && (update.viewMatrix || update.target || update.fov !== undefined)) {
			this.spaceMouseRevealPending = false;
			// Zoom reveals the document progressively. Rotation/pan still reveals an
			// offscreen viewer immediately, as it does not change the zoom clock.
			if (this.getZoomFocusFactor() <= previousFocus && !this.ports.readGeometry().detail?.split && window.scrollY > 0) {
				window.scrollTo({ top: 0, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
			}
		}
		this.requestRender();
	}
	setSpaceMouseMoving(moving: boolean) {
		if (moving) this.touchInertia.stop();
		if (moving) { this.inspectionGesture.cancel(); this.ports.inspection?.hover(); }
		if (this.disposed || (moving && !this.canInteract)) {
			this._spaceMouseMoving = false;
			return;
		}
		if (this._spaceMouseMoving === moving) return;

		if (moving) this.recreateOrbitControls();
		this._spaceMouseMoving = moving;
		this.spaceMouseRevealPending = moving;
		if (moving) {
			this.clearWheelZoom();
			this.clearZoomReset();
			this._viewResetActive = false;
		}
		this.updateControlsAvailability();
		this.requestRender();
	}
	recreateOrbitControls() {
		if (!this._controls) return;

		this._controls.removeEventListener('change', this._controlsChange);
		this._controls = recreateOrbitControlsForExternalNavigation(this._controls, () =>
			this.createControls()
		);
	}
	handlePointerMove(event: PointerEvent) {
		if (event.pointerType !== 'touch') this.inspectionGesture.move(event.pointerId, event.clientX, event.clientY);
		// A remaining finger resumes Orbit rotation. Do not keep pulling its old
		// two-finger anchor back into place while that rotation is being applied.
		if (event.pointerType === 'touch' && !this.pinch && this._interactionPointers.size === 1) this.clearWheelZoom();
		if (this.tap?.id === event.pointerId && Math.hypot(event.clientX - this.tap.x, event.clientY - this.tap.y) >= 6) this.tap = undefined;
		const start = this._interactionPointers.get(event.pointerId);
		if (start && (event.clientX !== start.x || event.clientY !== start.y)) {
			this._viewResetActive = false;
			this.cancelledWheelUntil = -Infinity;
			this.ports.onManualMovement?.(); this.needsOrbitReset = true;
			start.x = event.clientX; start.y = event.clientY;
		}
		if (event.pointerType !== 'mouse') {
			this.clearPointerHover();
			return;
		}
		const pointerChanged =
			!this._pointer.active ||
			this._pointer.x !== event.clientX ||
			this._pointer.y !== event.clientY;
		this._pointer.x = event.clientX;
		this._pointer.y = event.clientY;
		this._pointer.active = true;
		if (pointerChanged) this.requestRender();

		if (!this._modelInteractionActive && !this.fullscreen) {
			this.setModelHover(this.hitTestModel(event.clientX, event.clientY, event.target));
		}
	}
	handlePointerDown(event: PointerEvent) {
		if (event.pointerType === 'touch' && this.ports.readGeometry().detail) return;
		this.pendingZoomClick = undefined;
		if (this.ports.inspection) this.inspectionGesture.start(event.button === 0 && !this._interactionPointers.size ? this.pickInspection(event.clientX, event.clientY, true) : undefined,
			event.pointerId, event.clientX, event.clientY, performance.now(), window.scrollY);
		this.ports.inspection?.hover();
		this.tap = undefined;
		if (!this.fullscreen && this.ports.readGeometry().detail?.media === 'minimap' &&
			this._interactionPointers.size === 0 && (event.button === 0 || event.pointerType === 'touch') &&
			this.hitTestModel(event.clientX, event.clientY, event.target, true)) {
			this.tap = { id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now() };
		}
		if (event.pointerType !== 'mouse') this.clearPointerHover();
		// Once a model gesture owns contact, a second finger may land outside its
		// silhouette. Keep both fingers in the same orbit/pinch gesture.
		const hit =
			(event.pointerType === 'touch' && this._interactionPointers.size > 0) ||
			this.hitTestModel(event.clientX, event.clientY, event.target, event.pointerType === 'touch' && Boolean(this.ports.readGeometry().detail));
		if (hit) {
			this._interactionPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
			this.backgroundCanvas.focus({ preventScroll: true });
			this.clearWheelZoom();
			this.clearZoomReset();
			this.normalizeCameraFovForOrbitControls();
		}
		this._modelInteractionActive = this._interactionPointers.size > 0;
		this.setModelHover(event.pointerType === 'mouse' && hit);
		this.updateControlsAvailability();
		this.notifyModelInput();
		this.requestRender();
	}
	handlePointerUp(event: PointerEvent) {
		if (event.pointerType === 'touch' && event.type === 'pointercancel') {
			// The browser cancels pointer delivery when native panning takes over.
			// Retain ownership until every finger lifts, including later contacts.
			if (this.detailTouch?.owner === 'scroll' || this.detailTouch?.owner === 'ui') this.nativeTouch = true;
			this.detailTouch = undefined;
		}
		const inspectionHit = this.ports.inspection && event.pointerType !== 'touch' && event.type === 'pointerup'
			? this.inspectionGesture.finish(event.pointerId, event.clientX, event.clientY, performance.now(), window.scrollY) : undefined;
		if (event.type === 'pointercancel') this.inspectionGesture.cancel();
		// A part consumes single-click zoom, but the native click count must
		// still reach handleDoubleClick for a stationary pair on the model.
		const selected = !!inspectionHit &&
			this.pickInspection(event.clientX, event.clientY, true)?.targetId === inspectionHit.targetId &&
			!!this.ports.inspection?.select(inspectionHit);
		const tap = this.tap;
		this.tap = undefined;
		this._interactionPointers.delete(event.pointerId);
		this._modelInteractionActive = this._interactionPointers.size > 0;
		if (event.pointerType !== 'mouse') this.clearPointerHover();
		this.setModelHover(
			event.pointerType === 'mouse' &&
				event.type !== 'pointercancel' &&
				this.hitTestModel(event.clientX, event.clientY, event.target)
		);
		this.updateControlsAvailability();
		this.notifyModelInput();
		// The down event already picked the geometry. A moving/damped camera can
		// move that surface away before release; that does not cancel a stationary tap.
		if (tap?.id === event.pointerId && event.type === 'pointerup' && performance.now() - tap.time < 500 &&
			Math.hypot(event.clientX - tap.x, event.clientY - tap.y) < 6) {
			// Use the following native click's count to distinguish its second
			// release from a separate single click, without delaying the first.
			this.pendingZoomClick = { x: tap.x, y: tap.y, time: performance.now(), selected };
		}
		this.requestRender();
	}
	handleTouchStart(event: TouchEvent) {
		if (this.ports.readGeometry().detail) {
			const touch = event.touches[0];
			if (!this.detailTouch && event.touches.length === 1) this.inspectionGesture.start(this.pickInspection(touch.clientX, touch.clientY, true), touch.identifier, touch.clientX, touch.clientY, performance.now(), window.scrollY);
			else this.inspectionGesture.cancel();
			this.ports.inspection?.hover();
			// Suppress the old gesture's compatibility click, not a deliberate new
			// contact on a button after every previous finger has lifted.
			if (!this.detailTouch && event.touches.length === 1) this.suppressTouchClickUntil = 0;
			this.beginDetailTouch(event); return;
		}
		if (event.touches?.length >= 2 && !this.pinch) {
			this.cancelledWheelUntil = -Infinity;
			this.tap = undefined;
			const a = event.touches[0], b = event.touches[1];
			const x = (a.clientX + b.clientX) / 2, y = (a.clientY + b.clientY) / 2;
			if (this.isPinchArea(x, y)) {
				// Orbit keeps pointer bookkeeping for seamless one-finger rotation,
				// but must not also dolly/pan using page coordinates that move on scroll.
				this.pinch = { distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
					zoom: this._controls!.enableZoom, pan: this._controls!.enablePan };
				this._controls!.enableZoom = this._controls!.enablePan = false;
				this.wheelGesture.reset();
				this.clearWheelZoom();
				// Match Orbit's screen-space pan plane through its target. Surface
				// picking is reserved for mouse zoom, which has no moving touch anchor.
				this.captureZoomAnchor(x, y, false);
				event.preventDefault();
				event.stopImmediatePropagation();
				return;
			}
		}
		// touch-action cannot be changed after pointerdown to claim the current
		// gesture. Cancel this start when model navigation owns the contacts.
		if (this._modelInteractionActive && this._controls?.enabled && event.cancelable) {
			event.preventDefault();
		}
	}
	handleTouchMove(event: TouchEvent) {
		if (this.ports.readGeometry().detail) {
			if (event.touches.length !== 1) this.inspectionGesture.cancel();
			else this.inspectionGesture.move(event.touches[0].identifier, event.touches[0].clientX, event.touches[0].clientY);
			this.moveDetailTouch(event); return;
		}
		if (!this.pinch || event.touches.length < 2 || !this.canInteract) return;
		const a = event.touches[0], b = event.touches[1];
		const x = (a.clientX + b.clientX) / 2, y = (a.clientY + b.clientY) / 2;
		const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
		event.preventDefault();
		event.stopImmediatePropagation();
		this.clearZoomReset();
		this._viewResetActive = false;
		if (!this.zoomAnchor) this.captureZoomAnchor(x, y, false);
		// Keep the same world point under the moving midpoint. Compensation runs
		// after scroll/projection updates, so even pan without dolly stays stable.
		if (this.pinch.pan) this.zoomAnchor!.client.set(x, y);
		this.zoomAnchor!.until = performance.now() + DETAIL_WHEEL_IDLE_MS;
		if (this.pinch.zoom && distance !== this.pinch.distance) {
			// Normalized wheel curve: doubling finger distance halves camera distance.
			const delta = Math.log(Math.max(distance, 1) / Math.max(this.pinch.distance, 1)) * 100 / Math.log(0.95);
			this.queueDolly(delta, x, y, true);
		}
		this.pinch.distance = distance;
		this.requestRender();
	}
	handleTouchEnd(event: TouchEvent) {
		if (this.ports.readGeometry().detail) {
			if (event.type === 'touchcancel') this.previousTouchTap = undefined;
			if (event.type === 'touchend' && !event.touches.length && this.detailTouch?.owner === 'model' && !this.reducedMotion?.matches) {
				if (this.touchInertia.release(event.timeStamp || performance.now())) this.requestRender();
			} else if (event.type === 'touchcancel' || !event.touches.length) this.touchInertia.stop();
			if (event.type === 'touchend' && !event.touches.length && this.detailTouch?.owner !== 'ui') {
				const touch = event.changedTouches?.[0];
				const hit = touch && this.inspectionGesture.finish(touch.identifier, touch.clientX, touch.clientY, performance.now(), window.scrollY);
				if (hit && this.pickInspection(touch.clientX, touch.clientY, true)?.targetId === hit.targetId && this.ports.inspection?.select(hit)) {
					this.touchTap = this.previousTouchTap = undefined;
					this.suppressTouchClickUntil = performance.now() + 800;
					if (event.cancelable) event.preventDefault();
				}
				const tap = this.detailTouch?.owner === 'model' ? this.touchTap : undefined;
				if (touch && tap && touch.identifier === tap.id && performance.now() - tap.time < 500 &&
					Math.abs(window.scrollY - tap.scrollY) < 1 && Math.hypot(touch.clientX - tap.x, touch.clientY - tap.y) < 6) {
					const previous = this.previousTouchTap, now = performance.now();
					const double = previous && now - previous.time < 350 && Math.abs(previous.scrollY - window.scrollY) < 1 &&
						Math.hypot(previous.x - tap.x, previous.y - tap.y) < 24;
					const zoom = double ? !previous.zoomed : !this.ports.inspection?.active?.();
					if (zoom) this.toggleEnlargedView();
					this.previousTouchTap = double ? undefined : { x: tap.x, y: tap.y, time: now, scrollY: window.scrollY, zoomed: zoom };
					this.suppressTouchClickUntil = now + 800;
					if (event.cancelable) event.preventDefault();
				}
			}
			this.touchTap = undefined;
			this.inspectionGesture.cancel();
			if (event.type === 'touchcancel' || !event.touches.length) { this.detailTouch = undefined; this.nativeTouch = false; this.pendingTouchRelease = undefined; this.clearWheelZoom(); }
			else this.beginDetailTouch(event, this.detailTouch?.owner === 'model');
			return;
		}
		if (event.touches.length < 2) this.endPinch();
	}

	private detailTouch?: { key: string; x: number; y: number; spread: number; owner: 'model' | 'scroll' | 'ui' };
	private nativeTouch = false;
	private pendingTouchRelease?: number;
	private suppressTouchClickUntil = 0;
	handleClick(event: MouseEvent) {
		if (event.detail !== 0 && performance.now() < this.suppressTouchClickUntil) {
			event.preventDefault(); event.stopImmediatePropagation();
			return;
		}
		const tap = this.pendingZoomClick;
		this.pendingZoomClick = undefined;
		const valid = Boolean(tap && performance.now() - tap.time < 500 && event.button === 0 &&
			this.canInteract && event.target === this.backgroundCanvas && !this.isPointerOccludedByHtml(event.clientX, event.clientY));
		if (event.detail === 2) { this.doubleClickReady = valid; return; }
		this.doubleClickReady = false;
		if (!valid || event.detail !== 1) { this.firstZoomClick = undefined; return; }
		const zoomed = !tap?.selected && !this.ports.inspection?.active?.();
		this.firstZoomClick = { x: event.clientX, y: event.clientY, time: performance.now(), zoomed };
		if (zoomed) this.toggleEnlargedView();
	}
	handleDoubleClick(event: MouseEvent) {
		const first = this.firstZoomClick;
		this.firstZoomClick = undefined;
		const valid = this.doubleClickReady && first && performance.now() - first.time < 1500 &&
			Math.hypot(event.clientX - first.x, event.clientY - first.y) < 24 &&
			this.canInteract && event.target === this.backgroundCanvas && !this.isPointerOccludedByHtml(event.clientX, event.clientY);
		this.doubleClickReady = false;
		if (!valid) return;
		event.preventDefault();
		if (!first.zoomed) this.toggleEnlargedView();
	}
	private clearTapSequence() {
		this.tap = undefined;
		this.pendingZoomClick = this.firstZoomClick = this.touchTap = this.previousTouchTap = undefined;
		this.doubleClickReady = false;
	}
	private touchSample(event: TouchEvent) {
		const touches = Array.from(event.touches).sort((a, b) => a.identifier - b.identifier);
		const x = touches.reduce((v, t) => v + t.clientX, 0) / touches.length;
		const y = touches.reduce((v, t) => v + t.clientY, 0) / touches.length;
		const spread = Math.sqrt(touches.reduce((v, t) => v + (t.clientX-x)**2 + (t.clientY-y)**2, 0) / touches.length);
		return { key: touches.map(t => t.identifier).join(','), x, y, spread };
	}
	private beginDetailTouch(event: TouchEvent, releasing = false) {
		if (this.nativeTouch) return;
		if (!event.cancelable && this.detailTouch?.owner !== 'model') {
			this.nativeTouch = true; this.detailTouch = undefined; return;
		}
		const now = event.timeStamp || performance.now();
		// Browsers dispatch two-finger release as 2 -> 1 -> 0. Keep its pan
		// velocity until the final lift; moving the remaining finger starts fresh.
		this.pendingTouchRelease = releasing ? now : undefined;
		if (!releasing) this.touchInertia.begin(now);
		if (!this.canInteract || !this._controls || !event.touches.length) return;
		const sample = this.touchSample(event);
		const multiple = event.touches.length >= 2;
		const target = document.elementFromPoint(sample.x, sample.y);
		const ui = isStageUiTarget(target) || this.isPointerOccludedByHtml(sample.x, sample.y);
		// In fullscreen the viewer owns the whole canvas, including gaps and
		// the background. Keep native controls and document scrolling outside it.
		const owner = multiple || releasing ? 'model' : ui ? 'ui'
			: this.fullscreen || this.hitTestModel(sample.x, sample.y, target, 'sphere') ? 'model' : 'scroll';
		if (!multiple && !releasing && !this.detailTouch && owner === 'model' && !this.fullscreen) {
			this.touchTap = { id: event.touches[0].identifier, x: sample.x, y: sample.y, time: performance.now(), scrollY: window.scrollY };
		} else this.touchTap = undefined;
		if (multiple || owner !== 'model') this.previousTouchTap = undefined;
		this.detailTouch = { ...sample, owner };
		if (this.needsOrbitReset) { this.recreateOrbitControls(); this.needsOrbitReset = false; }
		this.clearWheelZoom(); this.clearZoomReset();
		if (multiple) this.captureZoomAnchor(sample.x, sample.y);
		// Claim model contact at touchstart, before the browser negotiates panning.
		// Background contact stays native, including browser momentum after release.
		if (owner === 'model' && event.cancelable) event.preventDefault();
		if (multiple) this.suppressTouchClickUntil = performance.now() + 800;
	}
	private moveDetailTouch(event: TouchEvent) {
		if (!this.detailTouch || !this.canInteract || !this._controls || !event.touches.length) return;
		const sample = this.touchSample(event);
		if (sample.key !== this.detailTouch.key) { this.beginDetailTouch(event); return; }
		const previous = this.detailTouch;
		if (previous.owner === 'ui' || previous.owner === 'scroll') return;
		if (event.cancelable) event.preventDefault();
		event.stopImmediatePropagation();
		const dx = sample.x - previous.x, dy = sample.y - previous.y;
		this.detailTouch = { ...sample, owner: previous.owner };
		if (this.touchTap && Math.hypot(sample.x - this.touchTap.x, sample.y - this.touchTap.y) >= 6) {
			this.touchTap = this.previousTouchTap = undefined;
		}
		const multiple = event.touches.length >= 2;
		if (!dx && !dy && (!multiple || sample.spread === previous.spread)) return;
		if (this.pendingTouchRelease !== undefined) {
			this.touchInertia.begin(this.pendingTouchRelease); this.pendingTouchRelease = undefined;
		}
		this.ports.onManualMovement?.(); this._viewResetActive = false;
		this.suppressTouchClickUntil = performance.now() + 800;
		this.touchPan.set(0, 0, 0);
		let theta = 0, phi = 0;
		if (multiple) {
			this.touchPan.copy(this._controls.target).negate();
			if (!this.zoomAnchor) this.captureZoomAnchor(previous.x, previous.y);
			this.zoomAnchor!.client.set(sample.x, sample.y);
			// Measure translation separately so a stationary pinch adds no pan inertia.
			this.compensateZoomAnchor();
			this.touchPan.add(this._controls.target);
			const distance = this.getEffectiveCameraDistance() * Math.max(previous.spread, 1) / Math.max(sample.spread, 1);
			this.normalizeCameraFovForOrbitControls();
			this.setCameraDistance(THREE.MathUtils.clamp(distance, this._controls.minDistance, this._controls.maxDistance));
			this.updateStageCameraProjection();
			this.compensateZoomAnchor();
		} else {
			const scale = 2 * Math.PI / Math.max(window.innerHeight, 1);
			theta = -dx * scale; phi = -dy * scale;
			this.rotateTouch(theta, phi);
		}
		this.touchInertia.sample(theta, phi, this.touchPan, this.getEffectiveCameraDistance(), event.timeStamp || performance.now());
		this.camera.lookAt(this._controls.target); this.camera.updateMatrixWorld(true);
		this.requestRender();
	}
	private rotateTouch(theta: number, phi: number) {
		if (!this._controls) return;
		this.touchOrbit.setFromVector3(this.touchOffset.copy(this.camera.position).sub(this._controls.target));
		this.touchOrbit.theta += theta; this.touchOrbit.phi += phi; this.touchOrbit.makeSafe();
		this.camera.position.copy(this._controls.target).add(this.touchOffset.setFromSpherical(this.touchOrbit));
	}
	private endPinch() {
		if (this.pinch && this._controls) {
			this._controls.enableZoom = this.pinch.zoom;
			this._controls.enablePan = this.pinch.pan;
		}
		this.pinch = undefined;
	}
	private isPinchArea(x: number, y: number) {
		if (!this.canInteract || !this._controls) return false;
		if (this.fullscreen) return true;
		const detail = this.ports.readGeometry().detail;
		return Boolean(detail && detail.media === 'minimap' && (detail.paneHidden ||
			(detail.split ? x < detail.paneLeft : y < (detail.contentTop ?? this.viewportFrame.y + this.viewportFrame.w))));
	}
	handlePointerContact(event: PointerEvent) {
		this.touchInertia.stop();
		if (event.pointerType !== 'mouse') this.clearPointerHover();
	}
	private clearPointerHover() {
		this.setInspectionHover(false);
		const changed = this._pointer.active || this._modelHover;
		this._pointer.active = false;
		this.setModelHover(false);
		if (changed) this.requestRender();
	}
	handleWheel(event: WheelEvent) {
		this.inspectionGesture.cancel();
		this.clearTapSequence();
		if (!this._controls || !this.canInteract || (event.deltaY === 0 && event.deltaX === 0)) return;
		this.touchInertia.stop();
		const now = performance.now();
		if (this.ports.readGeometry().detail) {
			if (detailWheelOwner(event) === 'scroll') {
				// Only Orbit's canvas listener needs suppressing. Native HTML owns
				// list scrolling, scroll chaining and its normal event listeners.
				if (event.target === this.backgroundCanvas) event.stopImmediatePropagation();
				forwardDetailWheel(event, this.fullscreen);
				return;
			}
			event.stopImmediatePropagation();
			event.preventDefault();
			if (event.deltaY !== 0 && !this.wheelZoomInput.nativePinchActive) {
				// Physical Ctrl/Command keeps the established wheel gain; browser
				// pinch gets Orbit's precision-gesture gain without changing ownership.
				this.queueDolly(normalizeWheelZoomDelta(event.deltaY, event.deltaMode, this.wheelZoomInput.isPinch(event, now)), event.clientX, event.clientY);
			}
			return;
		}
		const detail = this.ports.readGeometry().detail;
		let modelHit: boolean | undefined;
		// Only swallow the cancelled spatial gesture. The separate 3XL content
		// region and a changed pinch modifier represent independent new input.
		if (now < this.cancelledWheelUntil && Boolean(event.ctrlKey) === this.cancelledWheelCtrlKey &&
			(!detail?.split || (modelHit = this.hitTestModel(event.clientX, event.clientY, event.target)))) {
			this.cancelledWheelUntil = now + DETAIL_WHEEL_IDLE_MS;
			event.preventDefault();
			event.stopImmediatePropagation();
			return;
		}
		this.cancelledWheelUntil = -Infinity;
		this.lastWheelTime = now;
		this.lastWheelCtrlKey = Boolean(event.ctrlKey);
		const pinch = event.ctrlKey && this.isPinchArea(event.clientX, event.clientY);
		const model = pinch || (modelHit ?? this.hitTestModel(event.clientX, event.clientY, event.target));
		this.setModelHover(model);
		this.updateControlsAvailability();
		const panelProgress = detail?.media === 'minimap' ?
			getPanelFocusProgress(detail.uiFocus ?? this.getUiFocus(this.getZoomFocusFactor())) : 0;
		const clearingUi = panelProgress > 0;
		// Once panels start clearing, wheel navigation also owns the empty stage.
		// Keep visible HTML and the separate 3XL content region independently usable.
		const hit = model || (clearingUi && !detail?.split && this.stageViewportVisible &&
			event.target === this.backgroundCanvas && this.isPinchArea(event.clientX, event.clientY) &&
			!this.isPointerOccludedByHtml(event.clientX, event.clientY));
		const atOverview = !this.fullscreen && this.getEffectiveCameraDistance() >= this._controls.maxDistance - 0.001;
		const dx = event.deltaX || 0;
		// A horizontally started gesture can pan once the content has fully
		// cleared. Fullscreen and the separate 3XL stage own their empty background
		// too, even at the overview distance; visible HTML remains independently usable.
		const panMode = this.fullscreen || detail?.split || panelProgress >= 1;
		const canPan = Boolean(panMode && hit && this._controls.enablePan);
		const trackpad = this.trackpadGesture.resolve(now, event, canPan);
		const panGesture = trackpad === 'pan';
		const wantsPan = panGesture && canPan;
		if (event.deltaY === 0 && !wantsPan) return;
		const separateArea = this.fullscreen || detail?.split;
		if (separateArea || panGesture) this.wheelGesture.reset();
		const owner = panGesture ? (wantsPan ? 'zoom' : 'scroll') : separateArea ? (hit ? 'zoom' : 'scroll') :
			this.wheelGesture.resolve(performance.now(), hit, event.deltaY > 0, atOverview, pinch,
				clearingUi, {
					deltaX: dx, deltaY: event.deltaY, deltaMode: event.deltaMode,
					momentum: (event as WheelEvent & { momentum?: boolean }).momentum
				});
		if (owner === 'scroll') {
			if (!separateArea) this._viewResetActive = false;
			this.clearWheelZoom();
			// Let the browser scroll, but never let OrbitControls consume this burst.
			this._controls.enabled = false;
			this.requestRender();
			return;
		}
		if (wantsPan) {
			event.preventDefault();
			event.stopImmediatePropagation();
			this.clearWheelZoom();
			this.clearZoomReset();
			this._viewResetActive = false;
			this.captureZoomAnchor(event.clientX, event.clientY, false);
			this.zoomAnchor!.client.set(event.clientX - dx, event.clientY - event.deltaY);
			this.compensateZoomAnchor();
			this.zoomAnchor = undefined;
			this.requestRender();
			return;
		}

		// OrbitControls applies wheel dolly immediately even when rotation damping is
		// enabled. Own the spatialElement wheel gesture so camera, panels, and minimap can
		// advance from one shared damped camera distance instead.
		event.preventDefault();
		event.stopImmediatePropagation();
		this.queueDolly(normalizeWheelZoomDelta(event.deltaY, event.deltaMode, event.ctrlKey), event.clientX, event.clientY);
	}
	private queueDolly(deltaY: number, x: number, y: number, touch = false) {
		if (!this._controls) return;
		this.normalizeCameraFovForOrbitControls();
		this.clearZoomReset();
		this._viewResetActive = false;

		const currentDistance = this.camera.position.distanceTo(this._controls.target);
		const previousTargetDistance = this._wheelZoomTargetDistance ?? currentDistance;
		const targetDistance = getWheelZoomTargetDistance(
			previousTargetDistance,
			deltaY,
			this._controls.zoomSpeed,
			this._controls.minDistance,
			this._controls.maxDistance
		);
		if (Math.abs(targetDistance - currentDistance) > 0.0001) this.ports.onManualMovement?.();
		this._wheelZoomTargetDistance =
			Math.abs(targetDistance - currentDistance) > 0.0001 ? targetDistance : undefined;

		// Mouse zoom-out returns to the fitted centre; a touch gesture keeps its
		// freely movable anchor in either direction, including the damped tail.
		// Overview also has a section reference now. Only a genuinely focused
		// section needs its own anchor when the mouse dollies back out.
		this._wheelZoomOut = deltaY > 0 && !touch &&
			(this.sectionZoomReference === undefined || this.sectionAtFit);
		if (this._wheelZoomOut) {
			// Outward dolly converges on the authored centre, regardless of cursor
			// movement since zoom-in. Do not anchor it to another off-centre point.
			this.zoomAnchor = undefined;
			this.requestRender();
			return;
		}
		// A different pointer position chooses a new world point. Moving the old
		// point to a new screen position would pan the model along with the mouse.
		if (!this.zoomAnchor || (!touch && (performance.now() >= this.zoomAnchor.until ||
			Math.hypot(this.zoomAnchor.client.x - x, this.zoomAnchor.client.y - y) > 0.5)))
			this.captureZoomAnchor(x, y, !touch);
		this.zoomAnchor!.until = performance.now() + DETAIL_WHEEL_IDLE_MS;
		this.setPointerNdc(x, y);
		this._wheelZoomDirection
			.set(this._pointerNdc.x, this._pointerNdc.y, 1)
			.unproject(this.camera)
			.sub(this.camera.position)
			.normalize();
		this.requestRender();
	}
	private setPointerNdc(x: number, y: number) {
		this._pointerNdc.set(x / Math.max(window.innerWidth, 1) * 2 - 1,
			1 - y / Math.max(window.innerHeight, 1) * 2);
	}
	private captureZoomAnchor(x: number, y: number, pickSurface = true) {
		this.updateStageCameraProjection();
		this.camera.updateMatrixWorld(true);
		this.setPointerNdc(x, y);
		this._raycaster.setFromCamera(this._pointerNdc, this.camera);
		const point = new THREE.Vector3();
		let nearest = Infinity;
		if (pickSurface) for (const mesh of this._modelPickTargets) {
			const distance = this.pickDistance(mesh);
			if (distance !== undefined && distance < nearest) nearest = distance;
		}
		const plane = this.zoomAnchorPlane.setFromNormalAndCoplanarPoint(
			this.camera.getWorldDirection(this.zoomAnchorNormal), this._controls!.target);
		if (Number.isFinite(nearest)) this._raycaster.ray.at(nearest, point);
		else if (!this._raycaster.ray.intersectPlane(plane, point)) point.copy(this._controls!.target);
		this.zoomAnchor = { point, client: new THREE.Vector2(x, y), until: performance.now() + DETAIL_WHEEL_IDLE_MS };
	}
	/** Screen position of the picked world point, independent of the requested pointer position. */
	getProjectedZoomAnchor() {
		if (!this.zoomAnchor) return;
		const ndc = this.zoomAnchor.point.clone().project(this.camera);
		return { x: (ndc.x + 1) * window.innerWidth / 2, y: (1 - ndc.y) * window.innerHeight / 2 };
	}
	/** Run after the scroll-dependent projection has changed, before rendering. */
	compensateZoomAnchor() {
		const anchor = this.zoomAnchor;
		if (!anchor || !this._controls || !this.canInteract) return;
		if (!this.pinch && !this.detailTouch && this._wheelZoomTargetDistance === undefined && performance.now() >= anchor.until) {
			this.zoomAnchor = undefined;
			return;
		}
		this.camera.updateMatrixWorld(true);
		this.setPointerNdc(anchor.client.x, anchor.client.y);
		this._raycaster.setFromCamera(this._pointerNdc, this.camera);
		const plane = this.zoomAnchorPlane.setFromNormalAndCoplanarPoint(
			this.camera.getWorldDirection(this.zoomAnchorNormal), anchor.point);
		const intersection = this._raycaster.ray.intersectPlane(plane, this.zoomAnchorIntersection);
		if (!intersection) return;
		const shift = this.zoomAnchorShift.copy(anchor.point).sub(intersection);
		this.camera.position.add(shift);
		this._controls.target.add(shift);
		this.camera.updateMatrixWorld(true);
		if (!this.pinch && !this.detailTouch && this._wheelZoomTargetDistance === undefined) this.zoomAnchor = undefined;
	}
	requestScrollZoomReset(scrollDelta: number) {
		if (!this._controls || this.fullscreen || this._viewResetActive || this.ports.readGeometry().detail?.split) return;
		if (this.pinch || this._interactionPointers.size > 1 ||
			(this._wheelZoomTargetDistance !== undefined && this.wheelGesture.zooming(performance.now()))) return;
		this.clearWheelZoom();
		this._viewResetActive = false;

		const currentDistance = this.getEffectiveCameraDistance();
		const overviewDistance = this._controls.maxDistance;
		if (
			currentDistance >= overviewDistance - 0.001 &&
			Math.abs(this.camera.fov - this._initialCameraFov) < 0.001
		) {
			this.clearZoomReset();
			return;
		}

		if (this._zoomResetStartDistance === undefined) {
			this._zoomResetStartDistance = currentDistance;
			this._zoomResetScrollDistance = 0;
		}

		this._zoomResetScrollDistance += scrollDelta;
		const resetAmount = THREE.MathUtils.clamp(
			this._zoomResetScrollDistance / Math.max(window.innerHeight, 1),
			0,
			1
		);
		this._zoomResetTargetDistance = THREE.MathUtils.lerp(
			this._zoomResetStartDistance,
			overviewDistance,
			resetAmount
		);
	}
	applyZoomReset(delta: number) {
		if (!this._controls || this._zoomResetTargetDistance === undefined) return;

		const currentDistance = this.camera.position.distanceTo(this._controls.target);
		const targetDistance = THREE.MathUtils.clamp(
			this._zoomResetTargetDistance,
			this._controls.minDistance,
			this._controls.maxDistance
		);
		const nextDistance = THREE.MathUtils.damp(
			currentDistance,
			targetDistance,
			ZOOM_RESET_DAMPING,
			delta
		);
		this.restoreStageAlignment(currentDistance, nextDistance);
		this.setCameraDistance(nextDistance);
		this.camera.fov = THREE.MathUtils.damp(
			this.camera.fov,
			this._initialCameraFov,
			ZOOM_RESET_DAMPING,
			delta
		);
		this.camera.updateProjectionMatrix();

		if (
			Math.abs(nextDistance - targetDistance) < 0.01 &&
			Math.abs(this.camera.fov - this._initialCameraFov) < 0.01
		) {
			this.setCameraDistance(targetDistance);
			this.camera.fov = this._initialCameraFov;
			this.camera.updateProjectionMatrix();
			if (targetDistance >= this._controls.maxDistance - 0.001) {
				this._viewportCentering = 0;
				this.clearZoomReset();
			} else {
				this._zoomResetTargetDistance = undefined;
			}
		}

		this._controls.update();
	}
	applyViewReset(delta: number) {
		if (!this._controls || !this._viewResetActive || !this._initialViewCaptured) return;

		this._viewResetElapsed += this.reducedMotion?.matches ? this._viewResetDuration : Math.max(delta, 0);
		const interpolation = getViewResetInterpolation(
			this._viewResetElapsed,
			this._viewResetDuration
		);
		this._viewportCentering = THREE.MathUtils.lerp(this._viewStartCentering, this._viewEndCentering, interpolation);
		this.camera.position
			.copy(this._viewResetStartCameraPosition)
			.lerp(this._viewEndPosition, interpolation);
		this._controls.target
			.copy(this._viewResetStartControlsTarget)
			.lerp(this._viewEndTarget, interpolation);
		this.camera.fov = THREE.MathUtils.lerp(
			this._viewResetStartFov,
			this._viewEndFov,
			interpolation
		);
		this.camera.updateProjectionMatrix();

		if (interpolation >= 1) {
			this.camera.position.copy(this._viewEndPosition);
			this._controls.target.copy(this._viewEndTarget);
			this.camera.fov = this._viewEndFov;
			this.camera.updateProjectionMatrix();
			this._viewResetActive = false;
		}

		this.camera.updateMatrixWorld();
		this._controls.update();
	}
	clearZoomReset() {
		this._zoomResetTargetDistance = undefined;
		this._zoomResetStartDistance = undefined;
		this._zoomResetScrollDistance = 0;
	}
	clearWheelZoom() {
		this._wheelZoomTargetDistance = undefined;
		this.zoomAnchor = undefined;
	}
	applyWheelZoom(delta: number) {
		if (!this._controls || this._wheelZoomTargetDistance === undefined) return false;

		const currentDistance = this.camera.position.distanceTo(this._controls.target);
		const targetDistance = THREE.MathUtils.clamp(
			this._wheelZoomTargetDistance,
			this._controls.minDistance,
			this._controls.maxDistance
		);
		const nextDistance = dampAndSnap(
			currentDistance,
			targetDistance,
			WHEEL_ZOOM_DAMPING,
			delta,
			0.001
		);
		const radiusDelta = currentDistance - nextDistance;
		if (this._wheelZoomOut) {
			this.restoreStageAlignment(currentDistance, nextDistance);
			const direction = this._wheelZoomForward.copy(this.camera.position).sub(this._controls.target).normalize();
			const remaining = this._controls.maxDistance - currentDistance;
			const progress = remaining > 0.0001 ? THREE.MathUtils.clamp((nextDistance - currentDistance) / remaining, 0, 1) : 1;
			this._controls.target.lerp(this._initialControlsTarget, progress);
			this.camera.position.copy(this._controls.target).addScaledVector(direction, nextDistance);
		} else {
			this.camera.position.addScaledVector(this._wheelZoomDirection, radiusDelta);
			this.camera.updateMatrixWorld(true);
			this.camera.getWorldDirection(this._wheelZoomForward);
			this._controls.target.copy(this.camera.position).addScaledVector(this._wheelZoomForward, nextDistance);
		}
		this._controls.update();

		if (nextDistance === targetDistance) this._wheelZoomTargetDistance = undefined;
		return this._wheelZoomTargetDistance !== undefined;
	}
	private restoreStageAlignment(current: number, next: number) {
		if (!this._controls || next < current) return;
		const remaining = this._controls.maxDistance - current;
		this._viewportCentering *= remaining > 0.0001
			? THREE.MathUtils.clamp((this._controls.maxDistance - next) / remaining, 0, 1) : 0;
	}
	setCameraDistance(distance: number) {
		if (!this._controls) return;

		const direction = this.camera.position.clone().sub(this._controls.target);
		if (direction.lengthSq() < 0.0001) direction.set(0, 0, 1);
		direction.setLength(distance);
		this.camera.position.copy(this._controls.target).add(direction);
		this.camera.updateMatrixWorld();
	}
	getEffectiveCameraDistance() {
		if (!this._controls) return 0;

		return getEffectiveCameraDistance(
			this.camera.position.distanceTo(this._controls.target),
			this.camera.fov,
			this._initialCameraFov
		);
	}
	normalizeCameraFovForOrbitControls() {
		if (!this._controls || Math.abs(this.camera.fov - this._initialCameraFov) < 0.001) return;

		const distance = THREE.MathUtils.clamp(
			this.getEffectiveCameraDistance(),
			this._controls.minDistance,
			this._controls.maxDistance
		);
		this.camera.fov = this._initialCameraFov;
		this.setCameraDistance(distance);
		this.camera.updateProjectionMatrix();
		this._controls.update();
	}
	constrainEffectiveZoom() {
		if (!this._controls) return;

		const distance = Math.max(this.camera.position.distanceTo(this._controls.target), 0.001);
		const effectiveDistance = this.getEffectiveCameraDistance();
		const constrainedDistance = THREE.MathUtils.clamp(
			effectiveDistance,
			this._controls.minDistance,
			this._controls.maxDistance
		);
		if (Math.abs(effectiveDistance - constrainedDistance) < 0.0001) return;

		const referenceTangent = Math.tan(THREE.MathUtils.degToRad(this._initialCameraFov * 0.5));
		this.camera.fov = THREE.MathUtils.radToDeg(
			2 * Math.atan((referenceTangent * constrainedDistance) / distance)
		);
		this.camera.updateProjectionMatrix();
	}
	handlePointerLeave() {
		this.touchInertia.stop();
		this.clearTapSequence();
		this.setInspectionHover(false); this.nativeTouch = false;
		this.inspectionGesture.cancel(); this.ports.inspection?.hover();
		this.detailTouch = undefined;
		this.tap = undefined;
		this.endPinch();
		this.zoomAnchor = undefined;
		const wasInteracting = this._modelInteractionActive;
		this._interactionPointers.clear();
		this._pointer.active = false;
		this._modelInteractionActive = false;
		this.setModelHover(false);
		this.notifyModelInput();
		// Lost focus may not deliver pointerup. Drop OrbitControls' captured
		// pointer bookkeeping as well, so the next gesture starts immediately.
		if (wasInteracting) this.recreateOrbitControls();
		this.updateControlsAvailability();
		this.requestRender();
	}
	private pickInspection(x: number, y: number, tap = false) {
		if (!this.ports.inspection || !this.canInteract || !this.stageViewportVisible || !this.ports.readGeometry().detail || this.isPointerOccludedByHtml(x, y)) return;
		return this.ports.inspection.pick(x, y) ?? (tap ? this.ports.inspection.empty?.() : undefined);
	}
	updateInspectionHover() {
		if (!this.ports.inspection) { this.setInspectionHover(false); return; }
		const hit = this._pointer.active && !this._modelInteractionActive && !this.detailTouch && !this._spaceMouseMoving
			? this.pickInspection(this._pointer.x, this._pointer.y) : undefined;
		this.ports.inspection.hover(hit);
		this.setInspectionHover(Boolean(hit));
	}
	private setInspectionHover(hover: boolean) {
		if (this.inspectionHover === hover) return;
		this.inspectionHover = hover;
		this.updateControlsAvailability();
		// Cursor hints also update when animation moves a selectable part under
		// a stationary pointer; no extra picking or pointer event is needed.
		this.notifyModelInput();
	}
	hitTestModel(clientX: number, clientY: number, target: EventTarget | null, exact: boolean | 'sphere' = false) {
		// Fullscreen owns the canvas, including its empty background. UI events
		// never reach this gate as canvas input; no geometry or DOM picking is needed.
		if (this.fullscreen && !exact) return this.canInteract && this.stageViewportVisible && target === this.backgroundCanvas;
		const detail = this.ports.readGeometry().detail;
		if (!exact && detail) return this.canInteract && detail.media === 'minimap' &&
			!isStageUiTarget(target) && !this.isPointerOccludedByHtml(clientX, clientY) &&
			(!detail.split || detail.paneHidden || clientX < detail.paneLeft);

		if (
			!this.canInteract ||
			!this.stageViewportVisible ||
			(!exact && (clientX < this.viewportFrame.x ||
			clientX > this.viewportFrame.x + this.viewportFrame.z ||
			clientY < this.viewportFrame.y ||
			clientY > this.viewportFrame.y + this.viewportFrame.w)) ||
			!this._modelPickTargets.length ||
			isStageUiTarget(target) ||
			this.isPointerOccludedByHtml(clientX, clientY)
		) {
			return false;
		}

		this.updateStageCameraProjection();
		this.camera.updateMatrixWorld();
		this._pointerNdc.set(
			(clientX / window.innerWidth) * 2 - 1,
			-(clientY / window.innerHeight) * 2 + 1
		);
		this._raycaster.setFromCamera(this._pointerNdc, this.camera);

		// Give fingers a generous orbit handle. Inspection and zoom still pick real surfaces.
		if (exact === 'sphere') {
			const bounds = this.modelBounds;
			return !bounds.isEmpty() && this._raycaster.ray.intersectsSphere(bounds.getBoundingSphere(this.touchSphere));
		}

		// This is a boolean interaction gate, not a nearest-surface query. Do not
		// raycast the remaining detailed meshes once one spatialElement surface was hit.
		for (const mesh of this._modelPickTargets) {
			if (this.pickDistance(mesh) !== undefined) return true;
		}
		return false;
	}
	private pickDistance(mesh: Mesh) {
		if (!mesh.layers.test(this._raycaster.layers)) return;
		if (this.pickIndex.ready(mesh) && mesh.raycast === THREE.Mesh.prototype.raycast)
			return this.pickIndex.distance(mesh, this._raycaster);
		this._raycaster.intersectObject(mesh, false, this._modelHits);
		const distance = this._modelHits[0]?.distance;
		this._modelHits.length = 0;
		return distance;
	}
	isPointerOccludedByHtml(clientX: number, clientY: number) {
		const elements = document.elementsFromPoint(clientX, clientY);

		for (const element of elements) {
			if (element === this.backgroundCanvas) return false;
			if (element === this.ports.cssRoot || element === this.container) continue;
			if (element === document.body || element === document.documentElement) continue;
			if (!(element instanceof HTMLElement || element instanceof SVGElement)) continue;
			if (getComputedStyle(element).pointerEvents === 'none') continue;

			return true;
		}

		return false;
	}
	setModelHover(hover: boolean) {
		if (this.fullscreen) hover = false;
		if (this._modelHover === hover) return;

		this._modelHover = hover;
		this.updateControlsAvailability();
		this.notifyModelInput();
		this.requestRender();
	}
	private notifyModelInput() {
		this.container.dispatchEvent?.(new CustomEvent<ModelInputState>(MODEL_INPUT_EVENT, {
			detail: { hovered: this._modelHover, active: this._modelInteractionActive }
		}));
	}
	updateControlsAvailability() {
		const enabled =
			this.canInteract &&
			!this._spaceMouseMoving &&
			(this.fullscreen || this.ports.readGeometry().detail?.paneHidden || this._modelHover || this._modelInteractionActive);
		if (this._controls) {
			this._controls.enabled = enabled;
		}
		const selectable = this.canInteract && this.inspectionHover && !this._spaceMouseMoving;
		this.backgroundCanvas.style.cursor = this._modelInteractionActive
			? 'grabbing'
			: selectable ? 'pointer' : enabled ? 'grab' : 'auto';
		this.backgroundCanvas.style.touchAction = this.fullscreen ? 'none' : 'manipulation';
	}
	getZoomFocusFactor() {
		if (!this._controls) return 0;
		const viewTargetDistance = this.camera.position.distanceTo(this._controls.target);
		const spatialElementCenterDistance = this.camera.position.distanceTo(this._initialControlsTarget);

		return getCameraZoomFocus(
			getCameraZoomReferenceDistance(viewTargetDistance, spatialElementCenterDistance),
			this.camera.fov,
			this._initialCameraFov,
			this._focusCloseDistance,
			this._focusRestDistance
		);
	}
	getZoomReferenceTarget() {
		if (!this._controls) return this._initialControlsTarget;

		const viewTargetDistance = this.camera.position.distanceTo(this._controls.target);
		const spatialElementCenterDistance = this.camera.position.distanceTo(this._initialControlsTarget);
		return spatialElementCenterDistance < viewTargetDistance
			? this._initialControlsTarget
			: this._controls.target;
	}

	advance(now: number, delta: number) {
		this._spaceMouse?.updateFrame(now);
		if (!this.canInteract) return { controls: false, wheel: false };
		const controls = !this._spaceMouseMoving && this.advanceOrbit();
		const inertia = !this._spaceMouseMoving && this.touchInertia.advance(delta);
		if (inertia && this._controls) {
			this.rotateTouch(this.touchInertia.rotation.x, this.touchInertia.rotation.y);
			this.camera.position.add(this.touchInertia.pan); this._controls.target.add(this.touchInertia.pan);
			this.camera.lookAt(this._controls.target); this.camera.updateMatrixWorld(true);
		}
		const wheel = this.applyWheelZoom(delta);
		this.applyZoomReset(delta);
		this.applyViewReset(delta);
		this.revealStageOnZoom();
		this.updateControlsAvailability();
		return { controls: controls || inertia, wheel };
	}
	private sectionZoomReference?: number;
	private sectionAtFit = false;
	setSectionZoomReference(distance: number) {
		this.sectionZoomReference = distance;
		this.sectionAtFit = Boolean(this._controls && Math.abs(distance - this._controls.maxDistance) < 0.0001 &&
			this._controls.target.distanceToSquared(this._initialControlsTarget) < 1e-10);
	}
	getSectionZoomReference() { return this.sectionZoomReference ?? this._controls?.maxDistance ?? 1; }
	stopExternalMotion() {
		this.touchInertia.stop();
		this.clearWheelZoom(); this.clearZoomReset(); this.stopViewReset();
		// Recreate only on the handoff, never for every scroll/render frame.
		if (this.needsOrbitReset) {
			this._interactionPointers.clear(); this._modelInteractionActive = false;
			this.recreateOrbitControls(); this.needsOrbitReset = false;
		}
	}
	private needsOrbitReset = false;
	private getRevealFocus(distance = this.getEffectiveCameraDistance()) {
		// Start at the fitted distance, before the later UI-clearance phase. The
		// first 35% of inward dolly reveals the whole stage without a second clock.
		const maxDistance = this._controls!.maxDistance;
		return THREE.MathUtils.clamp((maxDistance - distance) /
			Math.max(maxDistance * 0.35, 0.001), 0, 1);
	}
	/** Couple document reveal and UI clearance to one camera-driven timeline. */
	private revealStageOnZoom() {
		if (this.ports.readGeometry().detail) return;
		const focus = this.getRevealFocus();
		if (focus > this.previousZoomFocus + 0.00001 && !this.ports.readGeometry().detail?.split) {
			if (!this.zoomScroll && window.scrollY > 0) this.zoomScroll = {
				focus: this.previousZoomFocus, scrollY: window.scrollY,
				uiProgress: getPanelFocusProgress(this.ports.readGeometry().detail?.uiFocus ?? getStageUiFocus(this.getZoomFocusFactor()))
			};
			if (this.zoomScroll) {
				const progress = Math.min(1, (focus - this.zoomScroll.focus) / Math.max(1 - this.zoomScroll.focus, 0.001));
				const y = Math.max(0, this.zoomScroll.scrollY * (1 - progress));
				if (window.scrollY > y) {
					markStageScrollInput('direct');
					window.scrollTo({ top: y < 1 ? 0 : y, behavior: 'instant' });
				}
			}
		}
		// Keep the same curve when zooming back out; dropping it at the first
		// outward sample would abruptly show the interface again.
		if (this.zoomScroll && focus <= this.zoomScroll.focus) this.zoomScroll = undefined;
		this.previousZoomFocus = focus;
	}
	getUiFocus(cameraFocus: number, distance = this.getEffectiveCameraDistance()) {
		if (this.sectionZoomReference !== undefined) return THREE.MathUtils.clamp(Math.log2(this.sectionZoomReference / Math.max(distance, 0.0001)), 0, 1);
		const normal = getStageUiFocus(cameraFocus);
		if (!this.zoomScroll || this.ports.readGeometry().detail?.split) return normal;
		const progress = THREE.MathUtils.clamp((this.getRevealFocus(distance) - this.zoomScroll.focus) /
			Math.max(1 - this.zoomScroll.focus, 0.001), 0, 1);
		return Math.max(normal, getPanelFocusFromProgress(
			THREE.MathUtils.lerp(this.zoomScroll.uiProgress, 1, progress)));
	}
	get outlineOpacity() {
		const detail = this.ports.readGeometry().detail;
		return this.fullscreen || detail ? 0 : 1;
	}
	get controls() {
		return this._controls;
	}

	get focusCloseDistance() {
		return this._focusCloseDistance;
	}

	get initialCameraFov() {
		return this._initialCameraFov;
	}

	get initialCameraPosition() {
		return this._initialCameraPosition;
	}

	get initialControlsTarget() {
		return this._initialControlsTarget;
	}

	get initialViewCaptured() {
		return this._initialViewCaptured;
	}

	get modelHover() {
		return this._modelHover;
	}

	get modelInteractionActive() {
		return this._modelInteractionActive;
	}

	get pointer() {
		return this._pointer;
	}

	get spaceMouseMoving() {
		return this._spaceMouseMoving;
	}

	get viewResetActive() {
		return this._viewResetActive;
	}

	get wheelZoomTargetDistance() {
		return this._wheelZoomTargetDistance;
	}

	get zoomResetTargetDistance() {
		return this._zoomResetTargetDistance;
	}
}
