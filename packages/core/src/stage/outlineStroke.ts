import type { Node } from 'three/webgpu';
import { max, min, vec2 } from 'three/tsl';

export const hoverWidth = 3;
export const selectionWidth = 3;
export const hiddenWidth = 2;
const ring = (count: number) =>
	Array.from({ length: count }, (_, i) =>
		vec2(Math.cos((i * 2 * Math.PI) / count), Math.sin((i * 2 * Math.PI) / count))
	);
export const directions = ring(12);
type Sample = (direction: Node<'vec2'>) => Node<'float'>;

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
