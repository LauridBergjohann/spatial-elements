/** Logical illustration coordinates. Anchor is the desired fractional viewport position. */
export interface BackdropLayout {
	resolution: readonly [number, number];
	focus: readonly [number, number];
	anchor: readonly [number, number];
	/** Extra scale after covering the frame, e.g. 1.08 for an inset mask. */
	scale?: number;
}

export interface BackdropPose {
	x: number;
	y: number;
	scale: number;
}

export function backdropPose(layout: BackdropLayout, width: number, height: number, cover = false): BackdropPose {
	const [w, h] = layout.resolution;
	const scale = Math.max(width / w, height / h) * (layout.scale ?? 1);
	function offset(size: number, length: number, axis: 0 | 1) {
		const value = size * layout.anchor[axis] - scale * layout.focus[axis];
		// During entry we cannot sample outside the physical display. At rest
		// artwork can extend beyond its logical frame for depth and framing.
		return cover ? Math.min(0, Math.max(size - length * scale, value)) : value;
	}
	return { x: offset(width, w, 0), y: offset(height, h, 1), scale };
}

export function backdropTransform({ x, y, scale }: BackdropPose) {
	return `translate3d(${x}px,${y}px,0) scale(${scale})`;
}
