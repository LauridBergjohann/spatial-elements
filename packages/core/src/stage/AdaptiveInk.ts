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
	vec4,
	texture,
	uv,
	vec3
} from 'three/tsl';
import { correction } from './outlineE.js';
import { inverseAcesToneMapping, STAGE_TONE_MAPPING_EXPOSURE } from './LiquidGlassPanel.js';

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
	private readonly rect = new THREE.Vector4();
	private readonly size = new THREE.Vector2();
	constructor() {
		this.saved.type = THREE.HalfFloatType;
		this.saved.magFilter = this.saved.minFilter = THREE.LinearFilter;
	}
	capture(
		renderer: THREE.WebGPURenderer,
		accent: THREE.ColorRepresentation,
		area?: THREE.Vector4,
		background?: THREE.ColorRepresentation,
		copy = true
	) {
		this.accent.value.set(accent);
		this.exposure.value = Math.max(0.001, renderer.toneMappingExposure);
		if (!copy) return;
		this.alphaBackground.value = background === undefined ? 0 : 1;
		this.paper.value.set(background ?? '#ffffff');
		const target = renderer.getRenderTarget();
		const ratio = target ? 1 : renderer.getPixelRatio();
		const size = target
			? this.size.set(target.width, target.height)
			: renderer.getDrawingBufferSize(this.size);
		const x = area ? Math.max(0, Math.floor(area.x * ratio)) : 0;
		const y = area ? Math.max(0, Math.floor(area.y * ratio)) : 0;
		const w = Math.min(size.x - x, area ? Math.ceil((area.x + area.z) * ratio) - x : size.x);
		const h = Math.min(size.y - y, area ? Math.ceil((area.y + area.w) * ratio) - y : size.y);
		if (w < 1 || h < 1) return;
		const img = this.saved.image;
		if (img.width < w || img.height < h) {
			this.saved.dispose();
			img.width = Math.max(img.width, Math.ceil(w / 64) * 64);
			img.height = Math.max(img.height, Math.ceil(h / 64) * 64);
			this.saved.needsUpdate = true;
		}
		this.scale.value.set(
			(area ? area.z * ratio : w) / img.width,
			(area ? area.w * ratio : h) / img.height
		);
		this.offset.value.set(
			area ? (area.x * ratio - x) / img.width : 0,
			area ? (area.y * ratio - y) / img.height : 0
		);
		renderer.copyFramebufferToTexture(this.saved, this.rect.set(x, y, w, h));
	}
	/** All ink is authored in display sRGB. Undo the output transform only after
	 * composing the local background, selection wash and finally the fixed core. */
	composite(
		solid: THREE.Node<'float'>,
		zone: THREE.Node<'float'> | undefined,
		hidden: THREE.Node<'float'> = float(0),
		tint: THREE.Node<'float'> = float(0),
		experiment = false,
		record?: (weight: THREE.Node<'float'>) => void
	) {
		return Fn(() => {
			const luma = vec3(0.2126, 0.7152, 0.0722);
			const accent = this.accent.rgb;
			const y = dot(accent, luma);
			const muted = mix(accent, vec3(y), 0.5);
			const line = solid.max(hidden.mul(0.8)).toVar();
			const ink = mix(muted, accent, solid.div(line.max(0.0001))).toVar();
			const opacity = line.toVar();
			const applied = record && float(0).toVar();
			if (zone)
				If(line.lessThan(1).and(zone.greaterThan(0.001).or(tint.greaterThan(0))), () => {
					const pixel = this.backdrop.sample(uv().mul(this.scale).add(this.offset)).level(float(0));
					const alpha = mix(1, pixel.a, this.alphaBackground);
					const display = acesFilmicToneMapping(
						pixel.rgb.div(alpha.max(0.0001)),
						this.exposure
					) as THREE.Node<'vec3'>;
					const scene = mix(this.paper, display, alpha);
					const srgb = (v: THREE.Node<'vec3'>) => sRGBTransferOETF(v) as THREE.Node<'vec3'>;
					const linear = (v: THREE.Node<'vec3'>) => sRGBTransferEOTF(v) as THREE.Node<'vec3'>;
					const base = mix(srgb(scene), srgb(accent), tint).toVar();
					if (experiment) {
						const { weight, adjusted } = correction(base, y, zone);
						If(weight.greaterThan(0), () => {
							applied?.assign(weight.mul(line.oneMinus()));
							ink.assign(mix(linear(adjusted), ink, line));
							opacity.assign(1);
						});
						return;
					}
					const local = dot(linear(base), luma);
					const ratio = local.max(y).add(0.05).div(local.min(y).add(0.05));
					const support = ratio.smoothstep(1, 3).oneMinus().mul(zone).mul(0.145).toVar();
					// Move away from the ink. Ease through zero near equal luminance
					// so fine grain cannot alternate bright and dark rims.
					const delta = local.sub(y).div(y.add(0.05));
					const lift = delta.smoothstep(0, 0.28);
					const shade = delta.negate().smoothstep(0, 0.28);
					const weight = support.mul(lift.add(shade));
					If(weight.greaterThan(0.0001).or(tint.greaterThan(0)), () => {
						applied?.assign(weight.mul(line.oneMinus()));
						const adjusted = base.mul(weight.oneMinus()).add(support.mul(lift));
						ink.assign(mix(linear(adjusted), ink, line));
						opacity.assign(1);
					});
				});
			if (applied) record?.(applied);
			return vec4(
				inverseAcesToneMapping(ink).mul(float(STAGE_TONE_MAPPING_EXPOSURE).div(this.exposure)),
				opacity
			);
		})();
	}
	dispose() {
		this.saved.dispose();
	}
}
