import * as THREE from 'three/webgpu';
import { mix, screenUV, smoothstep, texture, uniform, vec2, vec3, vec4 } from 'three/tsl';

// Tileable gradient noise. Build the lattice once, then vary frequency and
// drift on the GPU. No large, per-frame masks, readbacks or shader loops.
let field: Uint8Array | undefined;
function noiseTexture() {
	const size = 256,
		cells = 16;
	if (!field) {
		const bytes = new Uint8Array(size * size);
		let seed = 113;
		const gradients = Array.from({ length: cells * cells }, () => {
			seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
			const a = (seed / 0x100000000) * Math.PI * 2;
			return [Math.cos(a), Math.sin(a)];
		});
		const dot = (x: number, y: number, u: number, v: number) => {
			const [gx, gy] = gradients[(y % cells) * cells + (x % cells)];
			return gx * u + gy * v;
		};
		const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
		const lerp = THREE.MathUtils.lerp;
		for (let j = 0; j < size; j++)
			for (let i = 0; i < size; i++) {
				const x = (i * cells) / size,
					y = (j * cells) / size;
				const a = Math.floor(x),
					b = Math.floor(y);
				const u = x - a,
					v = y - b;
				const row = (k: number) =>
					lerp(dot(a, b + k, u, v - k), dot(a + 1, b + k, u - 1, v - k), fade(u));
				bytes[j * size + i] = Math.round(
					THREE.MathUtils.clamp(0.5 + 0.73 * lerp(row(0), row(1), fade(v)), 0, 1) * 255
				);
			}
		field = bytes;
	}
	const map = new THREE.DataTexture(field, size, size, THREE.RedFormat);
	map.wrapS = map.wrapT = THREE.RepeatWrapping;
	map.magFilter = map.minFilter = THREE.LinearFilter;
	map.needsUpdate = true;
	return map;
}

// Same texel centres, bilinear filtering and repeat wrapping as the RedFormat sampler.
// Only the small bounding region containing actual DOM surfaces needs a CPU contour.
function sample(x: number, y: number) {
	const u = x * 256 - 0.5,
		v = y * 256 - 0.5;
	const i = Math.floor(u),
		j = Math.floor(v),
		a = u - i,
		b = v - j;
	const l = i & 255,
		r = (i + 1) & 255,
		t = (j & 255) << 8,
		d = ((j + 1) & 255) << 8;
	const map = field!;
	return (
		((1 - b) * ((1 - a) * map[t + l] + a * map[t + r]) +
			b * ((1 - a) * map[d + l] + a * map[d + r])) /
			255 -
		0.5
	);
}

export class HeroDissolve {
	readonly from = new THREE.RenderTarget(1, 1, { type: THREE.HalfFloatType });
	readonly to = new THREE.RenderTarget(1, 1, { type: THREE.HalfFloatType });
	private noise = noiseTexture();
	private centre = uniform(new THREE.Vector2());
	private shape = uniform(new THREE.Vector2());
	private sweep = uniform(0);
	private progress = uniform(0);
	private inward = uniform(0);
	private edgeGain = uniform(1);
	private sourceCrop = uniform(new THREE.Vector2(1, 1));
	private targetCrop = uniform(new THREE.Vector2(1, 1));
	private sourceGain = uniform(1);
	private targetGain = uniform(1);

	// Render targets are in linear light. Both rooms and the live objects
	// go through the renderer's display transform exactly once.
	background() {
		const uv = screenUV;
		const offset = uv.sub(this.centre);
		const p = offset.mul(this.shape);
		const n = texture(this.noise);
		// Reverse the same noise field and crop, with no second shader or render pass.
		const direction = this.inward.mul(-2).add(1);
		const drift = this.progress.mul(direction).add(this.inward).mul(0.078);
		const coarse = n.sample(p.mul(0.27).add(vec2(0.31, drift))).r.sub(0.5);
		const curl = n.sample(p.mul(0.62).sub(vec2(drift, 0.23)).add(coarse.mul(0.043))).r.sub(0.5);
		const lace = n.sample(p.mul(1.75).add(vec2(drift, 0.54)).add(curl.mul(0.045))).r.sub(0.5);
		const noise = coarse.mul(0.42).add(curl.mul(0.23)).add(lace.mul(0.095));
		const distance = p.length();
		const boundary = distance.add(noise.mul(smoothstep(0, 0.21, distance))).sub(this.sweep);
		const amount = smoothstep(-0.051, 0.051, boundary.mul(direction).negate());
		// Subtle push into the outgoing image and a settle into the new one.
		// Both crops stay inside the original textures even for a corner click.
		const a = uv
			.sub(mix(offset, uv.sub(0.5), this.inward).mul(this.progress.mul(0.06)))
			.sub(0.5)
			.mul(this.sourceCrop)
			.add(0.5);
		const b = uv
			.sub(mix(uv.sub(0.5), offset, this.inward).mul(this.progress.oneMinus().mul(0.06)))
			.sub(0.5)
			.mul(this.targetCrop)
			.add(0.5);
		const oldRoom = texture(this.from.texture, a).rgb.mul(this.sourceGain);
		const newRoom = texture(this.to.texture, b).rgb.mul(this.targetGain);
		const halo = smoothstep(0, 0.054, boundary.abs()).oneMinus().pow(2);
		const thread = smoothstep(0, 0.004, boundary.abs()).oneMinus();
		const tint = mix(
			vec3(0.14, 0.75, 0.61),
			vec3(1, 0.74, 0.27),
			smoothstep(-0.24, 0.25, curl.add(lace))
		);
		const glow = halo.mul(0.09).add(thread.mul(0.28)).mul(lace.add(0.59)).mul(this.edgeGain);
		return vec4(mix(oldRoom, newRoom, amount).add(tint.mul(glow)), 1);
	}

	update(
		origin: THREE.Vector2,
		width: number,
		height: number,
		motion: number,
		reveal: number,
		fromExposure: number,
		toExposure: number,
		exposure: number,
		inward: boolean,
		dark: boolean
	) {
		this.centre.value.copy(origin);
		// Different hero heights share one output. Preserve both rooms' aspect
		// ratios while revealing a progressively larger area of the destination.
		const crop = (v: THREE.Vector2, room: THREE.RenderTarget) => {
			const ratio = (width * room.height) / (height * room.width);
			v.set(Math.min(1, ratio), Math.min(1, 1 / ratio));
		};
		crop(this.sourceCrop.value, this.from);
		crop(this.targetCrop.value, this.to);
		const scale = this.shape.value.set(width, height).divideScalar(Math.hypot(width, height));
		const far = Math.hypot(
			scale.x * Math.max(origin.x, 1 - origin.x),
			scale.y * Math.max(origin.y, 1 - origin.y)
		);
		this.sweep.value = THREE.MathUtils.lerp(-0.055, far + 0.22, inward ? 1 - reveal : reveal);
		this.inward.value = inward ? 1 : 0;
		this.edgeGain.value = dark ? 0.35 : 1;
		this.progress.value = motion;
		this.sourceGain.value = fromExposure / exposure;
		this.targetGain.value = toExposure / exposure;
	}
	// Positive values are on the destination side of the shader's luminous seam.
	// Keep this paired with background(), including the reversed drift.
	coverage(u: number, v: number) {
		const x = (u - this.centre.value.x) * this.shape.value.x;
		const y = (v - this.centre.value.y) * this.shape.value.y;
		const distance = Math.sqrt(x * x + y * y);
		const direction = this.inward.value ? -1 : 1;
		const edge = this.sweep.value - distance;
		if (Math.abs(edge) > 0.43) return edge * direction;
		const drift = (this.progress.value * direction + this.inward.value) * 0.078;
		const coarse = sample(x * 0.27 + 0.31, y * 0.27 + drift);
		const curl = sample(x * 0.62 - drift + coarse * 0.043, y * 0.62 - 0.23 + coarse * 0.043);
		const lace = sample(x * 1.75 + drift + curl * 0.045, y * 1.75 + 0.54 + curl * 0.045);
		const noise = coarse * 0.42 + curl * 0.23 + lace * 0.095;
		return (edge - noise * THREE.MathUtils.smoothstep(distance, 0, 0.21)) * direction;
	}
	dispose() {
		this.from.dispose();
		this.to.dispose();
		this.noise.dispose();
	}
}
