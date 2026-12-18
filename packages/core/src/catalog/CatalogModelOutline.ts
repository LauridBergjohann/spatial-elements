import * as THREE from 'three/webgpu';
import { texture, uniform, uv } from 'three/tsl';
import { contrastZone, zoneE, hoverStroke } from '../stage/outlineStroke.js';
import { AdaptiveInk } from '../stage/AdaptiveInk.js';
import { OutlineProbe, outlineMeasurement } from '../stage/outlineMeasurement.js';
import { isOutlineMesh } from '../stage/interactionOutline.js';
import { isMesh } from '../stage/stageSceneUtils.js';
import type { StageInteractionTheme } from '../stage/stageTypes.js';
import type { BlurRect } from './CatalogDepthBlur.js';
import type { CatalogWarmOutputContext } from './CatalogWarmOutputContext.js';

const createBand = () => uniform(new THREE.Vector3());

/** Optional hero-space inputs. Other sections retain their original shader and viewport. */
interface HeroMask {
	width: number;
	height: number;
	occluders: readonly THREE.Object3D[];
	phase?: number;
}

function maskExtent(size: number, current: number) {
	// Grow immediately. Allow some motion back across a bucket edge before
	// reallocating the multisampled target and its depth buffer again.
	if (size <= current && size > current - 80) return current;
	return Math.min(1024, Math.ceil(size / 64) * 64);
}

/** A shared, cropped silhouette target. Idle hover fades reuse its last mask. */
export class CatalogModelOutline {
	constructor(private readonly paper: () => THREE.ColorRepresentation = () => '#ffffff') {}
	private readonly scene = new THREE.Scene();
	private readonly clear = new THREE.Color();
	private readonly previousView = new THREE.Vector4();
	private readonly previousClip = new THREE.Vector4();
	private readonly output = new THREE.Vector4();
	private readonly camera = new THREE.PerspectiveCamera();
	private readonly ink = new AdaptiveInk();
	private readonly measurement = typeof location === 'undefined' ? undefined : outlineMeasurement(location.search);
	private probe?: OutlineProbe;
	private readonly strength = uniform(0);
	private readonly texel = uniform(new THREE.Vector2());
	private readonly modelMatrix = new THREE.Matrix4();
	private readonly cameraMatrix = new THREE.Matrix4();
	private readonly projection = new THREE.Matrix4();
	private masks = new WeakMap<THREE.Object3D, THREE.Object3D>();
	private source?: THREE.Object3D;
	private capture?: THREE.RenderTarget;
	private maskMaterial?: THREE.MeshBasicMaterial;
	private material?: THREE.MeshBasicNodeMaterial;
	private quad?: THREE.QuadMesh;
	private offscreenQuad?: THREE.QuadMesh;
	private band?: ReturnType<typeof createBand>;
	private blockers = new WeakMap<THREE.Object3D, THREE.Object3D>();
	private depthMaterial?: THREE.MeshBasicMaterial;
	private captures = 0;
	private passes = 0;
	getRenderTargets() { return this.capture ? [this.capture] : []; }
	getStats() { return { captures: this.captures, passes: this.passes, targets: this.getRenderTargets().length, size: this.capture?.width ?? 0 }; }

	render(renderer: THREE.WebGPURenderer, camera: THREE.PerspectiveCamera,
		model: THREE.Object3D, bounds: BlurRect, clip: BlurRect,
		opacity: number, theme: StageInteractionTheme, warmOutput?: CatalogWarmOutputContext, hero?: HeroMask) {
		if (opacity <= 0.001) return;
		const viewWidth = hero?.width ?? innerWidth, viewHeight = hero?.height ?? innerHeight;
		const padding = 6;
		const left = Math.max(0, clip.left, Math.floor(bounds.left - padding));
		const top = Math.max(0, clip.top, Math.floor(bounds.top - padding));
		const right = Math.min(viewWidth, clip.left + clip.width, Math.ceil(bounds.left + bounds.width + padding));
		const bottom = Math.min(viewHeight, clip.top + clip.height, Math.ceil(bounds.top + bounds.height + padding));
		const width = right - left, height = bottom - top;
		if (width <= 0 || height <= 0) return;
		if (!this.capture) {
			this.capture = new THREE.RenderTarget(512, 512, { depthBuffer: true, samples: 4 });
			this.capture.texture.generateMipmaps = false;
			this.maskMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, toneMapped: false });
			this.material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
			// Green is the visible part after depth-tested blockers.
			const mask = texture(this.capture.texture);
			const centre = mask.sample(uv()).g.toVar();
			const sample = (dir: THREE.Node<'vec2'>) => mask.sample(uv().add(this.texel.mul(dir))).g;
			let weight: THREE.Node<'float'> = this.strength;
			if (hero) {
				const band = this.band = createBand();
				const distance = uv().x.mul(band.x).add(uv().y.mul(band.y)).add(band.z).abs();
				weight = weight.mul(distance.smoothstep(0.06, 0.265).oneMinus());
			}
			const variant = this.measurement?.variant;
			const probe = this.probe = this.measurement?.probe && hero ? new OutlineProbe() : undefined;
			const stroke = hoverStroke(centre, sample).mul(weight);
			const zone = variant === 'b' ? undefined : (variant === 'e' ? zoneE : contrastZone)(centre, sample).mul(weight);
			this.material.fragmentNode = this.ink.composite(stroke, zone, undefined, undefined,
				variant === 'e', probe ? effective => probe.record(effective, centre, stroke, variant === 'e') : undefined);
			this.quad = new THREE.QuadMesh(this.material);
			this.offscreenQuad = new THREE.QuadMesh(this.material);
		}
		if (this.band) {
			if (hero?.phase === undefined) this.band.value.set(0, 0, 0);
			else {
				const tilt = Math.tan(Math.PI / 18);
				const span = bounds.height + tilt * bounds.width;
				const center = hero.phase * (span + 0.53 * bounds.height) - 0.265 * bounds.height;
				this.band.value.set(width * tilt / bounds.height, height / bounds.height,
					(top - bounds.top + tilt * (left - bounds.left) - center) / bounds.height);
			}
		}
		let mask = this.masks.get(model);
		if (!mask) {
			mask = model.clone(true);
			mask.traverse(child => {
				if (!isMesh(child)) return;
				child.visible &&= isOutlineMesh(child, theme);
				child.material = this.maskMaterial!;
			});
			mask.matrixAutoUpdate = false;
			this.masks.set(model, mask);
		}
		model.updateWorldMatrix(true, false);
		mask.matrix.copy(model.matrixWorld);
		mask.matrixWorldNeedsUpdate = true;
		this.camera.copy(camera);
		// Crop the actual projection, including custom transition camera matrices.
		this.camera.projectionMatrix.copy(new THREE.Matrix4().set(
			viewWidth / width, 0, 0, (viewWidth - 2 * left - width) / width,
			0, viewHeight / height, 0, (2 * top + height - viewHeight) / height,
			0, 0, 1, 0,
			0, 0, 0, 1
		).multiply(camera.projectionMatrix));
		this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
		// Keep the silhouette close to CSS-pixel resolution, with a bounded budget.
		// Bucket dimensions so a moving/hovering model does not reallocate its GPU target every pixel.
		const maskWidth = maskExtent(width, this.capture.width);
		const maskHeight = maskExtent(height, this.capture.height);
		const resized = this.capture.width !== maskWidth || this.capture.height !== maskHeight;
		if (resized) this.capture.setSize(maskWidth, maskHeight);
		const changed = resized || this.source !== model || !this.modelMatrix.equals(model.matrixWorld) ||
			!this.cameraMatrix.equals(camera.matrixWorld) || !this.projection.equals(this.camera.projectionMatrix);
		if (this.source !== model) {
			this.scene.clear();
			this.scene.add(mask);
			this.source = model;
		}
		this.strength.value = opacity;
		this.texel.value.set(1 / width, 1 / height);
		const destination = renderer.getRenderTarget();
		const viewport = destination ? this.previousView.copy(destination.viewport) : renderer.getViewport(this.previousView);
		const clearColor = renderer.getClearColor(this.clear), clearAlpha = renderer.getClearAlpha();
		const scissor = renderer.getScissor(this.previousClip);
		const scissorTest = renderer.getScissorTest();
		try {
			renderer.setScissorTest(false);
			if (changed) {
				if (hero && (hero.occluders.length || this.depthMaterial)) {
					this.depthMaterial ??= new THREE.MeshBasicMaterial({ color: 0xff0000, side: THREE.DoubleSide, toneMapped: false,
						transparent: true, forceSinglePass:true, blending:THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst:THREE.SrcColorFactor });
					this.scene.clear();
					this.scene.add(mask);
					for (const other of hero.occluders) {
						if (other === model || !other.visible) continue;
						let blocker = this.blockers.get(other);
						if (!blocker) {
							blocker = other.clone(true);
							blocker.traverse(child => { if (isMesh(child)) child.material = this.depthMaterial!; });
							blocker.matrixAutoUpdate = false;
							this.blockers.set(other, blocker);
						}
						blocker.matrix.copy(other.matrixWorld);
						blocker.matrixWorldNeedsUpdate = true;
						this.scene.add(blocker);
					}
				}
				renderer.setRenderTarget(this.capture);
				renderer.setClearColor(0x000000, 0);
				renderer.clear();
				renderer.render(this.scene, this.camera);
				this.modelMatrix.copy(model.matrixWorld);
				this.cameraMatrix.copy(camera.matrixWorld);
				this.projection.copy(this.camera.projectionMatrix);
				this.captures++;
			}
			renderer.setRenderTarget(destination);
			// Only the offscreen mask ignores clipping. The final composite must
			// respect its caller, including a zero-area idle-preparation scissor.
			renderer.setScissor(scissor);
			renderer.setScissorTest(scissorTest);
			const scaleX = viewport.z / viewWidth, scaleY = viewport.w / viewHeight;
			const output = this.output.set(viewport.x + left * scaleX, viewport.y + top * scaleY, width * scaleX, height * scaleY);
			this.ink.capture(renderer, theme.outlineColor, output, hero ? undefined : this.paper(), this.measurement?.variant !== 'b');
			this.probe?.bind(renderer, left, top, width, height);
			if (destination) destination.viewport.copy(output);
			else renderer.setViewport(output);
			// Keep Canvas and offscreen color-space variants owned independently.
			(destination && !warmOutput?.usesCanvasOwner(destination) ? this.offscreenQuad : this.quad)!.render(renderer);
			this.passes++;
		} finally {
			renderer.setRenderTarget(destination);
			if (destination) destination.viewport.copy(viewport);
			else renderer.setViewport(viewport);
			renderer.setClearColor(clearColor, clearAlpha);
			renderer.setScissor(scissor);
			renderer.setScissorTest(scissorTest);
		}
	}
	release(model: THREE.Object3D) {
		this.masks.delete(model);
		if (this.source !== model) return;
		this.source = undefined;
		this.scene.clear();
	}
	dispose() {
		this.scene.clear();
		this.source = undefined;
		this.masks = new WeakMap();
		this.capture?.dispose();
		this.ink.dispose();
		this.probe?.dispose();
		this.maskMaterial?.dispose();
		this.depthMaterial?.dispose();
		this.blockers = new WeakMap();
		this.material?.dispose();
	}
}
