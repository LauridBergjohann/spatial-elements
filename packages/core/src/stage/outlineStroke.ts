import type { Node } from 'three/webgpu';
import { float, max, min, vec2 } from 'three/tsl';

export const hoverWidth = 3;
export const selectionWidth = 3;
export const hiddenWidth = 2;
const ring = (count: number) =>
	Array.from({ length: count }, (_, i) =>
		vec2(Math.cos((i * 2 * Math.PI) / count), Math.sin((i * 2 * Math.PI) / count))
	);
export const directions = ring(12);
const support = ring(8);
type Sample = (direction: Node<'vec2'>) => Node<'float'>;

/** Sample a single sparse ring in CSS space. The fraction across the
 * boundary decreases continuously with distance, including at diagonal
 * edges. The pixel itself chooses the side, never a blurred scene colour. */
export function contrastZone(centre: Node<'float'>, sample: Sample, inset = false) {
	const inside = centre.greaterThanEqual(0.5);
	const radius = inside.select(
		float((inset ? hoverWidth : selectionWidth / 2) + 1.75),
		float((inset ? 0 : selectionWidth / 2) + 2.5)
	);
	// Materialise the ring once. Otherwise the two branches of select can
	// each emit all eight samples into the generated fragment shader.
	const mean = support
		.map((dir) => sample(dir.mul(radius)))
		.reduce((a, b) => a.add(b))
		.mul(1 / support.length)
		.toVar();
	return inside.select(mean.oneMinus(), mean).smoothstep(0.055, inset ? 0.275 : 0.35);
}

/** Two one-CSS-pixel shells immediately beyond the 3px stroke. Each
 * shell contributes once at most, including at a corner or between rails. */
export function zoneE(centre: Node<'float'>, sample: Sample) {
	const inside = centre.greaterThanEqual(0.5);
	const reach = (radius: number) =>
		directions
			.map((dir) => {
				const m = sample(dir.mul(radius)).toVar();
				return inside.select(m.oneMinus(), m);
			})
			.reduce((a, b) => max(a, b));
	return reach(2)
		.add(reach(3))
		.mul(0.5)
		.smoothstep(0, 1)
		.mul(inside.select(float(1), float(0.5)));
}

/** For an isolated model, straddle the silhouette so narrow rails retain
 * material. At flush part contacts keep the line on the picked surface. */
export function hoverStroke(centre: Node<'float'>, sample: Sample, inset = false) {
	const taps = directions.map((dir) =>
		sample(dir.mul(inset ? hoverWidth * 1.09 : hoverWidth / 2)).toVar()
	);
	if (!inset) {
		const outer = taps.reduce((a, b) => max(a, b), centre);
		const inner = taps.reduce((a, b) => min(a, b), centre);
		return outer.sub(inner).smoothstep(0.1, 0.9);
	}
	// Two adjoining taps reject isolated depth holes. The radius compensates
	// for the second tap lying 15–30 degrees away from the boundary normal.
	const inside = taps
		.map((value, i) => max(value, taps[(i + 1) % taps.length]))
		.reduce((a, b) => min(a, b));
	return centre.sub(inside).smoothstep(0.1, 0.9);
}
