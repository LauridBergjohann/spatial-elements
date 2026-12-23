import { gaussianTargets } from '../stage/renderTargetInventory.js';
import { clearFullTarget } from '../stage/rendererState.js';
import * as THREE from 'three/webgpu';
import { texture } from 'three/tsl';
import { gaussianBlur } from 'three/addons/tsl/display/GaussianBlurNode.js';
import { withSharedPanelShadow } from '../stage/panelShadowStyle.js';
import { LiquidGlassPanel } from '../stage/LiquidGlassPanel.js';
import type { BlurRect, CatalogDepthBlur } from './CatalogDepthBlur.js';

/** Reuses the stage device/output and glass shader; never samples its own glass output. */
export class CarouselGlassCompositor {
	constructor(private readonly depthBlur: CatalogDepthBlur) {}
	/** Rear models composite directly into this target during ordinary focus. */
	get activeBackdrop() {
		return this.capture && [...this.panels.values()].some(entry => entry.active) ? this.capture : undefined;
	}
	getRenderTargets() {
		return [
			...(this.capture ? [this.capture] : []),
			...[...this.blurs.values()].flatMap((blur) => [blur.target, ...gaussianTargets(blur.effect)])
		];
	}
	private scene = new THREE.Scene();
	private capture?: THREE.RenderTarget;
	private compositeMaterial?: THREE.NodeMaterial;
	private composite?: THREE.QuadMesh;
	private blurs = new Map<
		number,
		{
			target: THREE.RenderTarget;
			material: THREE.NodeMaterial;
			quad: THREE.QuadMesh;
			effect: ReturnType<typeof gaussianBlur>;
		}
	>();
	private panels = new Map<
		HTMLElement,
		{ authored: string; appearance: string; dirty: boolean; glass: LiquidGlassPanel; clip?: BlurRect; blur: number; focusBlur: number; width: number; height: number; opacity: number; active: boolean; seen: boolean }
	>();
	private size = new THREE.Vector2();
	private passes = 0;
	private resizes = 0;
	private emptyCaptureValid = false;
	private emptyBlurKeys = new Set<number>();

	refreshAppearance() { for (const entry of this.panels.values()) entry.dirty = true; }

	getStats() {
		return {
			panels: this.panels.size,
			targets: (this.capture ? 1 : 0) + this.blurs.size,
			passes: this.passes,
			resizes: this.resizes
		};
	}

	beginFrame() {
		for (const entry of this.panels.values()) {
			entry.active = false;
			entry.seen = false;
			entry.glass.group.visible = false;
		}
	}

	/** Reuse the already painted surfaces while their source route remains mounted. */
	retainFrame(selected: HTMLElement, matrix: THREE.Matrix4, exitOpacity: number, selectedOpacity = 1) {
		for (const [card, entry] of this.panels) {
			const opacity = entry.opacity * (card === selected ? selectedOpacity : exitOpacity);
			entry.seen = true; entry.active = opacity > 0.001;
			entry.glass.setVisibilityAlpha(opacity);
			if (card === selected) {
				entry.focusBlur = 0;
				entry.clip = undefined;
				entry.glass.group.matrix.copy(matrix);
				entry.glass.group.matrixWorldNeedsUpdate = true;
			}
		}
	}
	hasPanel(card: HTMLElement) { return this.panels.has(card); }
	hasActivePanels() {
		for (const entry of this.panels.values()) if (entry.active) return true;
		return false;
	}

	panel(card: HTMLElement, matrix: THREE.Matrix4, width: number, height: number, opacity: number, focusBlur = 0, clip?: BlurRect) {
		if (card.dataset.carouselSurface !== 'glass') return;
		if (!this.capture) {
			this.capture = new THREE.RenderTarget(1, 1);
			this.compositeMaterial = new THREE.NodeMaterial();
			this.compositeMaterial.fragmentNode = texture(this.capture.texture);
			this.compositeMaterial.transparent = true;
			this.compositeMaterial.blending = THREE.CustomBlending;
			this.compositeMaterial.blendSrc = this.compositeMaterial.blendSrcAlpha = THREE.OneFactor;
			this.compositeMaterial.blendDst = this.compositeMaterial.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
			this.compositeMaterial.depthTest = false;
			this.compositeMaterial.depthWrite = false;
			this.compositeMaterial.toneMapped = false;
			this.composite = new THREE.QuadMesh(this.compositeMaterial);
		}
		let entry = this.panels.get(card);
		const authored = card.dataset.carouselTheme ?? '{}';
		let options;
		let appearance = entry?.appearance ?? '';
		if (!entry || entry.dirty || entry.authored !== authored) {
			options = withSharedPanelShadow(card, JSON.parse(authored));
			appearance = JSON.stringify(options);
			if (entry && appearance !== entry.appearance) {
				this.scene.remove(entry.glass.group); entry.glass.dispose(); this.panels.delete(card); entry = undefined;
			}
			if (entry) { entry.dirty = false; entry.authored = authored; }
		}
		if (!entry) {
			options ??= withSharedPanelShadow(card, JSON.parse(authored));
			const blur = Math.min(100, Math.max(0, options.backdropBlur ?? 5));
			if (!this.blurs.has(blur)) {
				const target = new THREE.RenderTarget(1, 1, { depthBuffer: false });
				const sample = texture(this.capture.texture);
				const effect = gaussianBlur(
					sample,
					1,
					Math.max(1, Math.round(blur)),
					{ resolutionScale: 1 }
				);
				const material = new THREE.NodeMaterial();
				// Resolve the original white backdrop after blurring, without another fullscreen capture.
				const filtered = blur ? effect : sample;
				material.colorNode = filtered.rgb.add(filtered.a.oneMinus());
				this.blurs.set(blur, { target, effect, material, quad: new THREE.QuadMesh(material) });
			}
			const glass = new LiquidGlassPanel(this.blurs.get(blur)!.target.texture, {
				...options,
				width,
				height
			});
			glass.group.matrixAutoUpdate = false;
			this.scene.add(glass.group);
			entry = { authored, appearance, dirty: false, glass, blur, focusBlur, width, height, opacity, active: false, seen: false };
			this.panels.set(card, entry);
		}
		entry.seen = true;
		entry.opacity = opacity;
		entry.focusBlur = focusBlur;
		entry.clip = clip;
		entry.width = width;
		entry.height = height;
		entry.active = opacity > 0.001;
		entry.glass.setVisualSize(width, height);
		entry.glass.setVisibilityAlpha(opacity);
		entry.glass.group.matrix.copy(matrix);
		entry.glass.group.matrixWorldNeedsUpdate = true;
	}

	endFrame(retained?: HTMLElement) {
		for (const [card, entry] of this.panels) {
			if (!entry.active) card.removeAttribute('data-carousel-glass-ready');
			if (!entry.seen || (card !== retained && (!card.isConnected || card.hidden))) {
				this.scene.remove(entry.glass.group);
				entry.glass.dispose();
				this.panels.delete(card);
			}
		}
	}

	render(renderer: THREE.WebGPURenderer, camera: THREE.PerspectiveCamera, drawRear: () => void, rearEmpty = false) {
		const active = [...this.panels.entries()].filter(([, entry]) => entry.active);
		if (!active.length || !this.capture) {
			if (!rearEmpty) drawRear();
			return;
		}
		// CSS-pixel resolution bounds blur cost; resizing only on viewport changes.
		const width = Math.max(1, window.innerWidth),
			height = Math.max(1, window.innerHeight);
		if (this.size.x !== width || this.size.y !== height) {
			this.size.set(width, height);
			this.capture.setSize(width, height);
			this.emptyCaptureValid = false;
			this.emptyBlurKeys.clear();
			this.resizes++;
		}
		const original = renderer.getRenderTarget();
		const clearColor = renderer.getClearColor(new THREE.Color());
		const clearAlpha = renderer.getClearAlpha();
		try {
			// A live capture overwrites the shared input, including the input of inactive
			// blur keys. Invalidate before drawing so failed writes cannot leave a cache hit.
			if (!rearEmpty) {
				this.emptyCaptureValid = false;
				this.emptyBlurKeys.clear();
			}
			if (!rearEmpty || !this.emptyCaptureValid) {
				renderer.setRenderTarget(this.capture);
				renderer.setClearColor(0x000000, 0);
				if (rearEmpty) clearFullTarget(renderer);
				else renderer.clear();
				if (rearEmpty) this.emptyCaptureValid = true;
				else drawRear();
			}
			for (const key of new Set(active.map(([, entry]) => entry.blur))) {
				const blur = this.blurs.get(key)!;
				if (blur.target.width !== width || blur.target.height !== height) {
					blur.target.setSize(width, height);
					this.emptyBlurKeys.delete(key);
					this.resizes++;
				}
				if (rearEmpty && this.emptyBlurKeys.has(key)) continue;
				renderer.setRenderTarget(blur.target);
				// For transparent black, filtered.rgb + (1 - filtered.a) is exactly
				// opaque white at every blur radius (including zero). An attachment
				// clear with scissor disabled fills the entire texture on either backend;
				// a clipped draw/clear must never count as a valid empty seed.
				renderer.setClearColor(rearEmpty ? 0xffffff : 0x000000, rearEmpty ? 1 : 0);
				if (rearEmpty) clearFullTarget(renderer);
				else renderer.clear();
				if (rearEmpty) this.emptyBlurKeys.add(key);
				else blur.quad.render(renderer);
			}
			renderer.setRenderTarget(original);
			// Rear geometry, including defocus, is submitted once and reused by the glass and output.
			if (!rearEmpty) this.composite!.render(renderer);
			renderer.clearDepth();
			if (active.some(([, entry]) => entry.focusBlur >= 0.05 || entry.clip)) {
				for (const [, entry] of active) entry.glass.group.visible = false;
				for (const [, entry] of active) {
					const group = entry.glass.group;
					group.visible = true;
					group.updateWorldMatrix(true, false);
					const corners = [-1, 1].flatMap((x) => [-1, 1].map((y) =>
						new THREE.Vector3(x * (entry.width / 2 + 48), y * (entry.height / 2 + 48), 0)
							.applyMatrix4(group.matrixWorld).project(camera)));
					const xs = corners.map((p) => (p.x + 1) * width / 2);
					const ys = corners.map((p) => (1 - p.y) * height / 2);
					this.depthBlur.render(renderer, camera,
						{ left: Math.min(...xs), top: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) },
						entry.focusBlur, (projection) => {
							const view = projection.view;
							if (view?.enabled) entry.glass.setBackdropUvTransform(
								view.offsetX / view.fullWidth, view.offsetY / view.fullHeight,
								view.width / view.fullWidth, view.height / view.fullHeight);
							try {
								if (entry.clip && !view?.enabled) {
									const previous = renderer.getScissor(new THREE.Vector4());
									const tested = renderer.getScissorTest();
									const { left, top, width: w, height: h } = entry.clip;
									const x = Math.max(0, left), y = Math.max(0, top);
									try {
										renderer.setScissor(x, y, Math.max(0, Math.min(width, left + w) - x), Math.max(0, Math.min(height, top + h) - y));
										renderer.setScissorTest(true);
										renderer.render(this.scene, projection);
									} finally { renderer.setScissor(previous); renderer.setScissorTest(tested); }
								} else renderer.render(this.scene, projection);
							}
							finally { entry.glass.setBackdropUvTransform(0, 0, 1, 1); }
						}, entry.clip);
					group.visible = false;
				}
				for (const [, entry] of active) entry.glass.group.visible = true;
			} else renderer.render(this.scene, camera);
			this.passes++;
			for (const [card] of active) card.setAttribute('data-carousel-glass-ready', '');
		} finally {
			renderer.setRenderTarget(original);
			renderer.setClearColor(clearColor, clearAlpha);
		}
	}

	dispose() {
		for (const [card, entry] of this.panels) {
			card.removeAttribute('data-carousel-glass-ready');
			entry.glass.dispose();
		}
		this.panels.clear();
		this.scene.clear();
		this.capture?.dispose();
		this.compositeMaterial?.dispose();
		for (const blur of this.blurs.values()) {
			blur.target.dispose();
			blur.material.dispose();
			blur.effect.dispose();
		}
		this.blurs.clear();
	}
}
