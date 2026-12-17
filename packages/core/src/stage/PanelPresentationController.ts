import type { StagePanelRuntime } from './StagePanelRuntime.js';
import { setInertLease } from './inertLease.js';
import { getStackedDetailFocusOffset } from './panelFocusMath.js';
import { parseRenderMeasurement } from './renderMeasurement.js';
import { dampAndSnap } from './damping.js';
import * as THREE from 'three/webgpu';
import { type CatalogTransitionPresentation } from '../catalog/catalogPresentation.js';
import { CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';

import type { Object3D } from 'three';
import {
	MINIMAP_FOCUSED_VIEWPORT_INSET,
	MINIMAP_OVERLAY_REVEAL_DAMPING,
	PANEL_CONTENT_Z,
	PANEL_POINTER_DAMPING,
	PANEL_POINTER_MAX_LIFT
} from './stageConstants.js';
import {
	getMinimapFocusPositionOffset,
	getNativePanelDomPosition,
	getPanelFocusBlur,
	getPanelFocusOffset,
	getPanelFocusPerspectiveOffset,
	getPanelFocusOpacity,
	getPanelFocusProgress,
	getPanelPointerInfluence,
	getPanelPointerRotation,
	getPerspectiveAnchoredPanelPosition,
	setPanelLocalPerspectiveMatrix
} from './stageMath.js';
import { getProjectiveCssMatrix3d, type CssProjectionQuad } from './minimap/MinimapProjection.js';
import type { StageMinimapState } from './minimap/MinimapState.js';
import type { StagePanelTarget } from './stageTypes.js';
const PANEL_NATIVE_REST_FRAMES = 2;
const PANEL_NATIVE_ROTATION_EPSILON = 0.000001;
const PANEL_NATIVE_DEPTH_EPSILON = 0.0001;

function setStyle(element: HTMLElement, name: string, value: string) {
	if (element.style.getPropertyValue(name) !== value) element.style.setProperty(name, value);
}

function getFlatCss3DTransform(matrix: THREE.Matrix4) {
	const elements = matrix.elements;
	const epsilon = (value: number) => (Math.abs(value) < 1e-10 ? 0 : value);

	// CSS3DRenderer flips the Y axis in its preserve-3d camera element. Frosted
	// surfaces live in a flat backdrop-capable layer, so fold that camera-axis
	// conversion into the object's final matrix instead.
	return `translate(-50%, -50%) matrix3d(${[
		elements[0],
		-elements[1],
		elements[2],
		elements[3],
		-elements[4],
		elements[5],
		-elements[6],
		-elements[7],
		elements[8],
		-elements[9],
		elements[10],
		elements[11],
		elements[12],
		-elements[13],
		elements[14],
		elements[15]
	]
		.map(epsilon)
		.join(',')})`;
}

export interface PanelPresentationPorts {
	/** Catalog layout; standalone panels retain their explicitly authored geometry. */
	zoomLayout?(): ReturnType<typeof import('../spatial-element/responsiveLayout.js').resolveZoomLayout> | undefined;
	camera: THREE.PerspectiveCamera;
	contentScene: THREE.Scene;
	flatLayer: HTMLElement;
	nativeLayer: HTMLElement;
	registrations(): readonly StagePanelTarget[];
	minimaps(): ReadonlyMap<number, StageMinimapState>;
	updateMinimap(minimap: StageMinimapState, focus: number): void;
	frame(): {
		presentation: CatalogTransitionPresentation;
		minimapFocus: number;
		uiFocus: number;
		fullscreen?: boolean;
		pointer: Readonly<{ x: number; y: number; active: boolean }>;
	};
	visible(index: number): boolean;
	transitionOpacity(panel?: StagePanelRuntime): number;
	requestRender(): void;
}
/** Owns panel surfaces, hover and focus-safe DOM presentation independently of element loading. */
export class PanelPresentationController {
	/** The unzoomed preview chooses its corner once for the complete zoom gesture. */
	private minimapZoomAnchors = new WeakMap<StagePanelRuntime, 'top-left' | 'bottom-left'>();
	/** Frame-local only: registrations, metrics and transition state may change next frame. */
	private pointerFrame?: {
		state: ReturnType<PanelPresentationPorts['frame']>;
		targets: readonly StagePanelTarget[];
		minimaps: ReadonlyMap<number, StageMinimapState>;
		zoomResolved: boolean;
		zoom?: ReturnType<NonNullable<PanelPresentationPorts['zoomLayout']>>;
		controlBounds?: { left: number; right: number };
	};
	private readonly fixedMinimapSize =
		parseRenderMeasurement(typeof window === 'undefined' ? '' : (window.location?.search ?? '')) ===
		'fixed-minimap-size';
	constructor(private readonly ports: PanelPresentationPorts) {}
	get runtimes(): ReadonlyArray<StagePanelRuntime> {
		return this.panelRuntimes;
	}
	get visiblePanels() {
		return this.visiblePanelCount;
	}
	get visibleMinimaps() {
		return this.visibleMinimapCount;
	}
	/** Snapshot only; querying diagnostics must not advance damping or measure DOM layout. */
	getRenderActivity() {
		return this.panelRuntimes.map((panel, index) => {
			const content = panel.content, projection = panel.contentProjectionRoot;
			const nativeEligible = Boolean(content && projection && !this.minimaps.has(index) &&
				Math.abs(content.rotation.x) <= PANEL_NATIVE_ROTATION_EPSILON &&
				Math.abs(content.rotation.y) <= PANEL_NATIVE_ROTATION_EPSILON &&
				Math.abs(content.rotation.z) <= PANEL_NATIVE_ROTATION_EPSILON &&
				Math.abs(projection.matrix.elements[14] - PANEL_CONTENT_Z) <= PANEL_NATIVE_DEPTH_EPSILON);
			return { index, frameId: this.panelTargets[index]?.frame.id ?? '',
				visible: panel.group.visible, pointerLift: panel.pointerLift,
				rotation: [panel.group.rotation.x, panel.group.rotation.y, panel.group.rotation.z],
				position: panel.group.position.toArray(), scale: panel.group.scale.toArray(),
				domMode: panel.domRenderMode, nativeRestFrames: panel.nativeRestFrames,
				nativeSwitchPending: nativeEligible && panel.domRenderMode !== 'native' && panel.nativeRestFrames < PANEL_NATIVE_REST_FRAMES };
		});
	}
	add(runtime: StagePanelRuntime) {
		this.panelRuntimes.push(runtime);
	}
	set(index: number, runtime: StagePanelRuntime) {
		this.panelRuntimes[index] = runtime;
	}
	release() {
		this.minimapZoomAnchors = new WeakMap();
		for (const element of this.nativeShellInteractivity) setInertLease(element, this, false);
		this.nativeShellInteractivity.clear();
		for (const runtime of this.panelRuntimes) {
			runtime.content?.removeFromParent();
			runtime.contentProjectionRoot?.removeFromParent();
			(runtime.projectionRoot ?? runtime.group).removeFromParent();
			runtime.glass?.dispose();
		}
		this.panelRuntimes.length = 0;
		for (const [element, home] of [...this.domHomes].reverse()) {
			if (home.next?.parentNode === home.parent) home.parent.insertBefore(element, home.next);
			else home.parent.appendChild(element);
			const authoredStyle = element.dataset.stagePanelAuthoredStyle ?? home.style;
			if (authoredStyle === null) element.removeAttribute('style');
			else element.setAttribute('style', authoredStyle);
			if (home.draggable === null) element.removeAttribute('draggable');
			else element.setAttribute('draggable', home.draggable);
			delete element.dataset.stagePanelRenderMode;
			if (home.shell === null) element.removeAttribute('data-catalog-shell');
		}
		this.domHomes.clear();
	}
	private get panelCamera() {
		return this.ports.camera;
	}
	private get panelContentScene() {
		return this.ports.contentScene;
	}
	private get flatPanelLayer() {
		return this.ports.flatLayer;
	}
	private get nativePanelLayer() {
		return this.ports.nativeLayer;
	}
	private get panelTargets() {
		return this.pointerFrame?.targets ?? this.ports.registrations();
	}
	private get minimaps() {
		return this.pointerFrame?.minimaps ?? this.ports.minimaps();
	}
	private get presentationFrame() {
		return this.pointerFrame?.state ?? this.ports.frame();
	}
	private getZoomLayout() {
		const frame = this.pointerFrame;
		if (!frame) return this.ports.zoomLayout?.();
		if (!frame.zoomResolved) {
			frame.zoom = this.ports.zoomLayout?.();
			frame.zoomResolved = true;
		}
		return frame.zoom;
	}
	private get catalogPresentation() {
		return this.presentationFrame.presentation;
	}
	private get minimapFocus() {
		return this.presentationFrame.minimapFocus;
	}
	private get panelUiFocus() {
		return this.presentationFrame.uiFocus;
	}
	private get pointer() {
		return this.presentationFrame.pointer;
	}
	private requestRender() {
		this.ports.requestRender();
	}
	private getPanelTransitionOpacity(panel?: StagePanelRuntime) {
		return this.ports.transitionOpacity(panel);
	}
	private isPanelTargetVisible(index: number) {
		return this.ports.visible(index);
	}
	private updateMinimapState(minimap: StageMinimapState, focus: number) {
		this.ports.updateMinimap(minimap, focus);
	}
	private readonly domHomes = new Map<
		HTMLElement,
		{ parent: Node; next: ChildNode | null; style: string | null; draggable: string | null; shell: string | null }
	>();
	private readonly nativeShellInteractivity = new Set<HTMLElement>();
	private readonly minimapCssLocalCorners = [
		new THREE.Vector3(),
		new THREE.Vector3(),
		new THREE.Vector3(),
		new THREE.Vector3()
	] as const;
	private readonly minimapCssProjectionCorners = [
		new THREE.Vector2(),
		new THREE.Vector2(),
		new THREE.Vector2(),
		new THREE.Vector2()
	] as const satisfies CssProjectionQuad;
	private readonly panelRuntimes: StagePanelRuntime[] = [];
	private visiblePanelCount = 0;
	private visibleMinimapCount = 0;
	private readonly pointerRegions: { x: number; y: number; width: number; height: number }[] = [];
	/** Use the last submitted layout, never a DOM measurement in pointermove. */
	respondsToPointer(x: number, y: number) {
		return this.pointerRegions.some(region => {
			const dx = Math.max(0, Math.abs(x - region.x) - region.width / 2);
			const dy = Math.max(0, Math.abs(y - region.y) - region.height / 2);
			return getPanelPointerInfluence(Math.hypot(dx, dy), region.width, region.height) > 0;
		});
	}
	rememberDomHome(element: HTMLElement) {
		if (!element.parentNode) return;
		if (!this.domHomes.has(element)) this.domHomes.set(element, {
			parent: element.parentNode,
			next: element.nextSibling,
			style: element.getAttribute('style'),
			shell: element.getAttribute('data-catalog-shell'),
			draggable: element.getAttribute('draggable')
		});
		// Projected content leaves its semantic ancestors. Retain shell identity
		// so navigation can keep the actual header surface and its text continuous.
		// Surface changes can restore the original attributes before reattaching the
		// same content. Reapply shell identity even when its DOM home is already known.
		const home = this.domHomes.get(element)?.parent;
		if (element.closest?.('[data-catalog-shell]') ||
			(home instanceof HTMLElement && home.closest('[data-catalog-shell]')))
			element.setAttribute('data-catalog-shell', '');
	}
	attachPanelContent(element: HTMLElement, panelIndex = 0, inset = 28) {
		this.rememberDomHome(element);
		const runtime = this.panelRuntimes[panelIndex];
		if (!runtime) {
			throw new Error(`No panel exists at index ${panelIndex}`);
		}

		this.updateContentElement(element, runtime, inset);
		element.dataset.stagePanelRenderMode = runtime.domRenderMode;
		element.style.zIndex = `${panelIndex}`;

		const object = new CSS3DObject(element);
		if (runtime.projectionRoot) {
			const projectionRoot = this.createPanelProjectionRoot(object);
			this.setPanelProjectionTransform(
				projectionRoot,
				runtime.options.position.x,
				runtime.options.position.y,
				PANEL_CONTENT_Z
			);
			runtime.contentProjectionRoot = projectionRoot;
			this.panelContentScene.add(projectionRoot);
		} else {
			object.position.set(runtime.options.position.x, runtime.options.position.y, PANEL_CONTENT_Z);
			this.panelContentScene.add(object);
		}
		object.updateMatrixWorld(true);
		element.style.transform = getFlatCss3DTransform(object.matrixWorld);
		runtime.content = object;
		this.requestRender();

		return object;
	}
	attachPanelSurface(element: HTMLElement, panelIndex: number, minimap = false) {
		this.rememberDomHome(element);
		const runtime = this.panelRuntimes[panelIndex];
		if (!runtime) {
			throw new Error(`No panel exists at index ${panelIndex}`);
		}

		this.updateSurfaceElement(
			element,
			runtime,
			runtime.options.width,
			runtime.options.height,
			minimap
		);
		element.dataset.stagePanelRenderMode = runtime.domRenderMode;
		element.style.zIndex = `${panelIndex}`;
		const object = new CSS3DObject(element);
		if (runtime.projectionRoot) {
			const projectionRoot = this.createPanelProjectionRoot(object);
			this.setPanelProjectionTransform(
				projectionRoot,
				runtime.options.position.x,
				runtime.options.position.y,
				PANEL_CONTENT_Z
			);
			runtime.contentProjectionRoot = projectionRoot;
		} else {
			object.position.set(runtime.options.position.x, runtime.options.position.y, PANEL_CONTENT_Z);
		}
		runtime.content = object;
		this.flatPanelLayer.appendChild(element);
		this.requestRender();

		return object;
	}
	updateContentElement(element: HTMLElement, runtime: StagePanelRuntime, inset = 28) {
		const contentInset = Math.max(inset, 0);
		element.style.width = `${Math.max(runtime.options.width - contentInset * 2, 1)}px`;
		element.style.height = `${Math.max(runtime.options.height - contentInset * 2, 1)}px`;
		element.style.boxSizing = 'border-box';
		element.style.left = '0';
		element.style.top = '0';
		element.style.pointerEvents = 'auto';
		element.style.userSelect = 'auto';
	}
	updateSurfaceElement(
		element: HTMLElement,
		runtime: StagePanelRuntime,
		width = runtime.options.width,
		height = runtime.options.height,
		projected = false
	) {
		const widthValue = `${Math.max(width, 1).toFixed(2)}px`;
		const heightValue = `${Math.max(height, 1).toFixed(2)}px`;
		if (element.style.width !== widthValue) element.style.width = widthValue;
		if (element.style.height !== heightValue) element.style.height = heightValue;
		element.style.boxSizing = 'border-box';
		// CSS3DObject also enforces absolute positioning. Keep every flat surface
		// out of normal flow so sibling panels cannot alter each other's projection.
		element.style.position = 'absolute';
		element.style.left = projected ? '0' : '50%';
		element.style.top = projected ? '0' : '50%';
		// The homography maps from the viewport origin. Own that origin explicitly
		// so rendering never needs a layout-flushing offsetLeft/offsetTop read.
		if (projected) element.style.margin = '0';
		element.style.transformOrigin = projected ? '0 0' : '';
		element.style.pointerEvents = 'auto';
		element.style.userSelect = 'auto';
	}
	createPanelProjectionRoot(child: Object3D) {
		const root = new THREE.Group();
		root.matrixAutoUpdate = false;
		child.position.set(0, 0, 0);
		root.add(child);
		return root;
	}
	setPanelProjectionTransform(
		root: THREE.Group,
		targetX: number,
		targetY: number,
		targetZ: number
	) {
		setPanelLocalPerspectiveMatrix(
			root.matrix,
			targetX,
			targetY,
			targetZ,
			this.panelCamera.position.z
		);
		root.matrixWorldNeedsUpdate = true;
	}
	private getCornerControlOffset(panel: StagePanelRuntime, width: number, height: number, uiFocus: number): { x: number; y: number; z: number } {
		const progress = getPanelFocusProgress(uiFocus);
		// At rest the offset is exactly zero: no DOM measurement is needed.
		if (progress === 0) return { x: 0, y: 0, z: 0 };
		const zoom = this.getZoomLayout();
		const inset = zoom
			? zoom.base.layoutWidth - zoom.controls.viewSelector.x - zoom.controls.viewSelector.width
			: MINIMAP_FOCUSED_VIEWPORT_INSET;
		// The render camera spans innerWidth, but classic scrollbars consume part
		// of it. Express the usable viewport edge in that same camera coordinate system.
		const usableWidth = zoom?.base.layoutWidth ?? (typeof document === 'undefined' ? width : document.documentElement.clientWidth);
		const bounds = this.pointerFrame?.controlBounds ?? { left: Infinity, right: -Infinity };
		if (!this.pointerFrame?.controlBounds) {
			for (const control of this.panelRuntimes) if (control.focusReactive === 'top-right') {
				bounds.right = Math.max(bounds.right, control.options.position.x + control.options.width / 2);
				bounds.left = Math.min(bounds.left, control.options.position.x - control.options.width / 2);
			}
			if (this.pointerFrame) this.pointerFrame.controlBounds = bounds;
		}
		const rightEdge = bounds.right;
		const groupOffset = rightEdge - (panel.options.position.x + panel.options.width / 2);
		const endX = usableWidth - width / 2 - inset - panel.options.width / 2 - groupOffset;
		const leftEdge = bounds.left;
		const groupLeft = usableWidth - inset - (rightEdge - leftEdge);
		let topInset = zoom?.controls.viewSelector.y ?? inset;
		// On narrow phones retain the full close-up minimap size and place the
		// complete control row just below it when the two corners would overlap.
		if (this.minimapFocus > 0) for (const [index] of this.minimaps) {
			const minimapPanel = this.panelRuntimes[index];
			if (!minimapPanel || minimapPanel.focusReactive === 'top-right' || !this.isPanelTargetVisible(index)) continue;
			const layout = this.getPanelPointerLayout(minimapPanel, index, width, height, uiFocus);
			const scale = this.panelCamera.position.z / Math.max(this.panelCamera.position.z - layout.focusOffset.z, 1);
			if (groupLeft < layout.centerX + layout.visualWidth * scale / 2 + 8 &&
				topInset + panel.options.height + 8 > layout.centerY - layout.visualHeight * scale / 2 &&
				topInset < layout.centerY + layout.visualHeight * scale / 2 + 8)
				topInset = Math.max(topInset, layout.centerY + layout.visualHeight * scale / 2 + 8);
		}
		const endY = height / 2 - topInset - panel.options.height / 2;
		// At rest, follow the authored document pose. Clamping this starting pose
		// would pin both controls and their summary anchor during ordinary scrolling.
		const startX = panel.options.position.x;
		const startY = panel.options.position.y;
		return {
			x: THREE.MathUtils.lerp(startX, endX, progress) - panel.options.position.x,
			y: THREE.MathUtils.lerp(startY, endY, progress) - panel.options.position.y,
			z: 0
		};
	}
	private getAnchoredCornerControl(panel: StagePanelRuntime, index: number) {
		const frame = this.panelTargets[index]?.frame;
		if (!frame) return undefined;
		return this.panelRuntimes.find((control, controlIndex) =>
			control.focusReactive === 'top-right' &&
			this.panelTargets[controlIndex]?.getFocusAnchor?.() === frame &&
			// Stacked/mobile summaries below the model keep their normal exit path.
			panel.options.position.x - panel.options.width / 2 >= control.options.position.x + control.options.width / 2 - 1 &&
			Math.abs(control.options.position.y - (panel.options.position.y + panel.options.height / 2)) <= control.options.height
		);
	}
	getPanelPointerLayout(
		panel: StagePanelRuntime,
		index: number,
		viewportWidth: number,
		viewportHeight: number,
		uiFocus: number
	) {
		const minimap = this.minimaps.get(index);
		const baseX = panel.options.position.x;
		const baseY = panel.options.position.y;
		const baseWidth = minimap ? minimap.baseWidth : panel.options.width;
		const baseHeight = minimap ? minimap.baseHeight : panel.options.height;
		const minimapFocus = minimap ? this.minimapFocus : 0;
		const zoom = minimap ? this.getZoomLayout() : undefined;
		const compactMinimap = zoom?.base.layout === 'xs' || zoom?.base.layout === 's';
		let minimapAnchor = zoom?.minimapAnchor;
		if (minimap && zoom) {
			const zooming = uiFocus > 0 || minimapFocus > 0 || this.presentationFrame.fullscreen;
			if (!zooming) this.minimapZoomAnchors.delete(panel);
			if (compactMinimap) {
				// options.position belongs to the measured, unzoomed source, including
				// the dock. Never infer the source from the moving/expanded minimap.
				const sourceAnchor = baseY > 0 ? 'top-left' : 'bottom-left';
				minimapAnchor = this.minimapZoomAnchors.get(panel) ?? sourceAnchor;
				if (zooming) this.minimapZoomAnchors.set(panel, minimapAnchor);
			}
		}
		const minimapDestinationY = minimapAnchor === 'top-left'
			? zoom?.controls.viewSelector.y : zoom?.minimap.y;
		const expansion =
			minimap && !this.fixedMinimapSize
				? THREE.MathUtils.lerp(1, (zoom?.minimap.height ?? minimap.options.expandedHeight) / minimap.baseHeight, minimapFocus)
				: 1;
		const visualWidth = baseWidth * expansion;
		const visualHeight = baseHeight * expansion;
		if (panel.focusReactive === 'top-right') {
			const focusOffset = this.getCornerControlOffset(panel, viewportWidth, viewportHeight, uiFocus);
			return { baseX, baseY, centerX: viewportWidth / 2 + baseX + focusOffset.x,
				centerY: viewportHeight / 2 - baseY - focusOffset.y, focusOffset,
				minimap, minimapFocus, visualWidth, visualHeight, viewportVisible: this.isPanelTargetVisible(index) };
		}
		const frame = this.panelTargets[index]?.frame;
		if (!minimap && panel.focusReactive !== false && viewportWidth < 840 &&
			(frame?.closest('[data-spatial-element-media-rail]') || frame?.closest('[data-spatial-summary-aside]'))) {
			const focusOffset = getStackedDetailFocusOffset(uiFocus, viewportHeight);
			return { baseX, baseY, centerX: viewportWidth / 2 + baseX,
				centerY: viewportHeight / 2 - baseY - focusOffset.y, focusOffset,
				minimap, minimapFocus, visualWidth, visualHeight, viewportVisible: this.isPanelTargetVisible(index) };
		}
		const rawFocusOffset = getPanelFocusOffset(
			panel.options,
			uiFocus,
			viewportWidth,
			viewportHeight
		);
		const focusDepth = minimap ? (zoom ? 0 : rawFocusOffset.z * 0.12) : rawFocusOffset.z;
		const cornerControl = !minimap && panel.focusReactive !== false ? this.getAnchoredCornerControl(panel, index) : undefined;
		if (cornerControl) {
			const controlOffset = this.getCornerControlOffset(cornerControl, viewportWidth, viewportHeight, uiFocus);
			const scale = this.panelCamera.position.z / Math.max(this.panelCamera.position.z - focusDepth, 1);
			// Move the projected top-left corner WITH the control, preserving its gap.
			// Counter perspective growth so the panel never expands over the button.
			const focusOffset = {
				x: controlOffset.x + baseWidth * (scale - 1) / 2,
				y: controlOffset.y - baseHeight * (scale - 1) / 2,
				z: focusDepth
			};
			return { baseX, baseY, centerX: viewportWidth / 2 + baseX + focusOffset.x,
				centerY: viewportHeight / 2 - baseY - focusOffset.y, focusOffset,
				minimap, minimapFocus, visualWidth, visualHeight, viewportVisible: this.isPanelTargetVisible(index) };
		}
		const minimapProjectionScale = minimap
			? this.panelCamera.position.z / Math.max(this.panelCamera.position.z - focusDepth, 1)
			: 1;
		const minimapStartTop = viewportHeight / 2 - baseY - baseHeight / 2;
		// Only the lower hero rail exits as a row. An upper/docked preview takes
		// the direct, reversible zoom path to the top-left instead of travelling
		// across the viewport or snapping on a negative travel distance.
		const minimapPositionProgress = zoom && compactMinimap && minimapAnchor === 'bottom-left'
			? Math.min(1, getPanelFocusProgress(uiFocus) * Math.max(1,
				viewportHeight * 0.6 / Math.max(minimapDestinationY! - minimapStartTop, 1)))
			: minimapFocus;
		const minimapPositionOffset = minimap && zoom
			? {
					x: THREE.MathUtils.lerp(viewportWidth / 2 + baseX - baseWidth / 2, zoom.minimap.x, minimapFocus) + visualWidth / 2 - (viewportWidth / 2 + baseX),
					y: viewportHeight / 2 - baseY - (THREE.MathUtils.lerp(minimapStartTop, minimapDestinationY!, minimapPositionProgress) + visualHeight / 2)
				}
			: minimap
			? getMinimapFocusPositionOffset(
					{ x: baseX, y: baseY },
					{ width: minimap.baseWidth, height: minimap.baseHeight },
					{
						width: visualWidth * minimapProjectionScale,
						height: visualHeight * minimapProjectionScale
					},
					{ width: viewportWidth, height: viewportHeight },
					minimapFocus,
					MINIMAP_FOCUSED_VIEWPORT_INSET
				)
			: undefined;
		const focusPerspectiveOffset = minimap
			? undefined
			: getPanelFocusPerspectiveOffset(
					{
						x: baseX + rawFocusOffset.x,
						y: baseY + rawFocusOffset.y
					},
					focusDepth,
					this.panelCamera.position.z
				);
		const focusOffset = minimap
			? {
					x: minimapPositionOffset?.x ?? 0,
					y: minimapPositionOffset?.y ?? 0,
					z: focusDepth
				}
			: {
					x: rawFocusOffset.x + (focusPerspectiveOffset?.x ?? 0),
					y: rawFocusOffset.y + (focusPerspectiveOffset?.y ?? 0),
					z: focusDepth
				};

		return {
			baseX,
			baseY,
			centerX: viewportWidth * 0.5 + baseX + focusOffset.x,
			centerY: viewportHeight * 0.5 - (baseY + focusOffset.y),
			focusOffset,
			minimap,
			minimapFocus,
			visualHeight,
			visualWidth,
			viewportVisible: this.isPanelTargetVisible(index)
		};
	}
	private updateNativeShellPresentation(index: number, focusOffset: { x: number; y: number; z: number },
		opacity: number, blur: number, viewportVisible: boolean, transitionBlocked: boolean) {
		const target = this.panelTargets[index];
		if (!target?.nativeContent || this.minimaps.has(index)) return;
		const surface = target.surfaceElement;
		this.nativeShellInteractivity.add(surface);
		// Native shell content has no CSS3DObject. Project its existing surface from
		// the same focus pose as the GPU panel, keeping the measured frame untouched.
		// In particular, do not feed the zoom transform back into cached scroll boxes.
		const scale = this.panelCamera.position.z / Math.max(this.panelCamera.position.z - focusOffset.z, 1);
		const panel = this.panelRuntimes[index];
		const lift = panel.pointerReactive === 'lift' ? 0 : panel.pointerLift;
		const hover = panel.pointerReactive
			? ` perspective(${this.panelCamera.position.z}px) translateZ(${lift}px) rotateX(${-panel.group.rotation.x}rad) rotateY(${panel.group.rotation.y}rad)` : '';
		setStyle(surface, 'transform-origin', '50% 50%');
		setStyle(surface, 'transform', `translate(${focusOffset.x}px, ${-focusOffset.y - (panel.pointerReactive === 'lift' ? panel.pointerLift : 0)}px) scale(${scale})${hover}`);
		setStyle(surface, 'visibility', viewportVisible && opacity >= 0.01 ? '' : 'hidden');
		const interactive = viewportVisible && !transitionBlocked && opacity >= 0.12;
		setInertLease(surface, this, !interactive);
		setStyle(surface, 'pointer-events', interactive ? '' : 'none');
		setStyle(target.content, '--stage-panel-content-opacity', String(opacity));
		setStyle(target.content, 'filter', blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : '');
	}
	updatePanelPointerInteraction(delta: number) {
		this.pointerFrame = { state: this.ports.frame(), targets: this.ports.registrations(),
			minimaps: this.ports.minimaps(), zoomResolved: false };
		try {
			return this.advancePanelPointerInteraction(delta);
		} finally {
			this.pointerFrame = undefined;
		}
	}
	private advancePanelPointerInteraction(delta: number) {
		const viewportWidth = window.innerWidth;
		const viewportHeight = window.innerHeight;
		const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
		const uiFocus = this.panelUiFocus;
		const layouts = this.panelRuntimes.map((panel, index) =>
			this.getPanelPointerLayout(panel, index, viewportWidth, viewportHeight, panel.focusReactive === false ? 0 : uiFocus)
		);
		let animationActive = false;
		this.visiblePanelCount = 0;
		this.visibleMinimapCount = 0;
		this.pointerRegions.length = 0;

		this.panelRuntimes.forEach((panel, index) => {
			const panelFocus = panel.focusReactive === false || panel.focusReactive === 'top-right' ? 0 : uiFocus;
			const focusOpacity = getPanelFocusOpacity(panelFocus);
			const presentationOpacity = THREE.MathUtils.clamp(this.panelTargets[index]?.getPresentationOpacity?.() ?? 1, 0, 1);
			const {
				baseX,
				baseY,
				centerX,
				centerY,
				focusOffset,
				minimap,
				minimapFocus,
				visualHeight,
				visualWidth,
				viewportVisible
			} = layouts[index];
			const tabsAnchor = this.panelTargets[index]?.frame?.closest?.('[data-spatial-element-tabs-panel-anchor]');
			const detailRoot = tabsAnchor?.closest<HTMLElement>('[data-spatial-element-root]');
			if (detailRoot && viewportWidth >= 840 && !detailRoot.hasAttribute('data-spatial-detail-pane')) {
				// Attach the section stack to the projected bottom edge of its submenu.
				// Its layout anchor stays unchanged, so scrolling never feeds back into measurement.
				const scale = this.panelCamera.position.z / Math.max(this.panelCamera.position.z - focusOffset.z, 1);
				const travel = -focusOffset.y + visualHeight * (scale - 1) / 2;
				setStyle(detailRoot, '--spatial-detail-content-travel', `${travel}px`);
			} else detailRoot?.style.removeProperty('--spatial-detail-content-travel');
			const transitionOpacity = this.getPanelTransitionOpacity(panel);
			const transitionBlocked = this.catalogPresentation.active && Boolean(panel.transitionGroup);
			if (viewportVisible) this.visiblePanelCount += 1;
			if (minimap) {
				minimap.viewportVisible = viewportVisible;
				minimap.layer.visible = viewportVisible && transitionOpacity > 0.001;
				if (viewportVisible) this.visibleMinimapCount += 1;
			}
			if (minimap) {
				// The camera distance is already damped. Applying another size damping
				// would make the minimap trail behind the geometry and miss its phase endpoint.
				minimap.currentWidth = visualWidth;
				minimap.currentHeight = visualHeight;
				panel.glass?.setVisualSize(minimap.currentWidth, minimap.currentHeight, minimap.baseRadius);
				panel.group.scale.x = dampAndSnap(
					panel.group.scale.x,
					1,
					PANEL_POINTER_DAMPING,
					delta,
					0.0001
				);
				panel.group.scale.y = dampAndSnap(
					panel.group.scale.y,
					1,
					PANEL_POINTER_DAMPING,
					delta,
					0.0001
				);
			} else {
				panel.group.scale.x = dampAndSnap(
					panel.group.scale.x,
					1,
					PANEL_POINTER_DAMPING,
					delta,
					0.0001
				);
				panel.group.scale.y = dampAndSnap(
					panel.group.scale.y,
					1,
					PANEL_POINTER_DAMPING,
					delta,
					0.0001
				);
			}
			panel.group.scale.z = dampAndSnap(
				panel.group.scale.z,
				1,
				PANEL_POINTER_DAMPING,
				delta,
				0.0001
			);
			animationActive ||= panel.group.scale.x !== 1;
			animationActive ||= panel.group.scale.y !== 1;
			animationActive ||= panel.group.scale.z !== 1;

			const halfWidth = visualWidth * 0.5;
			const halfHeight = visualHeight * 0.5;
			const focusBlur = getPanelFocusBlur(panelFocus, panel.options);
			let targetX = 0;
			let targetY = 0;
			let targetPointerLift = 0;
			let pointerInfluence = 0;

			if (panel.pointerReactive && viewportVisible && !transitionBlocked && !reducedMotion) {
				this.pointerRegions.push({ x: centerX, y: centerY, width: visualWidth, height: visualHeight });
			}
			if (panel.pointerReactive && this.pointer.active && viewportVisible && !transitionBlocked && !reducedMotion) {
				const pointerX = this.pointer.x - centerX;
				const pointerY = this.pointer.y - centerY;
				const outsideX = Math.max(Math.abs(pointerX) - halfWidth, 0);
				const outsideY = Math.max(Math.abs(pointerY) - halfHeight, 0);
				const distance = Math.hypot(outsideX, outsideY);
				const influence = getPanelPointerInfluence(distance, visualWidth, visualHeight);
				pointerInfluence = influence;
				const lookX = THREE.MathUtils.clamp(pointerX / halfWidth, -1, 1);
				const lookY = THREE.MathUtils.clamp(pointerY / halfHeight, -1, 1);
				const rotation = getPanelPointerRotation(
					lookX,
					lookY,
					influence,
					visualWidth,
					visualHeight
				);

				if (panel.pointerReactive === 'lift') {
					// Compact controls use the same surface with a small, non-tilting hover response.
					targetPointerLift = Math.abs(pointerX) <= halfWidth && Math.abs(pointerY) <= halfHeight ? 2 : 0;
				} else {
					targetX = rotation.x;
					targetY = rotation.y;
					targetPointerLift = PANEL_POINTER_MAX_LIFT * influence;
				}
			}
			panel.pointerLift = dampAndSnap(
				panel.pointerLift,
				targetPointerLift,
				PANEL_POINTER_DAMPING,
				delta,
				0.01
			);
			animationActive ||= panel.pointerLift !== targetPointerLift;
			const pointerProximity = THREE.MathUtils.clamp(
				PANEL_POINTER_MAX_LIFT > 0 ? panel.pointerLift / PANEL_POINTER_MAX_LIFT : 0,
				0,
				1
			);
			const panelOpacity = (minimap ? 1 : focusOpacity) * presentationOpacity;
			const dockOpacity = this.panelTargets[index]?.getSurfaceOpacity?.() ?? 1;
			const surfaceOpacity = THREE.MathUtils.clamp(
				minimap ? (this.presentationFrame.fullscreen ? 1 : THREE.MathUtils.lerp(dockOpacity, 1, minimapFocus)) : dockOpacity,
				0,
				1
			);
			panel.glass?.setVisibilityAlpha(panelOpacity * surfaceOpacity * transitionOpacity);
			panel.group.visible = panel.glass ? panel.group.visible && viewportVisible : viewportVisible;
			if (panel.surface !== 'glass') {
				const surfaceElement = this.panelTargets[index]?.surfaceElement;
				if (surfaceElement) {
					const opacityValue = surfaceOpacity.toFixed(4);
					if (
						surfaceElement.style.getPropertyValue('--stage-panel-surface-opacity') !== opacityValue
					) {
						surfaceElement.style.setProperty('--stage-panel-surface-opacity', opacityValue);
					}
					if (minimap) {
						this.updateSurfaceElement(
							surfaceElement,
							panel,
							minimap.currentWidth,
							minimap.currentHeight,
							true
						);
					}
					const focusOpacityValue = panelOpacity.toFixed(4);
					if (
						surfaceElement.style.getPropertyValue('--stage-panel-focus-opacity') !==
						focusOpacityValue
					) {
						surfaceElement.style.setProperty('--stage-panel-focus-opacity', focusOpacityValue);
					}
				}
			}
			animationActive =
				this.easePanelTransform(
					panel.group,
					targetX,
					targetY,
					baseX + focusOffset.x,
					baseY + focusOffset.y + (panel.pointerReactive === 'lift' ? panel.pointerLift : 0),
					focusOffset.z + (panel.pointerReactive === 'lift' ? 0 : panel.pointerLift),
					delta,
					panel.projectionRoot
				) || animationActive;
			this.updateNativeShellPresentation(index, focusOffset, focusOpacity * presentationOpacity, focusBlur, viewportVisible, transitionBlocked);

			if (minimap) {
				minimap.pointerReveal = dampAndSnap(
					minimap.pointerReveal,
					pointerInfluence,
					MINIMAP_OVERLAY_REVEAL_DAMPING,
					delta,
					0.001
				);
				animationActive ||= minimap.pointerReveal !== pointerInfluence;
				minimap.layer.position.copy(panel.group.position);
				minimap.layer.rotation.copy(panel.group.rotation);
				minimap.layer.scale.copy(panel.group.scale);
				// All minimap layers use the same atomic panel pose so the glass, viewport
				// ring, and floating model cannot drift apart during zoom.
				if (viewportVisible) this.updateMinimapState(minimap, minimapFocus);
			}

			const contentObject = panel.content;
			if (contentObject) {
				const contentOpacity = (minimap ? 1 : focusOpacity) * presentationOpacity;
				const contentBlur = minimap ? 0 : focusBlur;
				const interactiveContent =
					panel.surface === 'glass'
						? contentObject.element
						: (this.panelTargets[index]?.content ?? contentObject.element);
				// Glass content is portaled independently of its surface. Decorations
				// such as the 3D indicator still follow the dock-controlled surface fade.
				if (panel.surface === 'glass') {
					setStyle(interactiveContent, '--stage-panel-surface-opacity', surfaceOpacity.toFixed(4));
				}
				const pointerProximityValue = pointerProximity.toFixed(4);
				if (
					interactiveContent.style.getPropertyValue('--stage-panel-pointer-proximity') !==
					pointerProximityValue
				) {
					interactiveContent.style.setProperty(
						'--stage-panel-pointer-proximity',
						pointerProximityValue
					);
				}
				// Shared destinations must remain measurable while their transition alpha is zero.
				// CSS visibility/opacity gate their paint; CSS3D visibility would set display:none.
				contentObject.visible = viewportVisible && contentOpacity >= 0.01;
				setStyle(contentObject.element, '--stage-panel-content-opacity', `${contentOpacity}`);
				if (panel.surface !== 'glass') {
					// Keep filter off the shell that owns backdrop-filter. Applying it
					// there turns the shell into a Backdrop Root in Chromium.
					setStyle(contentObject.element, 'filter', '');
				}
				setStyle(interactiveContent, 'filter', contentBlur > 0.05 ? `blur(${contentBlur.toFixed(2)}px)` : '');
				const pointerEvents =
					transitionBlocked || contentOpacity * transitionOpacity < 0.12 ? 'none' : 'auto';
				setStyle(contentObject.element, 'pointer-events', pointerEvents);
				setStyle(interactiveContent, 'pointer-events', pointerEvents);
				this.nativeShellInteractivity.add(interactiveContent);
				setInertLease(interactiveContent, this, pointerEvents === 'none' || !viewportVisible);
				animationActive =
					this.easePanelTransform(
						contentObject,
						targetX,
						targetY,
						baseX + focusOffset.x,
						baseY + focusOffset.y + (panel.pointerReactive === 'lift' ? panel.pointerLift : 0),
						PANEL_CONTENT_Z + focusOffset.z + (panel.pointerReactive === 'lift' ? 0 : panel.pointerLift),
						delta,
						panel.contentProjectionRoot
					) || animationActive;
			}
		});

		return animationActive;
	}
	easePanelTransform(
		object: Object3D,
		targetRotationX: number,
		targetRotationY: number,
		targetX: number,
		targetY: number,
		targetZ: number,
		delta: number,
		projectionRoot?: THREE.Group
	) {
		object.rotation.x = dampAndSnap(
			object.rotation.x,
			targetRotationX,
			PANEL_POINTER_DAMPING,
			delta,
			0.00005
		);
		object.rotation.y = dampAndSnap(
			object.rotation.y,
			targetRotationY,
			PANEL_POINTER_DAMPING,
			delta,
			0.00005
		);
		if (projectionRoot) {
			object.position.set(0, 0, 0);
			this.setPanelProjectionTransform(projectionRoot, targetX, targetY, targetZ);
		} else {
			const anchoredPosition = getPerspectiveAnchoredPanelPosition(
				targetX,
				targetY,
				targetZ,
				this.panelCamera.position.z
			);
			// Commit the complete focus pose together. Independently damping Z and then
			// deriving X/Y from that lagging depth caused projected panels to overshoot
			// and briefly reverse direction during close-up transitions.
			object.position.set(anchoredPosition.x, anchoredPosition.y, targetZ);
		}

		return object.rotation.x !== targetRotationX || object.rotation.y !== targetRotationY;
	}
	updatePanelDomRenderModes() {
		let transitionPending = false;

		this.panelRuntimes.forEach((panel, index) => {
			const content = panel.content;
			const projectionRoot = panel.contentProjectionRoot;
			if (!content || !projectionRoot || this.minimaps.has(index)) {
				panel.nativeRestFrames = 0;
				this.setPanelDomRenderMode(panel, 'spatial');
				return;
			}

			const rotationAtRest =
				Math.abs(content.rotation.x) <= PANEL_NATIVE_ROTATION_EPSILON &&
				Math.abs(content.rotation.y) <= PANEL_NATIVE_ROTATION_EPSILON &&
				Math.abs(content.rotation.z) <= PANEL_NATIVE_ROTATION_EPSILON;
			const depthAtRest =
				Math.abs(projectionRoot.matrix.elements[14] - PANEL_CONTENT_Z) <=
				PANEL_NATIVE_DEPTH_EPSILON;

			if (!rotationAtRest || !depthAtRest) {
				panel.nativeRestFrames = 0;
				this.setPanelDomRenderMode(panel, 'spatial');
				return;
			}

			panel.nativeRestFrames = Math.min(panel.nativeRestFrames + 1, PANEL_NATIVE_REST_FRAMES);
			if (panel.nativeRestFrames >= PANEL_NATIVE_REST_FRAMES) {
				this.setPanelDomRenderMode(panel, 'native');
			} else if (panel.domRenderMode !== 'native') {
				transitionPending = true;
			}
		});

		return transitionPending;
	}
	setPanelDomRenderMode(panel: StagePanelRuntime, mode: 'native' | 'spatial') {
		if (!panel.content || panel.domRenderMode === mode) return;

		panel.domRenderMode = mode;
		const element = panel.content.element;
		const focused = element.contains(document.activeElement)
			? (document.activeElement as HTMLElement)
			: undefined;
		const restoreFocus = () => {
			if (focused?.isConnected && document.activeElement !== focused)
				focused.focus({ preventScroll: true });
		};
		element.dataset.stagePanelRenderMode = mode;

		if (mode === 'native') {
			if (panel.surface === 'glass') {
				(panel.contentProjectionRoot ?? panel.content).removeFromParent();
			}
			this.nativePanelLayer.appendChild(element);
			restoreFocus();
			return;
		}

		element.style.transform = '';
		element.style.transformOrigin = '';
		if (panel.surface === 'glass') {
			element.style.left = '0';
			element.style.top = '0';
			const contentRoot = panel.contentProjectionRoot ?? panel.content;
			if (contentRoot.parent !== this.panelContentScene) this.panelContentScene.add(contentRoot);
		} else {
			element.style.left = '50%';
			element.style.top = '50%';
			this.flatPanelLayer.appendChild(element);
		}
		restoreFocus();
	}
	renderFlatPanelSurfaces() {
		this.panelRuntimes.forEach((panel, index) => {
			if (!panel.content || (panel.surface === 'glass' && panel.domRenderMode === 'spatial'))
				return;

			const { content } = panel;
			content.element.style.display = content.visible ? '' : 'none';
			if (!content.visible) return;

			panel.contentProjectionRoot?.updateMatrixWorld(true);
			content.updateMatrixWorld(true);
			const minimap = this.minimaps.get(index);
			if (minimap) {
				this.renderFlatMinimapSurface(
					content.element,
					minimap,
					minimap.currentWidth,
					minimap.currentHeight
				);
				return;
			}
			if (panel.domRenderMode === 'native') {
				this.renderNativePanelSurface(panel);
				return;
			}
			content.element.style.transform = getFlatCss3DTransform(content.matrixWorld);
		});
	}
	renderNativePanelSurface(panel: StagePanelRuntime) {
		const content = panel.content;
		if (!content) return;

		panel.contentProjectionRoot?.updateMatrixWorld(true);
		content.updateMatrixWorld(true);
		const element = content.element;
		const width = Number.parseFloat(element.style.width) || element.offsetWidth;
		const height = Number.parseFloat(element.style.height) || element.offsetHeight;
		const matrix = content.matrixWorld.elements;
		const position = getNativePanelDomPosition(
			{ x: matrix[12], y: matrix[13] },
			{ width, height },
			{ width: window.innerWidth, height: window.innerHeight },
			window.devicePixelRatio
		);

		element.style.left = `${position.left}px`;
		element.style.top = `${position.top}px`;
		element.style.transform = 'none';
		element.style.transformOrigin = '0 0';
	}
	renderFlatMinimapSurface(
		element: HTMLElement,
		minimap: StageMinimapState,
		panelWidth: number,
		panelHeight: number
	) {
		const halfWidth = panelWidth * 0.5;
		const halfHeight = panelHeight * 0.5;
		const viewportWidth = Math.max(window.innerWidth, 1);
		const viewportHeight = Math.max(window.innerHeight, 1);
		const localCorners = this.minimapCssLocalCorners;
		const projectedCorners = this.minimapCssProjectionCorners;
		localCorners[0].set(-halfWidth, halfHeight, 0);
		localCorners[1].set(halfWidth, halfHeight, 0);
		localCorners[2].set(halfWidth, -halfHeight, 0);
		localCorners[3].set(-halfWidth, -halfHeight, 0);

		localCorners.forEach((corner, index) => {
			corner.applyMatrix4(minimap.layer.matrixWorld).project(minimap.screenCamera);
			projectedCorners[index].set(
				(corner.x + 1) * viewportWidth * 0.5,
				(1 - corner.y) * viewportHeight * 0.5
			);
		});

		const cssWidth = Number.parseFloat(element.style.width) || panelWidth;
		const cssHeight = Number.parseFloat(element.style.height) || panelHeight;
		const transform = getProjectiveCssMatrix3d(projectedCorners, cssWidth, cssHeight);
		if (transform) element.style.transform = transform;
	}
}
