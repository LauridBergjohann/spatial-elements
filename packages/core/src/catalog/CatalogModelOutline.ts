import * as THREE from 'three/webgpu';
import { max, mix, texture, uniform, uv, vec4 } from 'three/tsl';
import { inverseAcesToneMapping, STAGE_TONE_MAPPING_EXPOSURE } from '../stage/LiquidGlassPanel.js';
import { createOutlineOpacity, createOutlineUniforms, isOutlineMesh } from '../stage/interactionOutline.js';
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
	/** Opt into exposure-matched UI colour with an optional contrasting edge. */
	keyline?: boolean;
}

function maskExtent(size: number, current: number) {
	// Grow immediately. Allow some motion back across a bucket edge before
	// reallocating the multisampled target and its depth buffer again.
	if (size <= current && size > current - 80) return current;
	return Math.min(1024, Math.ceil(size / 64) * 64);
}

/** A shared, cropped silhouette target. Idle hover fades reuse its last mask. */
export class CatalogModelOutline {
	private readonly scene = new THREE.Scene();
	private readonly camera = new THREE.PerspectiveCamera();
	private readonly controls = createOutlineUniforms();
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
	private edge?: ReturnType<typeof createOutlineUniforms>;
	private readonly exposureScale = uniform(1);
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
		const padding = Math.ceil(theme.outlineThickness * (theme.outlineGlow > 0 ? Math.max(1, theme.outlineGlowThickness) : 1) + 2);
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
			// colorNode's lighting path clamps negative channels before ACES. UI
			// colors need the full inverse transform, including those channels.
			const mask = texture(this.capture.texture);
			let coverage = createOutlineOpacity(mask, this.controls);
			let color = inverseAcesToneMapping(this.controls.color.rgb);
			if (hero?.keyline !== undefined) {
				// Extend the same silhouette into a one-pixel outer band. Both
				// rings are composited in the original cropped outline draw.
				const edge = this.edge = createOutlineUniforms();
				edge.color.value.set('#eeeeee');
				edge.strength.value = 1;
				const outer = createOutlineOpacity(mask, edge);
				const alpha = max(coverage, outer);
				color = mix(inverseAcesToneMapping(edge.color.rgb), color,
					coverage.div(max(alpha, 0.0001))).mul(this.exposureScale);
				coverage = alpha;
			}
			if (hero) {
				const band = this.band = createBand();
				const distance = uv().x.mul(band.x).add(uv().y.mul(band.y)).add(band.z).abs();
				// Full intensity across the small core, then a soft falloff to zero.
				this.material.fragmentNode = vec4(color, coverage.mul(distance.smoothstep(0.06, 0.265).oneMinus()));
			} else this.material.fragmentNode = vec4(color, coverage);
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
		this.controls.color.value.set(theme.outlineColor);
		this.controls.strength.value = theme.outlineOpacity;
		this.controls.glow.value = theme.outlineGlow;
		this.controls.opacityScale.value = opacity;
		this.controls.texel.value.set(theme.outlineThickness / width, theme.outlineThickness / height);
		if (this.edge) {
			const size = theme.outlineThickness + 1;
			this.edge.texel.value.set(size / width, size / height);
			this.edge.opacityScale.value = hero?.keyline && hero.phase === undefined ? opacity * 0.88 : 0;
			this.exposureScale.value = STAGE_TONE_MAPPING_EXPOSURE / Math.max(0.001, renderer.toneMappingExposure);
		}
		this.controls.glowTexel.value.copy(this.controls.texel.value).multiplyScalar(theme.outlineGlowThickness);
		const destination = renderer.getRenderTarget();
		const viewport = destination ? destination.viewport.clone() : renderer.getViewport(new THREE.Vector4());
		const clearColor = renderer.getClearColor(new THREE.Color()), clearAlpha = renderer.getClearAlpha();
		const scissor = renderer.getScissor(new THREE.Vector4());
		const scissorTest = renderer.getScissorTest();
		try {
			renderer.setScissorTest(false);
			if (changed) {
				if (hero && (hero.occluders.length || this.depthMaterial)) {
					// Keep the nearest surface in the depth buffer. Black objects occlude
					// the product without contributing any silhouette of their own.
					this.depthMaterial ??= new THREE.MeshBasicMaterial({ color: 0, side: THREE.DoubleSide, toneMapped: false });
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
			const output = new THREE.Vector4(viewport.x + left * scaleX, viewport.y + top * scaleY, width * scaleX, height * scaleY);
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
		this.maskMaterial?.dispose();
		this.depthMaterial?.dispose();
		this.blockers = new WeakMap();
		this.material?.dispose();
	}
}
