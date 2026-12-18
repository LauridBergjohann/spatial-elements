import { StorageBufferAttribute, Vector2, type Node, type WebGPURenderer } from 'three/webgpu';
import { strength, correction } from './outlineE.js';
import {
	vec3,
	sRGBTransferOETF,
	atomicAnd,
	atomicOr,
	float,
	If,
	storage,
	uint,
	uniform,
	uv
} from 'three/tsl';

// Resolved before material creation. Experiments only affect the cropped
// catalog hover pass. Inspection/assembly and normal URLs always use D.
export function outlineMeasurement(search: string) {
	const params = new URLSearchParams(search);
	if (params.get('stage-test') !== '1') return;
	const choice = params.get('outline');
	return {
		variant: choice === 'b' || choice === 'e' ? choice : 'd',
		probe: params.get('outline-probe') === '1'
	} as const;
}

const capacity = 1024 * 1024;
type ProbeWindow = Window & {
	__readOutlineProbe?: () => Promise<{
		x: number;
		y: number;
		width: number;
		height: number;
		buffer: ArrayBuffer;
	}>;
};

/** Opt-in test instrument. One packed word per pixel of the cropped quad.
 * Write inside the actual fragment, before output conversion. The browser
 * harness alone requests an asynchronous read after the last settled frame. */
export class OutlineProbe {
	private readonly attribute = new StorageBufferAttribute(new Uint32Array(capacity + 20), 1);
	private readonly size = uniform(new Vector2());
	private readonly owner = window as ProbeWindow;
	private read?: ProbeWindow['__readOutlineProbe'];

	record(effective: Node<'float'>, centre: Node<'float'>, coverage: Node<'float'>, verify = false) {
		const data = storage(this.attribute, 'uint', capacity + 20).toAtomic();
		const pixel = uv().mul(this.size);
		const offset = uint(pixel.y).mul(uint(this.size.x)).add(uint(pixel.x));
		const byte = (value: Node<'float'>) => uint(value.clamp(0, 1).mul(255).round());
		const gray = (weight: Node<'float'>) => byte(weight.abs().div(0.35));
		// Red = measured correction, green = silhouette, blue = stroke coverage.
		// Last byte tests the 1% threshold before 8-bit quantisation.
		// Truncate only the coverage channel. Code 255 is reserved for the
		// fully opaque core, excluding 99.9% covered antialiased edge pixels.
		const word = gray(effective)
			.add(byte(centre).mul(uint(256)))
			.add(uint(coverage.clamp(0, 1).mul(255)).mul(uint(65536)))
			.add(effective.greaterThanEqual(0.01).select(uint(16777216), uint(0)));
		// Each fragment owns one pixel. Reset before writing so a previous
		// scan cannot contribute bits. TSL may materialise atomic operations
		// as expressions here, which WGSL's void atomicStore cannot support.
		const slot = data.element(offset.add(uint(20)));
		atomicAnd(slot, uint(0));
		atomicOr(slot, word);
		If(offset.equal(uint(0)), () => {
			[0, 0.075, 0.15, 0.35].forEach((value, i) => {
				atomicOr(data.element(i), gray(float(value)));
			});
		});
		if (verify)
			If(offset.lessThan(uint(16)), () => {
				// GPU checks on the actual curve and the candidate selector.
				const i = float(offset);
				const r = i.lessThanEqual(2).select(i.mul(0.25).add(1), i.mul(0.5).add(0.5));
				const bright = i.greaterThanEqual(12);
				const accent = bright.select(float(0.6), float(0.12));
				const linear = accent.add(i.mod(4).sub(1).mul(0.0001));
				const base = sRGBTransferOETF(vec3(linear)) as Node<'vec3'>;
				const result = correction(base, accent, float(1));
				const test = i.lessThan(8).select(strength(r), result.weight);
				const signed = gray(test).add(
					result.adjusted.r.greaterThan(base.r).select(uint(256), uint(0))
				);
				const index = data.element(offset.add(uint(4)));
				atomicAnd(index, uint(0));
				atomicOr(index, signed);
			});
	}

	bind(renderer: WebGPURenderer, x: number, y: number, width: number, height: number) {
		if (width * height > capacity || ![x, y, width, height].every(Number.isInteger))
			throw new Error('Outline measurement requires an integer viewport up to 1 MP.');
		this.size.value.set(width, height);
		this.owner.__readOutlineProbe = this.read = async () => ({
			x,
			y,
			width,
			height,
			buffer: await renderer.getArrayBufferAsync(this.attribute, null, 0, (width * height + 20) * 4)
		});
	}
	dispose() {
		if (this.owner.__readOutlineProbe === this.read) delete this.owner.__readOutlineProbe;
	}
}
