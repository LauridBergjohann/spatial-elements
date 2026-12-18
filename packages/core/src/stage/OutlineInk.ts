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
import { inverseAcesToneMapping, STAGE_TONE_MAPPING_EXPOSURE } from './LiquidGlassPanel.js';

/** The configured accent is a display colour. Undo the stage transform
 * once so an opaque stroke lands on that colour at any exposure. */
export class OutlineInk {
	protected readonly exposure = uniform(1);
	protected readonly accent = uniform(new THREE.Color());

	setColor(renderer: THREE.WebGPURenderer, accent: THREE.ColorRepresentation) {
		this.accent.value.set(accent);
		this.exposure.value = Math.max(0.001, renderer.toneMappingExposure);
	}

	edges(solid: THREE.Node<'float'>, hidden: THREE.Node<'float'>) {
		const accent = this.accent.rgb;
		const y = dot(accent, vec3(0.2126, 0.7152, 0.0722));
		const muted = mix(accent, vec3(y), 0.5);
		const line = solid.max(hidden.mul(0.8)).toVar();
		const ink = mix(muted, accent, solid.div(line.max(0.0001))).toVar();
		return { line, ink };
	}

	stroke(coverage: THREE.Node<'float'>, color: THREE.Node<'vec3'> = this.accent.rgb) {
		return vec4(
			inverseAcesToneMapping(color).mul(float(STAGE_TONE_MAPPING_EXPOSURE).div(this.exposure)),
			coverage
		);
	}
}

/** Only a selected part needs the existing scene colour for its sRGB fill.
 * Inspection hover, the hero and the catalog need no framebuffer copy. */
export class SelectionInk extends OutlineInk {
	private readonly saved = new THREE.FramebufferTexture(1, 1);
	private readonly backdrop = texture(this.saved);
	private readonly scale = uniform(new THREE.Vector2());

	constructor() {
		super();
		this.saved.type = THREE.HalfFloatType;
		this.saved.magFilter = this.saved.minFilter = THREE.LinearFilter;
	}

	/** The atlas supplies integer device pixels clipped to the stage target. */
	captureSelection(renderer: THREE.WebGPURenderer, area: THREE.Vector4) {
		const { z: width, w: height } = area;
		const img = this.saved.image;
		if (img.width < width || img.height < height) {
			this.saved.dispose();
			img.width = Math.max(img.width, Math.ceil(width / 64) * 64);
			img.height = Math.max(img.height, Math.ceil(height / 64) * 64);
			this.saved.needsUpdate = true;
		}
		this.scale.value.set(width / img.width, height / img.height);
		renderer.copyFramebufferToTexture(this.saved, area);
	}

	composite(solid: THREE.Node<'float'>, hidden: THREE.Node<'float'>, tint: THREE.Node<'float'>) {
		return Fn(() => {
			const accent = this.accent.rgb;
			const { line, ink } = this.edges(solid, hidden);
			const opacity = line.toVar();
			If(line.lessThan(1).and(tint.greaterThan(0)), () => {
				const pixel = this.backdrop.sample(uv().mul(this.scale)).level(float(0));
				const display = acesFilmicToneMapping(pixel.rgb, this.exposure) as THREE.Node<'vec3'>;
				const srgb = (v: THREE.Node<'vec3'>) => sRGBTransferOETF(v) as THREE.Node<'vec3'>;
				const fill = mix(srgb(display), srgb(accent), tint);
				ink.assign(mix(sRGBTransferEOTF(fill) as THREE.Node<'vec3'>, ink, line));
				opacity.assign(1);
			});
			return this.stroke(opacity, ink);
		})();
	}

	dispose() {
		this.saved.dispose();
	}
}
