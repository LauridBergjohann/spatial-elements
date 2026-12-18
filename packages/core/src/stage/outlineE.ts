import type { Node } from 'three/webgpu';
import { dot, sRGBTransferEOTF, vec3 } from 'three/tsl';

const luma = vec3(0.2126, 0.7152, 0.0722);
const luminance = (srgb: Node<'vec3'>) => dot(sRGBTransferEOTF(srgb) as Node<'vec3'>, luma);
const contrast = (a: Node<'float'>, b: Node<'float'>) => a.max(b).add(0.05).div(a.min(b).add(0.05));

/** Non-overlapping cubic intervals, with zero derivative on both ends. */
export function strength(r: Node<'float'>) {
	return r
		.smoothstep(1, 1.25)
		.oneMinus()
		.mul(0.05)
		.add(r.smoothstep(1.25, 1.5).oneMinus().mul(0.07))
		.add(r.smoothstep(1.5, 2).oneMinus().mul(0.08))
		.add(r.smoothstep(2, 2.5).oneMinus().mul(0.06))
		.add(r.smoothstep(2.5, 3).oneMinus().mul(0.04));
}

/** The weight is independent of the direction. Pick a single candidate
 * by its resulting display contrast, favouring the same direction on
 * both sides of equality. Never keep a preference that reduces contrast. */
export function correction(base: Node<'vec3'>, accentY: Node<'float'>, zone: Node<'float'>) {
	const ratio = contrast(luminance(base), accentY).toVar();
	const weight = strength(ratio).mul(zone).toVar();
	const dark = base.mul(weight.oneMinus()).toVar();
	const light = dark.add(weight).toVar();
	const up = contrast(luminance(light), accentY).toVar();
	const down = contrast(luminance(dark), accentY).toVar();
	const preferred = accentY.lessThan(Math.sqrt(0.05 * 1.05) - 0.05);
	const stable = ratio.lessThan(1.04).or(up.sub(down).abs().lessThan(ratio.mul(0.04)));
	const safe = preferred.select(up, down).greaterThanEqual(ratio);
	const lift = stable.and(safe).select(preferred, up.greaterThan(down));
	return { weight, adjusted: lift.select(light, dark) };
}
