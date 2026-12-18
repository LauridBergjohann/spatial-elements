import type { Node } from 'three/webgpu';
import { max, min, vec2 } from 'three/tsl';

export const hoverWidth = 2.5;
export const selectionWidth = 3;
export const hiddenWidth = 2;
export const directions = Array.from({ length: 12 }, (_, i) =>
	vec2(Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6))
);

/** Erode the visible mask, keeping the stroke on the object side of contacts. */
export function hoverStroke(
	centre: Node<'float'>,
	sample: (direction: Node<'vec2'>) => Node<'float'>
) {
	// Require two adjoining taps outside the surface. This rejects isolated
	// depth holes without a blur pass. Compensate for the second tap lying
	// 15–30 degrees away from the boundary normal.
	const ring = directions.map((dir) => sample(dir.mul(1.09)).toVar());
	const inside = ring
		.map((value, i) => max(value, ring[(i + 1) % ring.length]))
		.reduce((a, b) => min(a, b));
	return centre.sub(inside).max(0);
}
