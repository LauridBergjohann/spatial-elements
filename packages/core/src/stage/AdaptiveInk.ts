import * as THREE from 'three/webgpu';
import {
	Fn,
	If,
	acesFilmicToneMapping,
	dot,
	float,
	mix,
	sRGBTransferOETF,
	sRGBTransferEOTF,
	uniform,
	uniformArray,
	texture,
	uv,
	vec2,
	vec3
} from 'three/tsl';
import { inverseAcesToneMapping, STAGE_TONE_MAPPING_EXPOSURE } from './LiquidGlassPanel.js';
import { highlightPalette, paletteSize } from './highlightContrast.js';

/** Resolve only the area about to receive ink. The saved colour is never
 * sampled from the attachment being written or from a previous frame. */
export class AdaptiveInk {
	private readonly saved = new THREE.FramebufferTexture(1, 1);
	private readonly backdrop = texture(this.saved);
	private readonly scale = uniform(new THREE.Vector2());
	private readonly offset = uniform(new THREE.Vector2());
	private readonly exposure = uniform(1);
	private readonly paper = uniform(new THREE.Color());
	private readonly alphaBackground = uniform(0);
	private readonly accent = uniform(new THREE.Color());
	private readonly light = uniform(0);
	private readonly colors = Array.from({ length: paletteSize }, () => new THREE.Vector3());
	private readonly ramp = uniformArray<'vec3'>(this.colors, 'vec3');
	private readonly rect = new THREE.Vector4();
	private readonly size = new THREE.Vector2();
	private source = new THREE.Color(-1, -1, -1);
	constructor() {
		this.saved.type = THREE.HalfFloatType;
		this.saved.magFilter = this.saved.minFilter = THREE.LinearFilter;
	}
	/** A 15% display overlay remains subtle on both charcoal and white metal. */
	tint(weight: THREE.Node<'float'>) {
		const pixel = this.backdrop.sample(uv().mul(this.scale)).level(float(0));
		const display = acesFilmicToneMapping(pixel.rgb, this.exposure) as THREE.Node<'vec3'>;
		const tinted = mix(
			sRGBTransferOETF(display) as THREE.Node<'vec3'>,
			sRGBTransferOETF(this.accent.rgb) as THREE.Node<'vec3'>,
			weight
		);
		return inverseAcesToneMapping(sRGBTransferEOTF(tinted) as THREE.Node<'vec3'>).mul(
			float(STAGE_TONE_MAPPING_EXPOSURE).div(this.exposure)
		);
	}
	capture(
		renderer: THREE.WebGPURenderer,
		accent: THREE.ColorRepresentation,
		area?: THREE.Vector4,
		background?: THREE.ColorRepresentation
	) {
		this.accent.value.set(accent);
		if (!this.source.equals(this.accent.value)) {
			this.source.copy(this.accent.value);
			const { light, palette } = highlightPalette(this.source);
			this.light.value = light;
			palette.forEach((c, i) => this.colors[i].set(c.r, c.g, c.b));
		}
		this.exposure.value = Math.max(0.001, renderer.toneMappingExposure);
		this.alphaBackground.value = background === undefined ? 0 : 1;
		this.paper.value.set(background ?? '#ffffff');
		const target = renderer.getRenderTarget();
		const ratio = target ? 1 : renderer.getPixelRatio();
		const size = target
			? this.size.set(target.width, target.height)
			: renderer.getDrawingBufferSize(this.size);
		const x = area ? Math.max(0, Math.floor(area.x * ratio)) : 0;
		const y = area ? Math.max(0, Math.floor(area.y * ratio)) : 0;
		const w = Math.min(size.x - x, area ? Math.ceil(area.z * ratio) : size.x);
		const h = Math.min(size.y - y, area ? Math.ceil(area.w * ratio) : size.y);
		if (w < 1 || h < 1) return;
		const img = this.saved.image;
		if (img.width < w || img.height < h) {
			this.saved.dispose();
			img.width = Math.max(img.width, Math.ceil(w / 64) * 64);
			img.height = Math.max(img.height, Math.ceil(h / 64) * 64);
			this.saved.needsUpdate = true;
		}
		this.scale.value.set(w / img.width, h / img.height);
		this.offset.value.set((1.25 * ratio) / img.width, (1.25 * ratio) / img.height);
		renderer.copyFramebufferToTexture(this.saved, this.rect.set(x, y, w, h));
	}
	line(coverage: THREE.Node<'float'>, hidden?: THREE.Node<'float'>) {
		return Fn(() => {
			const color = this.accent.rgb.toVar();
			If(coverage.greaterThan(0.001), () => {
				const pos = uv().mul(this.scale);
				const sample = (x: number, y: number) => {
					const pixel = this.backdrop
						.sample(
							pos
								.add(this.offset.mul(vec2(x, y)))
								.clamp(this.offset.mul(0.35), this.scale.sub(this.offset.mul(0.35)))
						)
						.level(float(0));
					const alpha = mix(1, pixel.a, this.alphaBackground);
					const display = acesFilmicToneMapping(
						pixel.rgb.div(alpha.max(0.0001)),
						this.exposure
					) as THREE.Node<'vec3'>;
					return dot(mix(this.paper, display, alpha), vec3(0.2126, 0.7152, 0.0722));
				};
				// Bilinear taps on both sides. A bright neighbour must not dislodge
				// an already legible accent from the actual covered pixel.
				const core = sample(0, 0).toVar();
				const mean = sample(1, 0).add(sample(-1, 0)).add(sample(0, 1)).add(sample(0, -1)).mul(0.25);
				const y = mix(core, mean.clamp(core.sub(0.038), core.add(0.038)), 0.32);
				const lookup = (v: THREE.Node<'float'>) =>
					this.ramp.element(
						v
							.max(0)
							.sqrt()
							.mul(paletteSize)
							.min(paletteSize - 1)
							.toInt()
					) as THREE.Node<'vec3'>;
				const enough = (v: THREE.Node<'float'>) =>
					core.max(v).add(0.05).greaterThanEqual(core.min(v).add(0.05).mul(3));
				const smooth = lookup(y);
				const legible = enough(dot(smooth, vec3(0.2126, 0.7152, 0.0722)));
				color.assign(
					enough(this.light).select(this.accent.rgb, legible.select(smooth, lookup(core)))
				);
				if (hidden) {
					// Mix at constant display luminance. Compensate for the
					// backdrop contribution before compositing in scene space.
					const luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
					const muted = mix(color, vec3(luma), 0.5);
					const lift = luma.sub(core).mul(0.25);
					color.assign(mix(color, muted.add(lift).clamp(0, 1), hidden));
				}
			});
			return inverseAcesToneMapping(color).mul(
				float(STAGE_TONE_MAPPING_EXPOSURE).div(this.exposure)
			);
		})();
	}
	dispose() {
		this.saved.dispose();
	}
}
