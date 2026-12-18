import type { Node } from 'three/webgpu';
import { float, If, max, min, vec2 } from 'three/tsl';

export const hoverWidth = 3;
export const selectionWidth = 3;
export const hiddenWidth = 2;
const ring = (count: number) =>
	Array.from({ length: count }, (_, i) =>
		vec2(Math.cos((i * 2 * Math.PI) / count), Math.sin((i * 2 * Math.PI) / count))
	);
export const directions = ring(12);

/** Red holds the complete silhouette, green its depth-tested coverage.
 * Always trace the part boundary, never the outline of its occluder. */
export function partStroke(sample: (direction: Node<'vec2'>) => Node<'vec2'>) {
	const centre = sample(vec2(0)).toVar();
	const outer = centre.toVar(), inner = centre.r.toVar();
	for (const dir of directions) {
		const a = sample(dir.mul(selectionWidth / 2)).toVar();
		outer.assign(max(outer, a));
		inner.assign(min(inner, a.r));
	}
	const visible = centre.r.greaterThan(0.5).select(centre.g, outer.g).smoothstep(0.05, 0.65);
	const hidden = float(0).toVar();
	// Completely empty tiles and visible edges need no second ring.
	If(outer.r.greaterThan(0).and(visible.lessThan(1)), () => {
		const large = centre.r.toVar(), small = centre.r.toVar();
		for (const dir of directions) {
			const b = sample(dir.mul(hiddenWidth / 2)).r.toVar();
			large.assign(max(large, b));
			small.assign(min(small, b));
		}
		hidden.assign(large.sub(small));
	});
	return { solid: outer.r.sub(inner).mul(visible), hidden, coverage: centre.g };
}

/** Isolated previews have no blockers or depth classification. */
export function hoverStroke(centre: Node<'float'>, sample: (direction: Node<'vec2'>) => Node<'float'>) {
	const taps = directions.map(dir => sample(dir.mul(hoverWidth / 2)).toVar());
	const outer = taps.reduce((a, b) => max(a, b), centre);
	const inner = taps.reduce((a, b) => min(a, b), centre);
	return outer.sub(inner).smoothstep(0.1, 0.9);
}
