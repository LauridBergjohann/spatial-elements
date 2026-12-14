/** Fit the authored view into its rectangular slot, including perspective foreshortening. */
export function cardModelFit(
	corners: readonly { x: number; y: number; z: number }[],
	width: number,
	height: number,
	fill = 0.87,
	distance = 1000
) {
	const halfWidth = (Math.max(width, 1) * fill) / 2;
	const halfHeight = (Math.max(height, 1) * fill) / 2;
	let scale = Infinity;
	for (const point of corners) {
		const x = Math.abs(point.x) + (halfWidth * point.z) / distance;
		const y = Math.abs(point.y) + (halfHeight * point.z) / distance;
		if (x > 0) scale = Math.min(scale, halfWidth / x);
		if (y > 0) scale = Math.min(scale, halfHeight / y);
	}
	return Number.isFinite(scale) ? Math.max(0, scale) : 1;
}

/** Conservative ZXY envelope, including simultaneous tilt and mouse input.
 * Bound each axis after Y, X, then Z. Computed on layout, never on a sensor event. */
export function cardMotionFit(
	corners: readonly { x: number; y: number; z: number }[],
	width: number,
	height: number,
	scale: number
) {
	const yaw = Math.sin((22 * Math.PI) / 180),
		pitch = Math.sin((13 * Math.PI) / 180),
		roll = Math.sin((6 * Math.PI) / 180);
	const envelope = corners.map((p) => {
		const x = Math.abs(p.x),
			y = Math.abs(p.y),
			z = Math.abs(p.z);
		const horizontal = x + yaw * z,
			depth = z + yaw * x;
		const vertical = y + pitch * depth;
		return {
			x: horizontal + roll * vertical,
			y: vertical + roll * horizontal,
			z: depth + pitch * y
		};
	});
	return Math.min(
		cardModelFit(corners, width, height) * scale,
		cardModelFit(envelope, width, height, 0.98)
	);
}
