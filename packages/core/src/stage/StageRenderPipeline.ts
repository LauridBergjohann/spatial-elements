import { createOutlineOpacity } from './interactionOutline.js';
import { getRefinementSize } from './SpatialElementRefinement.js';
import { getMinimapMeasurementMode } from './minimapMeasurement.js';
import { parseRenderMeasurement } from './renderMeasurement.js';
import type { PreparedHigh } from '../catalog/CatalogPreparation.js';
import { gaussianTargets } from './renderTargetInventory.js';
import { clearFullTarget, withRendererState, withVisibility } from './rendererState.js';
import { BackgroundLayerOutput } from './BackgroundLayerOutput.js';
import { CatalogWarmOutputContext } from '../catalog/CatalogWarmOutputContext.js';
import { HeldSceneCapture } from './HeldSceneCapture.js';
import { SequenceTransitionPass, type SequenceTransition } from './SequenceTransitionPass.js';

import type { StagePanelRuntime } from './StagePanelRuntime.js';

import * as THREE from 'three/webgpu';

import { CatalogSpatialElementLayer } from '../catalog/CatalogSpatialElementLayer.js';
import { approachFraming, SpatialGeometryCapture, type SpatialElementProjection } from '../catalog/SpatialGeometryCapture.js';

import { gaussianBlur } from 'three/addons/tsl/display/GaussianBlurNode.js';
import {
	Fn,
	If,
	mix,
	texture,
	uniform,
	uv,
	vec4
} from 'three/tsl';
import type { Mesh, Object3D } from 'three';
import {
	inverseAcesToneMapping,
	LiquidGlassPanel,
	STAGE_TONE_MAPPING_EXPOSURE,
	type LiquidGlassPanelOptions
} from './LiquidGlassPanel.js';

import type { StageMinimapState } from './minimap/MinimapState.js';
import { isMesh } from './stageSceneUtils.js';
import type { StageInteractionTheme, StageRenderSettings } from './stageTypes.js';
import { getStageRenderPixelRatio, resolveStageRenderSettings } from './renderSettings.js';
interface PanelBlurCapture {
	/** Intermediate pixels per CSS pixel; independent of output DPR/scroll quality. */
	resolutionScale: number;
	effect?: ReturnType<typeof gaussianBlur>;
	material: THREE.NodeMaterial;
	quad: THREE.QuadMesh;
	target: THREE.RenderTarget;
}
interface StageRenderTargetSet {
	scale: number;
	sceneCapture: THREE.RenderTarget;
	panelBlurCaptures: Map<number, PanelBlurCapture>;
}
/** Internal proof of the exact target/configuration which completed reveal warming. */
export interface DeferredScrollWarmup {
	readonly owner: StageRenderPipeline;
	readonly current: () => boolean;
	used: boolean;
}
const SCROLL_RENDER_SCALE = 0.82;

export interface StageRenderPorts {
	renderInspection?(): void;
	hasModelSequence?(): boolean;
	sequenceTransition?(): SequenceTransition | undefined;
	withSequenceEndpoint?(complete: boolean, draw: () => void): void;
	pageBackground?: string;
	renderSettings?: StageRenderSettings;
	renderer: THREE.WebGPURenderer;
	container: HTMLElement;
	backgroundCanvas: HTMLCanvasElement;
	backgroundCanvasTarget: THREE.CanvasTarget;
	scene: THREE.Scene;
	backgroundScene: THREE.Scene;
	tintScene: THREE.Scene;
	panelScene: THREE.Scene;
	camera: THREE.PerspectiveCamera;
	panelCamera: THREE.PerspectiveCamera;
	tintCamera: THREE.OrthographicCamera;
	panelRuntimes(): readonly StagePanelRuntime[];
	minimaps(): ReadonlyMap<number, StageMinimapState>;
	minimapScene(): THREE.Scene;
	catalogLayer(): Pick<CatalogSpatialElementLayer, 'hasRearOutput' | 'renderRear' | 'draw'> | undefined;
	spatialCapture(): SpatialGeometryCapture | undefined;
	renderFlight?(): boolean;
	exitingMinimaps(): readonly { capture: SpatialGeometryCapture; minimap: StageMinimapState }[];
	contentSecondaries(): readonly { capture: SpatialGeometryCapture }[];
	fallbackPanelOptions(): readonly LiquidGlassPanelOptions[];
	interactionTheme(): StageInteractionTheme;
	frame(): Readonly<{
		outgoingBackground: boolean;
		catalogDockTarget: boolean;
		catalogHandoff: boolean;
		catalogMotionComplete: boolean;
		stageViewportVisible: boolean;
		detailMediaActive?: boolean;
		modelHover: boolean;
		outlineOpacity?: number;
		modelInteractionActive: boolean;
		catalog: boolean;
		pageModelReady: boolean;
		backgroundReveal: number;
	}>;
	renderStage(): void;
	renderEnvironment?(visible: boolean, cover: (opacity: number) => void): boolean;
	renderMinimapBlur(minimap: StageMinimapState): void;
	renderMinimapPanelCapture(minimap: StageMinimapState): void;
	getPanelTransitionOpacity(panel?: StagePanelRuntime): number;
	isInteractionMesh(mesh: Mesh): boolean;
}

/** Owns GPU output bands, passes and target lifetimes; never schedules frames or navigation. */
export class StageRenderPipeline {
	private heldSceneCaptures = new WeakMap<THREE.RenderTarget, HeldSceneCapture>();
	private holdingSceneCapture = false;
	private readonly measurementMode = getMinimapMeasurementMode();
	private readonly renderMeasurement = parseRenderMeasurement(
		typeof window === 'undefined' ? '' : (window.location?.search ?? '')
	);
	private readonly fuseOutline = ![
		'halo-separate',
		'halo-mask-only',
		'halo-frozen-mask',
		'halo-half-mask'
	].includes(this.renderMeasurement);
	private readonly measuredBackdropSeeds = new WeakMap<THREE.RenderTarget, string>();
	private readonly preparedZoomViews = new WeakSet<StageMinimapState>();
	private disposed = false;
	private warmConfiguration = 0;
	private inactiveScrollWarmups = 0;
	private renderSettings = resolveStageRenderSettings();
	private readonly backgroundOutputRequested = (() => {
		const query = new URLSearchParams(typeof window === 'undefined' ? '' : window.location?.search ?? '');
		return query.get('stage-test') === '1' && query.get('stage-background-output') === '1';
	})();
	private backgroundOutputInitialized = false;
	private backgroundOutput?: BackgroundLayerOutput;
	private catalogWarmOutput?: CatalogWarmOutputContext;
	/** Called after renderer.init, before mounting or ever drawing the Background Canvas. */
	initializeBackgroundOutput() {
		if (!this.backgroundOutputRequested || this.backgroundOutputInitialized || this.disposed) return;
		this.backgroundOutputInitialized = true;
		const renderer = this.ports.renderer, canvas = renderer.getCanvasTarget(), target = renderer.getRenderTarget();
		try {
			this.resizeCanvasTarget(this.ports.backgroundCanvasTarget, window.innerWidth, window.innerHeight, this.getFullPixelRatio());
			this.backgroundOutput = BackgroundLayerOutput.create(this.ports.renderer, this.ports.backgroundCanvasTarget);
			if (!this.backgroundOutput) return;
			try {
				// Prepare the final Canvas-output owner during ordinary initialization,
				// before there is any outgoing Canvas content to preserve.
				if (!this.backgroundOutput.clearTransparent()) this.fallbackBackgroundOutput();
			} catch { this.fallbackBackgroundOutput(); }
		} finally { renderer.setCanvasTarget(canvas); renderer.setRenderTarget(target); }
	}
	private invalidateCatalogWarmOutput() {
		this.catalogWarmOutput?.dispose();
		this.catalogWarmOutput = undefined;
	}
	private fallbackBackgroundOutput() {
		this.invalidateCatalogWarmOutput();
		this.backgroundOutput?.selectFallback();
		this.warmConfiguration++;
	}
	get backgroundOutputHeld() { return this.backgroundOutputRequested && this.ports.frame().outgoingBackground; }
	/** Preparation/eligibility may acquire a lease. Diagnostics must use peek instead. */
	ensureCatalogWarmOutputContext(): CatalogWarmOutputContext | undefined {
		const owner = this.backgroundOutput;
		if (!owner || this.backgroundOutputHeld || this.disposed) return;
		if (owner.getStats().mode !== 'explicit') { this.invalidateCatalogWarmOutput(); return; }
		return withRendererState(this.ports.renderer, () => {
			this.ports.renderer.setCanvasTarget(this.ports.backgroundCanvasTarget);
			if (this.catalogWarmOutput?.isCurrent(this.ports.renderer)) return this.catalogWarmOutput;
			this.invalidateCatalogWarmOutput();
			const handle = owner.captureScratch();
			if (handle) this.catalogWarmOutput = CatalogWarmOutputContext.createBorrowed(this.ports.renderer, handle,
				() => !this.disposed && this.backgroundOutput === owner);
			if (!this.catalogWarmOutput) this.fallbackBackgroundOutput();
			return this.catalogWarmOutput;
		});
	}
	peekCatalogWarmOutputContext() { return this.catalogWarmOutput; }
	getBackgroundOutputStats() {
		// Query-gated diagnostics only: Map.has cannot allocate Three's implicit target.
		const buffers = this.backgroundOutputRequested
			? (this.ports.renderer as unknown as { _frameBufferTargets?: unknown })._frameBufferTargets : undefined;
		return { requested: this.backgroundOutputRequested, initialized: this.backgroundOutputInitialized,
			...(this.backgroundOutput?.getStats() ?? { mode: 'legacy' as const }),
			held: this.backgroundOutputHeld,
			targetTextureId: this.backgroundOutput?.getRenderTargets()[0]?.texture.uuid ?? null,
			implicitBackgroundTarget: buffers instanceof Map ? Map.prototype.has.call(buffers, this.ports.backgroundCanvasTarget) as boolean : null,
			catalogProfile: this.catalogWarmOutput?.profileKey ?? null,
			catalogProfileCurrent: this.catalogWarmOutput?.isCurrent(this.ports.renderer) ?? false };
	}
	/** A held Canvas keeps both its pixels and dimensions until normal publication resumes. */
	private syncBackgroundOutputSize() {
		const owner = this.backgroundOutput;
		if (!owner || this.backgroundOutputHeld || owner.getStats().mode !== 'explicit') return;
		const canvas = this.ports.backgroundCanvasTarget, size = canvas.getSize(this.displaySize), ratio = this.getFullPixelRatio();
		if (size.x !== window.innerWidth || size.y !== window.innerHeight || canvas.getPixelRatio() !== ratio) {
			this.invalidateCatalogWarmOutput(); this.warmConfiguration++;
			this.resizeCanvasTarget(canvas, window.innerWidth, window.innerHeight, ratio);
		}
		if (!owner.resize()) this.fallbackBackgroundOutput();
	}
	private backgroundCleared?: THREE.CanvasTarget;
	private readonly clearedSize = new THREE.Vector2();
	private readonly currentSize = new THREE.Vector2();
	private renderBackgroundOutput(publish = true) {
		if (!this._stageDisplayQuad || (publish && this.backgroundOutputHeld)) return;
		this.backgroundCleared = undefined;
		const owner = this.backgroundOutput;
		if (owner?.getStats().mode === 'explicit') {
			try {
				if (owner.compose(this._stageDisplayQuad, () => this.renderBackgroundPanels(), publish)) return;
			} catch { /* The experiment declines permanently; use the established output path. */ }
			this.fallbackBackgroundOutput();
		}
		// Once the explicit owner declines, even a masked legacy Canvas draw can
		// replace its presented image. Skip that optional warm pass while held.
		if (!publish && this.backgroundOutputHeld) return;
		if (publish) {
			this.renderStageDisplay(); this.renderBackgroundPanels();
		} else {
			const renderer = this.ports.renderer, auto = renderer.autoClear;
			try {
				renderer.setCanvasTarget(this.ports.backgroundCanvasTarget); renderer.setRenderTarget(null);
				renderer.setScissor(new THREE.Vector4(0, 0, 0, 0)); renderer.setScissorTest(true); renderer.autoClear = false;
				this._stageDisplayQuad.render(renderer); this.renderBackgroundPanels();
			} finally { renderer.autoClear = auto; }
		}
	}
	private clearBackgroundOutput() {
		// In a grid the detail canvas stays transparent while the products
		// move on the foreground canvas. Avoid a full-screen clear per sample.
		if (this.backgroundOutputHeld) return;
		const canvas = this.ports.backgroundCanvasTarget;
		if (this.backgroundCleared === canvas && canvas.getDrawingBufferSize(this.currentSize).equals(this.clearedSize)) return;
		if (this.backgroundOutput?.getStats().mode === 'explicit') {
			try { if (this.backgroundOutput.clearTransparent()) return; }
			catch { /* Terminal fallback, as for complete composition. */ }
			this.fallbackBackgroundOutput();
		}
		this.ports.renderer.setCanvasTarget(this.ports.backgroundCanvasTarget);
		this.ports.renderer.setRenderTarget(null); this.ports.renderer.setClearColor(0, 0); this.ports.renderer.clear();
		this.backgroundCleared = canvas;
		canvas.getDrawingBufferSize(this.clearedSize);
	}
	/** Retain the last DETAIL background while its geometry is owned by a transition. */
	freezeBackground() {
		this.syncBackgroundOutputSize();
		const targets = this._activeRenderTargets;
		if (!targets) return false;
		// Never bake the old screen-space halo into the outgoing background snapshot.
		this.displayOutlineOpacity.value = 0;
		withRendererState(this.ports.renderer, () => {
			this.ports.renderer.setCanvasTarget(this.ports.backgroundCanvasTarget);
			this.ports.renderer.setRenderTarget(targets.sceneCapture);
			this.renderStageContents();
			this.renderBackgroundOutput();
		});
		return true;
	}
	async warmHigh(high: PreparedHigh, environment: THREE.Texture, drawLow: () => void) {
		const scene = new THREE.Scene();
		scene.environment = environment;
		scene.environmentIntensity = 0.5;
		scene.add(high.pose);
		const camera = new THREE.PerspectiveCamera(
			45,
			window.innerWidth / window.innerHeight,
			0.01,
			100
		);
		camera.position.z = 5;
		const size = this.ports.renderer.getDrawingBufferSize(new THREE.Vector2());
		const warmSize = getRefinementSize(size.x, size.y);
		const target = new THREE.RenderTarget(warmSize.width, warmSize.height, {
			type: THREE.HalfFloatType,
			samples: 4
		});
		const destination = this.ports.renderer.getRenderTarget();
		const clear = this.ports.renderer.getClearColor(new THREE.Color());
		const alpha = this.ports.renderer.getClearAlpha();
		try {
			this.ports.renderer.setRenderTarget(target);
			this.ports.renderer.setClearColor(0, 0);
			high.blend.render(
				this.ports.renderer,
				(useHigh) => {
					this.ports.renderer.clear();
					if (useHigh) this.ports.renderer.render(scene, camera);
					else drawLow();
				},
				false,
				0
			);
		} finally {
			this.ports.renderer.setRenderTarget(destination);
			this.ports.renderer.setClearColor(clear, alpha);
			high.pose.removeFromParent();
			target.dispose();
		}
		const device = (this.ports.renderer.backend as unknown as { device?: GPUDevice }).device;
		await device?.queue.onSubmittedWorkDone();
	}

	getRenderTargets() {
		return [
			...this.sequenceTransition.targets,
			...(this.backgroundOutput?.getRenderTargets() ?? []),
			...(this.outlineMaskTarget ? [this.outlineMaskTarget] : []),
			...[this.fullQualityTargets, this.scrollQualityTargets].flatMap((set) =>
				set
					? [
							set.sceneCapture,
							...[...set.panelBlurCaptures.values()].flatMap((blur) => [
								blur.target,
								...gaussianTargets(blur.effect)
							])
						]
					: []
			)
		];
	}
	getCanvasOutputs() {
		return [
			this.ports.backgroundCanvasTarget,
			this.foregroundCanvasTarget,
			this.carouselRearTarget
		].flatMap((target, index) => {
			if (!target) return [];
			const size = target.getDrawingBufferSize(new THREE.Vector2());
			return [
				{
					band: ['background', 'foreground', 'carousel-rear'][index],
					width: size.x,
					height: size.y,
					colorAttachments: 1,
					depthAttachments: 1
				}
			];
		});
	}
	constructor(private readonly ports: StageRenderPorts) {
		this.updateInteractionTheme();
		this.setRenderSettings(ports.renderSettings);
		this.setPageBackground(ports.pageBackground ?? '#ffffff');
		// NodeMaterial applies premultipliedAlpha in setupOutput. Supply straight
		// RGB here; multiplying twice darkens the middle of the background reveal.
		this.backgroundCoverMaterial.fragmentNode = vec4(
			inverseAcesToneMapping(this.backgroundCoverColor), this.backgroundCoverOpacity
		);
		this.backgroundCoverMaterial.depthTest = this.backgroundCoverMaterial.depthWrite = false;
		this.backgroundCoverMaterial.transparent =
			this.backgroundCoverMaterial.premultipliedAlpha = true;
		this.backgroundCoverMaterial.toneMapped = false;
	}
	private readonly backgroundCoverOpacity = uniform(0);
	private readonly backgroundCoverColor = uniform(new THREE.Vector3(1, 1, 1));
	setPageBackground(value: string) {
		this.heldSceneCaptures = new WeakMap();
		const color = new THREE.Color(value);
		this.backgroundCoverColor.value.set(color.r, color.g, color.b);
	}
	private readonly backgroundCoverMaterial = new THREE.NodeMaterial();
	private readonly backgroundCover = new THREE.QuadMesh(this.backgroundCoverMaterial);
	private readonly outlineMaskScene = new THREE.Scene();
	private readonly outlineColor = uniform(new THREE.Color());
	private readonly outlineStrength = uniform(1);
	private readonly outlineGlow = uniform(1);
	updateInteractionTheme() {
		this.heldSceneCaptures = new WeakMap();
		const theme = this.ports.interactionTheme();
		this.outlineColor.value.set(theme.outlineColor);
		this.outlineStrength.value = theme.outlineOpacity;
		this.outlineGlow.value = theme.outlineGlow;
		this.resizeOutline(this.outlineWidth, this.outlineHeight);
	}
	private _minimapOverlayCapturePasses = 0;
	private _renderTargetSetCreations = 0;
	private _renderTargetSetResizes = 0;
	private _renderTargetSetWarmups = 0;
	private _stageModelRenderPasses = 0;
	private _panelBlurRenderPasses = 0;
	private _panelSceneRenderPasses = 0;
	private _minimapSceneRenderPasses = 0;
	private outlineMaskModel?: Object3D;
	private outlineSourceModel?: Object3D;
	private outlineNodes: { source: Object3D; mask: Object3D }[] = [];
	private outlineMaskMaterial?: THREE.MeshBasicMaterial;
	private outlineCompositeMaterial?: THREE.MeshBasicNodeMaterial;
	private outlineQuad?: THREE.QuadMesh;
	private outlineMaskTarget?: THREE.RenderTarget;
	private outlineMaskValid = false;
	private readonly emptyOutlineMask = new THREE.DataTexture(new Uint8Array(4), 1, 1);
	private readonly displayOutlineMask = texture(this.emptyOutlineMask);
	private readonly displayOutlineOpacity = uniform(0);
	private outlineWidth = 1;
	private outlineHeight = 1;
	private outlineTexel = uniform(new THREE.Vector2(1, 1));
	private outlineGlowTexel = uniform(new THREE.Vector2(1, 1));
	private outlineOpacityScale = uniform(1);
	private fullQualityTargets?: StageRenderTargetSet;
	private scrollQualityTargets?: StageRenderTargetSet;
	private _activeRenderTargets?: StageRenderTargetSet;
	private stageDisplayMaterial?: THREE.NodeMaterial;
	private _stageDisplayQuad?: THREE.QuadMesh;
	private readonly displayViewport = new THREE.Vector4();
	private readonly displaySize = new THREE.Vector2();
	private stageDisplayTextureNode?: THREE.TextureNode;
	private foregroundCanvasTarget?: THREE.CanvasTarget;
	private carouselRearTarget?: THREE.CanvasTarget;
	private carouselRearCanvas?: HTMLCanvasElement;
	private carouselRearSize = new THREE.Vector3();
	private carouselRearClear = false;
	private foregroundCanvas?: HTMLCanvasElement;
	configureRenderer() {
		this.ports.renderer.toneMapping = THREE.ACESFilmicToneMapping;
		this.ports.renderer.toneMappingExposure = STAGE_TONE_MAPPING_EXPOSURE;
		this.ports.renderer.setClearColor(0xffffff, 1);
		this.ports.renderer.autoClear = false;
		this.ports.backgroundCanvas.tabIndex = -1;
		this.ports.backgroundCanvas.style.touchAction = 'pan-y';
	}
	renderCarouselRear() {
		const layer = this.ports.catalogLayer();
		const active = layer?.hasRearOutput() ?? false;
		if (!this.carouselRearTarget && !active) return;
		if (!this.carouselRearTarget) {
			const canvas = document.createElement('canvas');
			canvas.className = 'stage-webgpu-carousel-rear';
			canvas.setAttribute('aria-hidden', 'true');
			this.carouselRearCanvas = canvas;
			this.carouselRearTarget = new THREE.CanvasTarget(canvas);
			this.ports.container.appendChild(canvas);
		}
		const target = this.carouselRearTarget;
		const width = window.innerWidth,
			height = window.innerHeight,
			ratio = this.getFullPixelRatio();
		const resized = (
			this.carouselRearSize.x !== width ||
			this.carouselRearSize.y !== height ||
			this.carouselRearSize.z !== ratio
		);
		// Clear the formerly visible layer once. Keep its allocation for Back/Cancel,
		// but do not switch canvases or submit empty passes on subsequent detail frames.
		if (!active && this.carouselRearClear && !resized) return;
		withRendererState(this.ports.renderer, () => {
			this.carouselRearClear = false;
			if (resized) {
				this.resizeCanvasTarget(target, width, height, ratio);
				this.carouselRearSize.set(width, height, ratio);
			}
			this.ports.renderer.setCanvasTarget(target);
			this.ports.renderer.setRenderTarget(null);
			this.ports.renderer.setClearColor(0x000000, 0);
			if (active) this.ports.renderer.clear();
			else clearFullTarget(this.ports.renderer);
			if (active) layer!.renderRear(this.ports.renderer);
			else this.carouselRearClear = true;
		});
	}
	createForegroundCanvas() {
		const canvas = document.createElement('canvas');
		canvas.className = 'stage-webgpu-foreground';
		canvas.setAttribute('aria-hidden', 'true');
		this.foregroundCanvas = canvas;
		this.foregroundCanvasTarget = new THREE.CanvasTarget(canvas);
		this.ports.container.appendChild(canvas);
		this.ports.renderer.setCanvasTarget(this.ports.backgroundCanvasTarget);
	}
	createModelOutline(model: Object3D) {
		// Sequence endpoints change visibility, not geometry. Re-cloning here used
		// to rebuild hundreds of objects exactly as the assembly wipe finished.
		if (this.outlineSourceModel === model && this.outlineMaskModel) {
			this.syncOutlineVisibility();
			return;
		}
		this.outlineMaskModel?.removeFromParent();
		this.outlineMaskMaterial ??= new THREE.MeshBasicMaterial({
			color: 0xffffff,
			depthTest: true,
			depthWrite: true,
			side: THREE.DoubleSide,
			toneMapped: false
		});

		const maskModel = model.clone(true);
		this.outlineNodes = [];
		const pair = (source: Object3D, mask: Object3D) => {
			this.outlineNodes.push({ source, mask });
			if (isMesh(mask)) mask.material = this.outlineMaskMaterial!;
			for (let index = 0; index < source.children.length; index++) pair(source.children[index], mask.children[index]);
		};
		// Clones retain child order; pairing once is linear and also works with
		// duplicate glTF mesh names (name-based searches were quadratic).
		pair(model, maskModel);
		this.syncOutlineVisibility();

		this.outlineMaskModel = maskModel;
		this.outlineSourceModel = model;
		maskModel.matrixAutoUpdate = false;
		this.outlineMaskScene.add(maskModel);
		// Low/High changes replace the silhouette, not its viewport-sized storage.
		// StageDisplay binds this sampler even while its opacity branch is zero;
		// replacing it mid-reveal would recreate the texture and MSAA attachment.
		if (!this.outlineMaskTarget) {
			this.outlineMaskTarget = new THREE.RenderTarget(1, 1, {
				depthBuffer: true,
				stencilBuffer: false,
				samples: 4
			});
			this.outlineMaskTarget.texture.minFilter = THREE.LinearFilter;
			this.outlineMaskTarget.texture.magFilter = THREE.LinearFilter;
			this.outlineMaskTarget.texture.generateMipmaps = false;
			this.displayOutlineMask.value = this.outlineMaskTarget.texture;
			this.outlineCompositeMaterial = this.createOutlineCompositeMaterial(
				this.outlineMaskTarget.texture
			);
			this.outlineQuad = new THREE.QuadMesh(this.outlineCompositeMaterial);
		}
		// High refinement can replace the silhouette long after the last window resize.
		this.resizeOutline(this.outlineWidth, this.outlineHeight);
	}
	private syncOutlineVisibility() {
		for (const { source, mask } of this.outlineNodes)
			mask.visible = source.visible && (!isMesh(source) || this.ports.isInteractionMesh(source));
		this.outlineMaskValid = false;
	}
	private createOutlineOpacity(mask: THREE.TextureNode) {
		return createOutlineOpacity(mask, {
			color: this.outlineColor, strength: this.outlineStrength, glow: this.outlineGlow,
			opacityScale: this.outlineOpacityScale, texel: this.outlineTexel, glowTexel: this.outlineGlowTexel
		}, this.renderMeasurement === 'halo-unconditional');
	}
	private createOutlineCompositeMaterial(maskTexture: THREE.Texture) {
		const material = new THREE.MeshBasicNodeMaterial({
			blending: THREE.NormalBlending,
			depthTest: false,
			depthWrite: false,
			transparent: true
		});
		material.fragmentNode = vec4(inverseAcesToneMapping(this.outlineColor.rgb),
			this.createOutlineOpacity(texture(maskTexture)));
		material.toneMapped = false;
		return material;
	}
	disposeSceneCapture() {
		this.warmConfiguration++;
		this.disposeRenderTargetSet(this.fullQualityTargets);
		this.disposeRenderTargetSet(this.scrollQualityTargets);
		this.stageDisplayMaterial?.dispose();
		this.fullQualityTargets = undefined;
		this.scrollQualityTargets = undefined;
		this._activeRenderTargets = undefined;
		this.stageDisplayMaterial = undefined;
		this._stageDisplayQuad = undefined;
		this.stageDisplayTextureNode = undefined;
	}
	createSceneCapture() {
		this.warmConfiguration++;
		const blurKeys = new Set(
			this.ports.fallbackPanelOptions().map((options) => this.getPanelBlurKey(options))
		);
		this.fullQualityTargets = this.createRenderTargetSet(1, blurKeys);
		this.scrollQualityTargets = this.createRenderTargetSet(SCROLL_RENDER_SCALE, blurKeys);
		this._activeRenderTargets = this.fullQualityTargets;

		this.stageDisplayTextureNode = texture(this.fullQualityTargets.sceneCapture.texture);
		this.stageDisplayMaterial = new THREE.NodeMaterial();
		// CanvasTarget already runs WebGPURenderer's output transform after this
		// fullscreen copy. Keep the capture linear here so ACES and sRGB are applied
		// exactly once; using renderOutput() here would wash out the entire stage.
		// CanvasTarget unpremultiplies before tone mapping and premultiplies afterwards.
		// Environment visibility is applied before the hero; the composed capture stays opaque.
		this.stageDisplayMaterial.fragmentNode = vec4(this.stageDisplayTextureNode.rgb, 1);
		if (this.fuseOutline) {
			this.emptyOutlineMask.needsUpdate = true;
			const source = this.stageDisplayTextureNode;
			const haloColor = inverseAcesToneMapping(this.outlineColor.rgb);
			const haloOpacity = this.createOutlineOpacity(this.displayOutlineMask);
			// Merge into the existing linear display pass before the canvas output transform.
			this.stageDisplayMaterial.fragmentNode = Fn(() => {
				const rgb = source.rgb.toVar();
				If(this.displayOutlineOpacity.greaterThan(0), () => {
					rgb.assign(mix(rgb, haloColor, haloOpacity.mul(this.displayOutlineOpacity)));
				});
				return vec4(rgb, 1);
			})();
		}
		this.stageDisplayMaterial.depthTest = false;
		this.stageDisplayMaterial.depthWrite = false;
		this.stageDisplayMaterial.blending = THREE.NoBlending;
		this.stageDisplayMaterial.toneMapped = false;
		this.stageDisplayMaterial.needsUpdate = true;
		this._stageDisplayQuad = new THREE.QuadMesh(this.stageDisplayMaterial);
	}
	private createRenderTargetSet(
		scale: number,
		blurKeys: ReadonlySet<number>
	): StageRenderTargetSet {
		this._renderTargetSetCreations += 1;
		const sceneCapture = new THREE.RenderTarget(1, 1, {
			// Name the existing MSAA attachment so picking masks can sample it.
			depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
			depthBuffer: true,
			stencilBuffer: false,
			samples: 4,
			type: THREE.HalfFloatType
		});
		sceneCapture.texture.minFilter = THREE.LinearFilter;
		sceneCapture.texture.magFilter = THREE.LinearFilter;
		sceneCapture.texture.generateMipmaps = false;
		sceneCapture.texture.colorSpace = THREE.NoColorSpace;

		const panelBlurCaptures = new Map<number, PanelBlurCapture>();
		blurKeys.forEach((blur) => {
			panelBlurCaptures.set(blur, this.createPanelBlurCapture(sceneCapture.texture, blur, scale));
		});

		return { scale, sceneCapture, panelBlurCaptures };
	}
	private disposeRenderTargetSet(targets?: StageRenderTargetSet) {
		if (!targets) return;
		targets.sceneCapture.dispose();
		targets.panelBlurCaptures.forEach(({ target, material, effect }) => {
			target.dispose();
			material.dispose();
			effect?.dispose();
		});
		targets.panelBlurCaptures.clear();
	}
	resizeRenderTargets() {
		this.warmConfiguration++;
		const width = window.innerWidth;
		const height = window.innerHeight;
		const pixelRatio = this.getFullPixelRatio();
		if (!this.ports.frame().outgoingBackground) {
			this.invalidateCatalogWarmOutput();
			this.resizeCanvasTarget(this.ports.backgroundCanvasTarget, width, height, pixelRatio);
			if (this.backgroundOutput?.getStats().mode === 'explicit' && !this.backgroundOutput.resize()) this.fallbackBackgroundOutput();
		}
		if (this.foregroundCanvasTarget) {
			this.resizeCanvasTarget(this.foregroundCanvasTarget, width, height, pixelRatio);
		}
		this.ports.renderer.setCanvasTarget(this.ports.backgroundCanvasTarget);
		this.resizeRenderTargetSet(this.fullQualityTargets, width, height, pixelRatio);
		this.resizeRenderTargetSet(this.scrollQualityTargets, width, height, pixelRatio);
	}
	private resizeRenderTargetSet(
		targets: StageRenderTargetSet | undefined,
		width: number,
		height: number,
		pixelRatio: number
	) {
		if (!targets) return;
		this._renderTargetSetResizes += 1;
		const captureWidth = Math.max(1, Math.round(width * pixelRatio * targets.scale));
		const captureHeight = Math.max(1, Math.round(height * pixelRatio * targets.scale));
		targets.sceneCapture.setSize(captureWidth, captureHeight);
		targets.panelBlurCaptures.forEach(({ target, effect, resolutionScale }) => {
			if (effect) {
				const effectScale = resolutionScale / (pixelRatio * targets.scale);
				effect.resolutionScale = effectScale;
				effect.setSize(captureWidth, captureHeight);
				// Consumers sample normalized screen UVs. Preserve the blur's actual
				// density instead of copying it back to a full-DPR viewport texture.
				target.setSize(
					Math.max(1, Math.round(captureWidth * effectScale)),
					Math.max(1, Math.round(captureHeight * effectScale))
				);
			} else {
				// A zero-blur backdrop still contains sharp scene detail.
				target.setSize(captureWidth, captureHeight);
			}
		});
	}
	getFullPixelRatio() {
		return getStageRenderPixelRatio(
			window.innerWidth,
			window.innerHeight,
			window.devicePixelRatio,
			this.renderSettings
		);
	}
	setRenderSettings(settings?: StageRenderSettings) {
		this.warmConfiguration++;
		this.renderSettings = resolveStageRenderSettings(settings);
	}
	getRenderSettings() {
		return { ...this.renderSettings };
	}
	setScrollRenderQuality(active: boolean) {
		this.ports.container.toggleAttribute('data-stage-scroll-rendering', active);
		this.setMotionRenderQuality(active);
	}
	/** Reuse the already prepared smaller scene capture during camera gestures. */
	setMotionRenderQuality(active: boolean) {
		const nextTargets = active ? this.scrollQualityTargets : this.fullQualityTargets;
		if (!nextTargets || this._activeRenderTargets === nextTargets) return;
		this.activateRenderTargetSet(nextTargets);
	}
	private activateRenderTargetSet(nextTargets: StageRenderTargetSet) {
		this._activeRenderTargets = nextTargets;
		if (this.stageDisplayTextureNode) {
			this.stageDisplayTextureNode.value = nextTargets.sceneCapture.texture;
		}
		this.ports.panelRuntimes().forEach((runtime) => {
			runtime.glass?.setBackdropTexture(this.getPanelBlurTexture(runtime.options, nextTargets));
		});
		this.ports.minimaps().forEach((minimap) => {
			minimap.stageCaptureTexture.value = nextTargets.sceneCapture.texture;
			const panel = this.ports.panelRuntimes()[minimap.panelIndex];
			if (panel) {
				minimap.stageBlurTexture.value =
					panel.surface === 'solid'
						? nextTargets.sceneCapture.texture
						: this.getPanelBlurTexture(panel.options, nextTargets);
			}
			minimap.overlayCaptureDirty = true;
		});
	}
	warmRenderTargetSets() {
		this.syncBackgroundOutputSize();
		const previousTargets = this._activeRenderTargets;
		const availableTargets = [this.fullQualityTargets, this.scrollQualityTargets].filter(
			(targets): targets is StageRenderTargetSet => Boolean(targets)
		);
		if (!previousTargets || !this._stageDisplayQuad || availableTargets.length !== 2) return;
		// Finish with the active/full-quality set so the warm-up itself cannot
		// leave a lower-resolution frame on the visible canvas.
		const targetSets = [
			...availableTargets.filter((targets) => targets !== previousTargets),
			previousTargets
		];

		try {
			withRendererState(this.ports.renderer, () => {
				targetSets.forEach((targets) => {
					this.activateRenderTargetSet(targets);
					this.ports.renderer.setCanvasTarget(this.ports.backgroundCanvasTarget);
					this.ports.renderer.setRenderTarget(targets.sceneCapture);
					this.ports.renderStage();
					this.prepareSequenceTransition(targets.sceneCapture);
					this.renderPanelBlurCaptures(targets, true);
					this.renderBackgroundOutput(!this.backgroundOutputHeld);
					this._renderTargetSetWarmups += 1;
				});
			});
		} finally {
			this.activateRenderTargetSet(previousTargets);
		}
	}
	/** Capture immediately after reveal's real warm draws, before its GPU fence.
	 * The facade publishes this only after that fence and its page-owner check.
	 */
	captureDeferredScrollWarmup(ownerIsCurrent: () => boolean): DeferredScrollWarmup | undefined {
		const renderer = this.ports.renderer, full = this.fullQualityTargets, scroll = this.scrollQualityTargets;
		// The explicit output has a different warmed display owner. Retain the full
		// preparation path until its no-write Scroll shortcut is separately proven.
		if (this.backgroundOutputRequested) return;
		if (this.disposed || !full || !scroll || this._activeRenderTargets !== full || !this._stageDisplayQuad || !this.stageDisplayMaterial ||
			!(renderer.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend ||
			renderer.xr.enabled || renderer.getOutputRenderTarget() || renderer.getMRT() || renderer.getRenderObjectFunction() ||
			this.ports.panelScene.background || this.ports.panelScene.overrideMaterial ||
			!ownerIsCurrent()) return;
		const epoch = this.warmConfiguration, canvas = this.ports.backgroundCanvasTarget,
			quad = this._stageDisplayQuad, display = this.stageDisplayMaterial, displayVersion = display.version;
		const width = window.innerWidth, height = window.innerHeight, dpr = window.devicePixelRatio;
		const canvasSize = canvas.getDrawingBufferSize(new THREE.Vector2()), canvasViewport = canvas.getViewport(new THREE.Vector4()),
			canvasRatio = canvas.getPixelRatio(), currentSize = new THREE.Vector2(), currentViewport = new THREE.Vector4();
		const tone = renderer.toneMapping, exposure = renderer.toneMappingExposure, space = renderer.outputColorSpace;
		const panels = [...this.ports.panelRuntimes()], views = [...this.ports.minimaps().values()];
		const panelOwners = panels.map(panel => ({ panel, glass: panel.glass, group: panel.group, projection: panel.projectionRoot, options: panel.options, surface: panel.surface }));
		const materials: { mesh: THREE.Mesh; material: THREE.Material; version: number }[] = [];
		const groups: { node: THREE.Object3D; children: THREE.Object3D[] }[] = [];
		const allowed = new Set<THREE.Object3D>([this.ports.panelScene]);
		for (const panel of panels) {
			for (let node: THREE.Object3D | null = panel.group; node && node !== this.ports.panelScene; node = node.parent) allowed.add(node);
			if (!panel.glass) continue;
			if (!(panel.glass instanceof LiquidGlassPanel) || !panel.glass.hasOwnedRenderGraph()) return;
			let supported = true;
			panel.group.traverse(node => {
				allowed.add(node);
				groups.push({ node, children: [...node.children] });
				if (!isMesh(node)) return;
				const material = node.material;
				if (Array.isArray(material) || !(material instanceof THREE.MeshBasicMaterial || material instanceof THREE.MeshBasicNodeMaterial) ||
					node.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender || node.onAfterRender !== THREE.Object3D.prototype.onAfterRender) {
					supported = false; return;
				}
				materials.push({ mesh: node, material, version: material.version });
			});
			if (!supported) return;
		}
		let controlledScene = true;
		this.ports.panelScene.traverse(node => {
			if ((!allowed.has(node) && !(node instanceof THREE.Light && !node.castShadow)) ||
				node.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender || node.onAfterRender !== THREE.Object3D.prototype.onAfterRender)
				controlledScene = false;
			groups.push({ node, children: [...node.children] });
		});
		if (!controlledScene) return;
		const targets = [full, scroll].flatMap(set => [set.sceneCapture, ...[...set.panelBlurCaptures.values()].map(capture => capture.target)])
			.map(target => ({ target, width: target.width, height: target.height }));
		return { owner: this, used: false, current: () => !this.disposed && ownerIsCurrent() && this.warmConfiguration === epoch &&
			this.fullQualityTargets === full && this.scrollQualityTargets === scroll && this._activeRenderTargets === full &&
			this._stageDisplayQuad === quad && quad.material === display && display.version === displayVersion && this.ports.backgroundCanvasTarget === canvas &&
			window.innerWidth === width && window.innerHeight === height && window.devicePixelRatio === dpr &&
			canvas.getPixelRatio() === canvasRatio && canvas.getDrawingBufferSize(currentSize).equals(canvasSize) && canvas.getViewport(currentViewport).equals(canvasViewport) &&
			!renderer.xr.enabled && !renderer.getOutputRenderTarget() && !renderer.getMRT() && !renderer.getRenderObjectFunction() &&
			!this.ports.panelScene.background && !this.ports.panelScene.overrideMaterial &&
			renderer.toneMapping === tone && renderer.toneMappingExposure === exposure && renderer.outputColorSpace === space &&
			!this.ports.frame().outgoingBackground &&
			panels.length === this.ports.panelRuntimes().length && panels.every((panel, i) => panel === this.ports.panelRuntimes()[i]) &&
			panelOwners.every(({ panel, glass, group, projection, options, surface }) => panel.glass === glass && panel.group === group &&
				panel.projectionRoot === projection && panel.options === options && panel.surface === surface && (!glass || glass.hasOwnedRenderGraph())) &&
			views.length === this.ports.minimaps().size && views.every(view => this.ports.minimaps().get(view.panelIndex) === view) &&
			materials.every(({ mesh, material, version }) => mesh.material === material && material.version === version) &&
			groups.every(({ node, children }) => node.onBeforeRender === THREE.Object3D.prototype.onBeforeRender &&
				node.onAfterRender === THREE.Object3D.prototype.onAfterRender && node.children.length === children.length && children.every((child, i) => node.children[i] === child)) &&
			targets.every(({ target, width, height }) => target.width === width && target.height === height) };
	}
	/** Warm only inactive Scroll resources without writing Canvas color/depth.
	 * A stale token performs no mutation; the caller retains the complete warm path.
	 */
	warmInactiveScrollTargetSet(token: DeferredScrollWarmup): boolean {
		if (token.owner !== this || token.used || !token.current()) return false;
		token.used = true;
		const previous = this._activeRenderTargets!, renderer = this.ports.renderer;
		const autoClear = renderer.autoClear;
		try {
			withRendererState(renderer, () => {
				renderer.autoClear = false;
				this.activateRenderTargetSet(this.scrollQualityTargets!);
				renderer.setCanvasTarget(this.ports.backgroundCanvasTarget);
				renderer.setScissorTest(false);
				renderer.setRenderTarget(this.scrollQualityTargets!.sceneCapture);
				this.ports.renderStage();
				this.prepareSequenceTransition(this.scrollQualityTargets!.sceneCapture);
				this.renderPanelBlurCaptures(this.scrollQualityTargets!, true);
				// Full reveal already drew the same display/panel materials and Canvas
				// contexts. Scroll only replaces their sampled textures with matching
				// types/filters. Keep preparation entirely offscreen; it must not
				// acquire or publish another Canvas output texture.
				this._renderTargetSetWarmups++;
				this.inactiveScrollWarmups++;
			});
			return true;
		} finally {
			renderer.autoClear = autoClear;
			this.activateRenderTargetSet(previous);
		}
	}
	/** Warm the bound DETAIL's actual reveal passes while its DOM remains hidden.
	 * Unlike optional scroll/zoom preparation this uses only the active target set.
	 * Offscreen captures receive real pixels; Canvas pipelines keep their exact
	 * output context but a zero-area scissor prevents any visible warm-up draw.
	 */
	warmRevealFrame() {
		const targets = this._activeRenderTargets;
		if (this.disposed || !targets || !this._stageDisplayQuad || !this.foregroundCanvasTarget)
			return false;
		return withRendererState(this.ports.renderer, () => {
			const renderer = this.ports.renderer;
			renderer.setCanvasTarget(this.ports.backgroundCanvasTarget);
			renderer.setRenderTarget(targets.sceneCapture);
			renderer.setScissorTest(false);
			this.ports.renderStage();
			this.prepareSequenceTransition(targets.sceneCapture);
			this.renderPanelBlurCaptures(targets, true);
			const maskCanvas = (canvas: THREE.CanvasTarget) => {
				renderer.setCanvasTarget(canvas);
				renderer.setRenderTarget(null);
				renderer.setScissor(new THREE.Vector4(0, 0, 0, 0));
				renderer.setScissorTest(true);
			};
			// Explicit output composition stays offscreen, without publishing over
			// the source Canvas. The legacy path retains its masked, clear-free draw.
			this.renderBackgroundOutput(false);
			maskCanvas(this.foregroundCanvasTarget!);
			this.renderMinimapScene();
			return true;
		});
	}
	/** Borrow the already selected scene output after all warm live passes. */
	withSceneCapture<T>(draw: () => T): T | undefined {
		const targets = this._activeRenderTargets;
		if (this.disposed || !targets) return;
		return withRendererState(this.ports.renderer, () => {
			this.ports.renderer.setCanvasTarget(this.ports.backgroundCanvasTarget);
			this.ports.renderer.setRenderTarget(targets.sceneCapture);
			this.ports.renderer.setScissorTest(false);
			return draw();
		});
	}
	isSceneCaptureCurrent(target: THREE.RenderTarget, width: number, height: number) {
		return !this.disposed && this._activeRenderTargets?.sceneCapture === target && target.width === width && target.height === height;
	}
	private resizeCanvasTarget(
		target: THREE.CanvasTarget,
		width: number,
		height: number,
		pixelRatio: number
	) {
		if (target === this.ports.backgroundCanvasTarget) this.backgroundCleared = undefined;
		this.ports.renderer.setCanvasTarget(target);
		this.ports.renderer.setPixelRatio(pixelRatio);
		// The CSS display rectangle must match the camera/buffer even while mobile
		// browser chrome animates. 100vh can represent a different viewport height.
		this.ports.renderer.setSize(width, height, true);
	}
	private createPanelBlurCapture(
		sceneTexture: THREE.Texture,
		blur: number,
		renderScale: number
	): PanelBlurCapture {
		const target = new THREE.RenderTarget(1, 1, {
			depthBuffer: false,
			stencilBuffer: false
		});
		target.texture.minFilter = THREE.LinearFilter;
		target.texture.magFilter = THREE.LinearFilter;
		target.texture.generateMipmaps = false;
		target.texture.colorSpace = THREE.NoColorSpace;

		const sourceTexture = texture(sceneTexture);
		// Scale resolution and sample offsets together to retain the CSS blur radius.
		// The final texture uses the same density and normalized screen-space mapping.
		const query = new URLSearchParams(typeof window === 'undefined' ? '' : window.location?.search);
		const fullResolutionProbe =
			query.get('stage-test') === '1' && query.get('stage-backdrop') === 'full';
		const blurResolution = blur >= 4 && !fullResolutionProbe ? 0.5 : 1;
		const effect =
			blur > 0
				? gaussianBlur(sourceTexture, blurResolution, Math.max(1, Math.round(blur)), {
						resolutionScale: blurResolution / (this.getFullPixelRatio() * renderScale)
					})
				: undefined;
		const material = new THREE.NodeMaterial();
		material.colorNode = effect ?? sourceTexture;
		material.needsUpdate = true;

		return {
			resolutionScale: blurResolution,
			effect,
			material,
			quad: new THREE.QuadMesh(material),
			target
		};
	}
	private getPanelBlurKey(options: LiquidGlassPanelOptions) {
		const value = Number.isFinite(options.backdropBlur) ? (options.backdropBlur ?? 0) : 0;
		return Math.round(THREE.MathUtils.clamp(value, 0, 100) * 100) / 100;
	}
	/** Allocate changed blur settings without replacing the scene capture or model resources. */
	syncPanelBlurCaptures() {
		this.warmConfiguration++;
		const keys = new Set(this.ports.fallbackPanelOptions().map((options) => this.getPanelBlurKey(options)));
		if (!this._activeRenderTargets && keys.size) this.createSceneCapture();
		for (const targets of [this.fullQualityTargets, this.scrollQualityTargets]) {
			if (!targets) continue;
			for (const key of keys) if (!targets.panelBlurCaptures.has(key))
				targets.panelBlurCaptures.set(key, this.createPanelBlurCapture(targets.sceneCapture.texture, key, targets.scale));
			for (const [key, capture] of targets.panelBlurCaptures) if (!keys.has(key)) {
				capture.target.dispose(); capture.material.dispose(); capture.effect?.dispose();
				targets.panelBlurCaptures.delete(key);
			}
			this.resizeRenderTargetSet(targets, window.innerWidth, window.innerHeight, this.getFullPixelRatio());
		}
	}
	getPanelBlurTexture(options: LiquidGlassPanelOptions, targets = this._activeRenderTargets) {
		const blur = this.getPanelBlurKey(options);
		const capture = targets?.panelBlurCaptures.get(blur);
		if (!capture) {
			throw new Error(`No backdrop capture exists for panel blur ${blur}`);
		}
		return capture.target.texture;
	}
	private zoomPreparation?: Promise<void>;
	/** Prepare hidden close-up effects during page binding, never during camera motion.
	 * Captures stay invalid: the first visible frame must still sample the live element.
	 * Only compile the foreground scene, so preparation cannot paint an overlay on screen.
	 */
	prepareZoomEffects(): Promise<void> {
		// Three r187 keeps one active precompilation state per renderer. Share an
		// in-flight preparation and finish each material before starting the next.
		return this.zoomPreparation ??= this.prepareZoomViews().finally(() => {
			this.zoomPreparation = undefined;
		});
	}
	private async prepareZoomViews() {
		if (!this.foregroundCanvasTarget || this.disposed) return;
		const views = [...this.ports.minimaps().values()].filter(
			(view) => !this.preparedZoomViews.has(view)
		);
		if (!views.length) return;
		for (const view of views) {
			withRendererState(this.ports.renderer, () => {
				this.ports.renderMinimapBlur(view);
				if (this.ports.panelRuntimes()[view.panelIndex]?.surface === 'glass')
					this.ports.renderMinimapPanelCapture(view);
			});
			for (const material of [view.ringRestMaterial, view.ringForegroundMaterial]) {
				let pending: Promise<unknown> | undefined;
				withRendererState(this.ports.renderer, () => {
					this.ports.renderer.setCanvasTarget(this.foregroundCanvasTarget!);
					this.ports.renderer.setRenderTarget(null);
					const ringMaterial = view.overlayRing.material;
					const compositeCulled = view.overlayComposite.frustumCulled;
					const ringCulled = view.overlayRing.frustumCulled;
					try {
						// A newly bound minimap camera may not yet have its screen projection.
						// Compile the hidden effects even if that initial frustum excludes them.
						view.overlayComposite.frustumCulled = false;
						view.overlayRing.frustumCulled = false;
						withVisibility(
							[
								...[...this.ports.minimaps().values()].map((entry) => entry.layer),
								view.overlayComposite,
								view.overlayRing
							],
							() => {
								for (const entry of this.ports.minimaps().values())
									entry.layer.visible = entry === view;
								view.overlayComposite.visible = true;
								view.overlayRing.visible = true;
								view.overlayRing.material = material;
								pending = this.ports.renderer.compileAsync(this.ports.minimapScene(), view.screenCamera);
							}
						);
					} finally {
						view.overlayRing.material = ringMaterial;
						view.overlayComposite.frustumCulled = compositeCulled;
						view.overlayRing.frustumCulled = ringCulled;
					}
				});
				await pending;
				if (this.disposed) return;
			}
		}
		const device = (this.ports.renderer.backend as unknown as { device?: GPUDevice }).device;
		await device?.queue.onSubmittedWorkDone();
		if (!this.disposed) for (const view of views) this.preparedZoomViews.add(view);
	}
	private approach?: { animation: Animation; started: number; canvas: HTMLCanvasElement; target: THREE.CanvasTarget;
		framing: NonNullable<ReturnType<typeof approachFraming>> };

	/** Keep translation and framing moving on the compositor during synchronous
	 * route layout. Isolate the retained model so the rail never travels with it.
	 * Camera rotation and shading continue in the live WebGPU scene. */
	beginApproach(source: SpatialElementProjection, destination: SpatialElementProjection) {
		const framing = approachFraming(source.clip, destination.clip);
		if (!framing || !this.foregroundCanvas?.animate || this.approach) return;
		const canvas = document.createElement('canvas');
		canvas.setAttribute('aria-hidden', 'true');
		canvas.dataset.spatialMotion = '';
		Object.assign(canvas.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '21' });
		const target = new THREE.CanvasTarget(canvas);
		try {
			withRendererState(this.ports.renderer, () =>
				this.resizeCanvasTarget(target, innerWidth, innerHeight, this.getFullPixelRatio()));
			this.ports.container.appendChild(canvas);
			const { dx, dy, scale } = framing;
			const animation = canvas.animate([
				{ transform: 'translate3d(0,0,0) scale(1)' },
				{ transform: `translate3d(${dx * 50}%,${-dy * 50}%,0) scale(${scale})` }
			], { duration: 260, easing: 'cubic-bezier(.28,.35,.48,1)', fill: 'both' });
			// A pending WAAPI animation can already be moving on the compositor
			// while its main-thread startTime is still null. Give both one epoch.
			const started = performance.now();
			animation.startTime = started;
			this.approach = { animation, started, canvas, target, framing };
		} catch {
			target.dispose();
			canvas.remove();
		}
	}

	endApproach() {
		const layer = this.approach;
		if (!layer) return;
		this.approach = undefined;
		// A long route task can leave document.timeline one frame behind the compositor.
		layer.animation.currentTime = Math.max(0, performance.now() - layer.started);
		const progress = layer.animation.effect?.getComputedTiming().progress ?? 0;
		layer.animation.cancel();
		layer.canvas.remove();
		layer.target.dispose();
		const { dx, dy, scale } = layer.framing;
		return { dx: dx * progress, dy: dy * progress, scale: 1 + (scale - 1) * progress };
	}

	captureFlightRail() {
		withRendererState(this.ports.renderer, () => this.drawForegroundMinimaps());
	}

	private flightOverlay?: { opacity: string; transition: string };
	renderFlightWithOverlay(opacity: number) {
		const canvas = this.foregroundCanvas;
		if (!canvas || !this.ports.renderFlight) return false;
		const rendered = withRendererState(this.ports.renderer, () => this.ports.renderFlight?.());
		if (!rendered) return false;
		this.flightOverlay ??= { opacity: canvas.style.opacity, transition: canvas.style.transition };
		canvas.style.transition = 'none';
		canvas.style.opacity = String(opacity);
		return true;
	}

	releaseFlightOverlay() {
		if (this.flightOverlay && this.foregroundCanvas)
			Object.assign(this.foregroundCanvas.style, this.flightOverlay);
		this.flightOverlay = undefined;
	}

	renderMotionLayer() {
		withRendererState(this.ports.renderer, () => this.renderForegroundLayer());
	}

	private drawForegroundMinimaps() {
		if (!this.foregroundCanvasTarget) return;
		this.ports.renderer.setCanvasTarget(this.foregroundCanvasTarget);
		this.ports.renderer.setRenderTarget(null);
		this.ports.renderer.setClearColor(0x000000, 0);
		this.ports.renderer.clear();
		this.renderMinimapScene();
	}

	renderForegroundLayer() {
		if (!this.foregroundCanvasTarget) return;
		this.drawForegroundMinimaps();
		const exiting = this.ports.exitingMinimaps();
		for (const entry of exiting)
			if (entry.minimap.displayOpacity > 0) entry.capture.render(this.ports.renderer);
		this.ports.catalogLayer()?.draw(this.ports.renderer, 'front', undefined,
			!this.ports.minimaps().size && !exiting.length);
		for (const entry of this.ports.contentSecondaries()) entry.capture.render(this.ports.renderer);
		if (this.approach) {
			this.ports.renderer.setCanvasTarget(this.approach.target);
			this.ports.renderer.setRenderTarget(null);
			this.ports.renderer.setClearColor(0x000000, 0);
			this.ports.renderer.clear();
		}
		if (!this.ports.renderFlight?.()) this.ports.spatialCapture()?.render(this.ports.renderer);
	}
	renderBackgroundPanels() {
		return withVisibility(
			this.ports.panelRuntimes().map((panel) => panel.group),
			() => {
				const minimaps = Array.from(this.ports.minimaps().values());
				const minimapPanelIndices = new Set(minimaps.map((minimap) => minimap.panelIndex));
				const panelVisibility = this.ports.panelRuntimes().map((panel) => panel.group.visible);
				const visibleMinimaps = minimaps.filter(
					(minimap) =>
						minimap.viewportVisible &&
						panelVisibility[minimap.panelIndex] &&
						Boolean(this.ports.panelRuntimes()[minimap.panelIndex]?.glass)
				);
				const hasVisibleRegularPanel = this.ports
					.panelRuntimes()
					.some(
						(panel, index) =>
							Boolean(panel.glass) && panelVisibility[index] && !minimapPanelIndices.has(index)
					);

				// Regular panels share the stage camera. Minimap panels use an off-axis
				// screen camera, so leave them out of this pass and draw them separately.
				this.ports.panelRuntimes().forEach((panel, index) => {
					if (panel.glass) {
						panel.group.visible = panelVisibility[index] && !minimapPanelIndices.has(index);
					}
				});

				if (hasVisibleRegularPanel) {
					this.ports.renderer.clearDepth();
					this.ports.renderer.render(this.ports.panelScene, this.ports.panelCamera);
					this._panelSceneRenderPasses += 1;
				}

				// Keep the glass body in the same compositing layer as the other panels,
				// but retain the exact camera and transform used by its foreground model.
				visibleMinimaps.forEach((active) => {
					this.ports.panelRuntimes().forEach((panel, index) => {
						if (panel.glass) {
							panel.group.visible = panelVisibility[index] && index === active.panelIndex;
						}
					});

					this.ports.renderer.clearDepth();
					this.ports.renderer.render(this.ports.panelScene, active.screenCamera);
					this._panelSceneRenderPasses += 1;
				});

				this.ports.panelRuntimes().forEach((panel, index) => {
					panel.group.visible = panelVisibility[index];
				});
			}
		);
	}
	private renderMinimapScene() {
		return withVisibility(
			[
				...this.ports.panelRuntimes().map((panel) => panel.group),
				...[...this.ports.minimaps().values()].flatMap((view) => [view.layer, view.spatialElementRoot])
			],
			() => {
				if (!this.ports.minimaps().size) return;

				const minimaps = Array.from(this.ports.minimaps().values());
				const visibleMinimaps = minimaps.filter(
					(minimap) =>
						minimap.viewportVisible &&
						this.ports.getPanelTransitionOpacity(this.ports.panelRuntimes()[minimap.panelIndex]) >
							0.001
				);
				if (!visibleMinimaps.length) return;
				const panelVisibility = this.ports.panelRuntimes().map((panel) => panel.group.visible);

				visibleMinimaps.forEach((active) => {
					minimaps.forEach((minimap) => {
						minimap.layer.visible = minimap === active;
					});
					this.ports.panelRuntimes().forEach((panel, index) => {
						if (panel.glass) panel.group.visible = index === active.panelIndex;
					});

					if (
						(active.overlayComposite.visible || active.sequenceTransition?.mesh.visible) &&
						(!active.overlayCaptureValid ||
							(this.measurementMode !== 'reuse-capture' && active.overlayCaptureDirty))
					) {
						this.ports.renderMinimapBlur(active);
						active.overlayCaptureDirty = false;
						active.overlayCaptureValid = true;
						this._minimapOverlayCapturePasses += 1;
					}
					if (
						active.overlayComposite.visible &&
						this.ports.panelRuntimes()[active.panelIndex]?.surface === 'glass' &&
						(!active.panelCaptureValid ||
							(this.measurementMode !== 'reuse-capture' && active.panelCaptureDirty))
					) {
						this.ports.renderMinimapPanelCapture(active);
						active.panelCaptureDirty = false;
						active.panelCaptureValid = true;
					}
					this.ports.renderer.clearDepth();
					const spatialElementVisible = active.spatialElementRoot.visible;
					const sequenceImage = active.sequenceTransition?.mesh;
					const sequenceImageVisible = sequenceImage?.visible;
					if (
						this.ports.frame().catalogDockTarget &&
						this.ports.frame().catalogHandoff &&
						!this.ports.frame().catalogMotionComplete
					) {
						active.spatialElementRoot.visible = false;
						if (sequenceImage) sequenceImage.visible = false;
					}
					try {
						this.ports.renderer.render(this.ports.minimapScene(), active.screenCamera);
					} finally {
						active.spatialElementRoot.visible = spatialElementVisible;
						if (sequenceImage) sequenceImage.visible = sequenceImageVisible!;
					}
					this._minimapSceneRenderPasses += 1;
				});

				this.ports.panelRuntimes().forEach((panel, index) => {
					panel.group.visible = panelVisibility[index];
				});
				minimaps.forEach((minimap) => {
					minimap.layer.visible =
						minimap.viewportVisible &&
						this.ports.getPanelTransitionOpacity(this.ports.panelRuntimes()[minimap.panelIndex]) >
							0.001;
				});
			}
		);
	}
	getOutlineWorldMatrix() { return this.outlineMaskModel?.matrixWorld.toArray() ?? null; }
	renderModelOutline(target: THREE.RenderTarget | null, opacity = 1) {
		this.displayOutlineOpacity.value = 0;
		opacity *= this.ports.frame().outlineOpacity ?? 1;
		if (opacity <= 0.001) return;
		// The transferred model owns its moving outline, including its interpolated camera.
		if (this.ports.spatialCapture?.()) return;
		if (this.renderMeasurement === 'no-halo' || !this.ports.frame().modelHover) return;
		const opacityBefore = this.outlineOpacityScale.value;
		try {
			return withRendererState(this.ports.renderer, () => {
				if (
					!this.ports.frame().stageViewportVisible ||
					!this.ports.frame().modelHover ||
					!this.outlineMaskTarget ||
					!this.outlineQuad
				)
					return;

				const previousClearAlpha = this.ports.renderer.getClearAlpha();
				const previousClearColor = this.ports.renderer.getClearColor(new THREE.Color());
				const previousOpacity = this.outlineOpacityScale.value;

				if (this.renderMeasurement !== 'halo-frozen-mask' || !this.outlineMaskValid) {
					// Device motion changes the live model after the silhouette is created.
					// Copy its world transform, including any parent pose, on every capture.
					if (this.outlineSourceModel && this.outlineMaskModel) {
						this.outlineSourceModel.updateWorldMatrix(true, false);
						this.outlineMaskModel.matrix.copy(this.outlineSourceModel.matrixWorld);
						this.outlineMaskModel.matrixWorldNeedsUpdate = true;
					}
					this.ports.renderer.setRenderTarget(this.outlineMaskTarget);
					this.ports.renderer.setClearColor(0x000000, 0);
					this.ports.renderer.clear();
					this.ports.renderer.render(this.outlineMaskScene, this.ports.camera);
					this.outlineMaskValid = true;
				}
				this.ports.renderer.setClearColor(previousClearColor, previousClearAlpha);
				this.ports.renderer.setRenderTarget(target);

				this.outlineOpacityScale.value = opacity;
				// Glass can refract the sharp scene capture, so keep the halo in that
				// capture while a glass surface is visible. Forced fusion is a test probe.
				const fuseThisFrame =
					this.fuseOutline &&
					(this.renderMeasurement === 'halo-fused' ||
						!this.ports
							.panelRuntimes()
							.some((panel) => panel.surface === 'glass' && panel.group.visible));
				if (fuseThisFrame) this.displayOutlineOpacity.value = opacity;
				else if (this.renderMeasurement !== 'halo-mask-only')
					this.outlineQuad.render(this.ports.renderer);
				this.outlineOpacityScale.value = previousOpacity;
			});
		} finally {
			this.outlineOpacityScale.value = opacityBefore;
		}
	}
	renderPanelBlurCaptures(renderTargets: StageRenderTargetSet, forceAll = false) {
		const visibleBlurKeys = forceAll
			? undefined
			: new Set(
					this.ports.panelRuntimes().flatMap((panel, index) => {
						if (!panel.group.visible) return [];
						const needsGlassCapture = panel.surface === 'glass' && Boolean(panel.glass);
						const needsFrostedMinimapCapture =
							panel.surface === 'frosted' &&
							Boolean(this.ports.minimaps().get(index)?.overlayComposite.visible);
						return needsGlassCapture || needsFrostedMinimapCapture
							? [this.getPanelBlurKey(panel.options)]
							: [];
					})
				);
		renderTargets.panelBlurCaptures.forEach(({ target, quad }, blurKey) => {
			if (visibleBlurKeys && !visibleBlurKeys.has(blurKey)) return;
			const size = `${target.width}:${target.height}`;
			if (
				this.renderMeasurement === 'frozen-backdrop' &&
				this.measuredBackdropSeeds.get(target) === size
			)
				return;
			// The opaque full-screen quad replaces the entire depthless backdrop.
			this.ports.renderer.setRenderTarget(target);
			quad.render(this.ports.renderer);
			if (this.renderMeasurement === 'frozen-backdrop')
				this.measuredBackdropSeeds.set(target, size);
			this._panelBlurRenderPasses += 1;
		});
	}
	renderStageDisplay() {
		if (!this._stageDisplayQuad) return;
		// Direct display passes also write the canvas outside renderBackgroundOutput.
		this.backgroundCleared = undefined;
		const { renderer, backgroundCanvasTarget } = this.ports;
		renderer.setRenderTarget(null);
		renderer.setCanvasTarget(backgroundCanvasTarget);
		renderer.setClearColor(0xffffff, 1);
		if (!this.canClearWithStageDisplay()) {
			renderer.clear();
			this._stageDisplayQuad.render(renderer);
			return;
		}
		// Only this opaque, depth-independent fullscreen copy has no nested scene
		// rendering. Include its clear in the same render pass, avoiding the manual
		// Canvas clear's separate pass and intermediate output-color-transform draw.
		const { autoClear, autoClearColor, autoClearDepth, autoClearStencil } = renderer;
		try {
			renderer.autoClear = renderer.autoClearColor = renderer.autoClearDepth = renderer.autoClearStencil = true;
			this._stageDisplayQuad.render(renderer);
		} finally {
			renderer.autoClear = autoClear;
			renderer.autoClearColor = autoClearColor;
			renderer.autoClearDepth = autoClearDepth;
			renderer.autoClearStencil = autoClearStencil;
		}
	}
	private canClearWithStageDisplay() {
		const { renderer, backgroundCanvasTarget } = this.ports;
		// Deliberately retain explicit clearing for unproved output configurations.
		if (
			!(renderer.backend as { isWebGPUBackend?: boolean } | undefined)?.isWebGPUBackend ||
			renderer.xr.isPresenting || renderer.stencil || renderer.reversedDepthBuffer ||
			renderer.getClearDepth() !== 1 || renderer.getClearStencil() !== 0 ||
			renderer.getOutputRenderTarget() !== null || renderer.getMRT() !== null ||
			backgroundCanvasTarget.getScissorTest()
		) return false;
		const viewport = backgroundCanvasTarget.getViewport(this.displayViewport);
		const size = backgroundCanvasTarget.getSize(this.displaySize);
		return size.x > 0 && size.y > 0 && viewport.x === 0 && viewport.y === 0 &&
			viewport.z === size.x && viewport.w === size.y;
	}
	private readonly sequenceTransition = new SequenceTransitionPass('vertical');
	private prepareSequenceTransition(target: THREE.RenderTarget) {
		if (this.ports.hasModelSequence?.()) this.sequenceTransition.prepare(this.ports.renderer, target);
	}
	get sequenceTransitionStats() { return this.sequenceTransition.stats; }
	releaseSequenceTransition() { this.sequenceTransition.releaseTargets(); }
	renderStageContents() {
		const transition = this.ports.sequenceTransition?.();
		const destination = this.ports.renderer.getRenderTarget();
		if (transition && destination && this.ports.frame().detailMediaActive !== false && !this.ports.frame().catalogHandoff) {
			this.sequenceTransition.render(this.ports.renderer, destination, transition.progress,
				complete => this.ports.withSequenceEndpoint!(complete, () => this.renderStageEndpoint()), transition.fromBottom);
		} else this.renderStageEndpoint();
	}
	private renderStageEndpoint() {
		this.ports.renderer.clear();
		if (this.ports.frame().detailMediaActive === false) {
			this.backgroundCoverOpacity.value = 1;
			this.backgroundCover.render(this.ports.renderer);
			return;
		}
		const frame = this.ports.frame();
		const visible =
			(!frame.catalogHandoff || frame.catalogMotionComplete) &&
			(!frame.catalog || frame.pageModelReady);
		if (
			this.ports.renderEnvironment?.(visible, (opacity) => {
				this.backgroundCoverOpacity.value = opacity;
				if (opacity > 0) this.backgroundCover.render(this.ports.renderer);
			})
		) {
			if (visible) {
				this.ports.renderInspection?.();
				this._stageModelRenderPasses++;
			}
			return;
		}
		this.ports.renderer.render(this.ports.backgroundScene, this.ports.camera);
		this.ports.renderer.render(this.ports.tintScene, this.ports.tintCamera);
		this.backgroundCoverOpacity.value = 1 - this.ports.frame().backgroundReveal;
		if (this.backgroundCoverOpacity.value > 0) this.backgroundCover.render(this.ports.renderer);
		if (visible) {
			this.ports.renderer.clearDepth();
			this.ports.renderer.render(this.ports.scene, this.ports.camera);
			this.ports.renderInspection?.();
			this._stageModelRenderPasses += 1;
		}
	}
	releaseOutline() {
		this.displayOutlineOpacity.value = 0;
		this.displayOutlineMask.value = this.emptyOutlineMask;
		this.outlineMaskModel?.removeFromParent();
		this.outlineMaskMaterial?.dispose();
		this.outlineCompositeMaterial?.dispose();
		this.outlineMaskTarget?.dispose();
		this.outlineMaskModel = undefined;
		this.outlineSourceModel = undefined;
		this.outlineNodes = [];
		this.outlineMaskMaterial = undefined;
		this.outlineCompositeMaterial = undefined;
		this.outlineMaskTarget = undefined;
		this.outlineQuad = undefined;
	}
	resizeOutline(width: number, height: number) {
		this.outlineWidth = width;
		this.outlineHeight = height;
		const scale = this.renderMeasurement === 'halo-half-mask' ? 0.5 : typeof window === 'undefined' ? 1 : this.getFullPixelRatio();
		this.outlineMaskTarget?.setSize(
			Math.max(1, Math.round(width * scale)),
			Math.max(1, Math.round(height * scale))
		);
		this.outlineMaskValid = false;
		this.outlineTexel.value.set(
			this.ports.interactionTheme().outlineThickness / Math.max(width, 1),
			this.ports.interactionTheme().outlineThickness / Math.max(height, 1)
		);
		this.outlineGlowTexel.value.set(
			(this.ports.interactionTheme().outlineThickness *
				this.ports.interactionTheme().outlineGlowThickness) /
				Math.max(width, 1),
			(this.ports.interactionTheme().outlineThickness *
				this.ports.interactionTheme().outlineGlowThickness) /
				Math.max(height, 1)
		);
	}
	/** Invalidate captures whose geometry changed without moving the scene root. */
	invalidateModelContent() {
		this.warmConfiguration++;
		this.heldSceneCaptures = new WeakMap();
		this.outlineMaskValid = false;
		this.invalidateCatalogWarmOutput();
	}
	dispose() {
		if (this.disposed) return;
		this.disposed = true;
		this.sequenceTransition.dispose();
		this.invalidateCatalogWarmOutput();
		this.backgroundOutput?.dispose();
		this.releaseOutline();
		this.emptyOutlineMask.dispose();
		this.disposeSceneCapture();
		this.backgroundCoverMaterial.dispose();
		this.ports.renderer.setCanvasTarget(this.ports.backgroundCanvasTarget);
		this.endApproach();
		this.foregroundCanvasTarget?.dispose();
		this.foregroundCanvasTarget = undefined;
		this.carouselRearTarget?.dispose();
		this.carouselRearTarget = undefined;
		this.carouselRearCanvas?.remove();
		this.foregroundCanvas?.remove();
	}

	get activeRenderTargets() {
		return this._activeRenderTargets;
	}
	get stageDisplayQuad() {
		return this._stageDisplayQuad;
	}
	get minimapOverlayCapturePasses() {
		return this._minimapOverlayCapturePasses;
	}
	get renderTargetSetCreations() {
		return this._renderTargetSetCreations;
	}
	get renderTargetSetResizes() {
		return this._renderTargetSetResizes;
	}
	get renderTargetSetWarmups() {
		return this._renderTargetSetWarmups;
	}
	get deferredScrollWarmups() { return this.inactiveScrollWarmups; }
	get stageModelRenderPasses() {
		return this._stageModelRenderPasses;
	}
	get panelBlurRenderPasses() {
		return this._panelBlurRenderPasses;
	}
	get panelSceneRenderPasses() {
		return this._panelSceneRenderPasses;
	}
	get minimapSceneRenderPasses() {
		return this._minimapSceneRenderPasses;
	}

	/** The facade advances owners first; this command submits the ordered GPU passes. */
	renderFrame(contentOnly: boolean, outline: boolean) {
		this.displayOutlineOpacity.value = 0;
		// After a held resize, update before the outer state snapshot so restoring
		// that scope cannot put the obsolete viewport back on the resized Canvas.
		this.syncBackgroundOutputSize();
		return withRendererState(this.ports.renderer, () => {
			this.ports.renderer.setCanvasTarget(this.ports.backgroundCanvasTarget);
			if (contentOnly) {
				this.ports.renderer.setRenderTarget(null);
				if (!this.ports.frame().outgoingBackground) {
					this.clearBackgroundOutput();
				}
			} else {
				if (!this._activeRenderTargets) return;
				this.ports.renderer.setRenderTarget(this._activeRenderTargets.sceneCapture);
				const frame = this.ports.frame();
				const canHold = !frame.stageViewportVisible && frame.detailMediaActive !== false &&
					frame.pageModelReady && !frame.catalogHandoff && !this.ports.spatialCapture?.();
				const target = this._activeRenderTargets.sceneCapture;
				// The camera clamps at the viewport edge while content passes over the model.
				// Keep those pixels (also used by frosted panels), rather than clearing the model.
				// Re-capture on resize, quality, camera, pose, asset or appearance changes.
				if (!canHold && this.holdingSceneCapture) this.heldSceneCaptures = new WeakMap();
				this.holdingSceneCapture = canHold;
				const capture = canHold ? this.heldSceneCaptures.get(target) : undefined;
				const current = capture?.matches(this.ports.scene, this.ports.camera,
					this.warmConfiguration, target.width, target.height, frame.backgroundReveal);
				if (!canHold || !current) {
					// Snapshot before rendering: rendering may update scene matrices, which
					// must still invalidate the next held frame as before.
					const next = canHold ? capture ?? new HeldSceneCapture() : undefined;
					if (capture) this.heldSceneCaptures.delete(target);
					next?.capture(this.ports.scene, this.ports.camera,
						this.warmConfiguration, target.width, target.height, frame.backgroundReveal);
					this.ports.renderStage();
					if (next) this.heldSceneCaptures.set(target, next);
				}
				this.renderPanelBlurCaptures(this._activeRenderTargets);
				if (outline && this.ports.frame().detailMediaActive !== false) this.renderModelOutline(this._activeRenderTargets.sceneCapture, 1);
				this.renderBackgroundOutput();
			}
			this.renderCarouselRear();
			this.renderForegroundLayer();
		});
	}
}
