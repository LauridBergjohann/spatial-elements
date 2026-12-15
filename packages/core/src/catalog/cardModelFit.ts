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

/** Original box fit used as the sizing reference for existing collections.
 * The measured envelope below sets the hard upper bound. */
export function cardMotionFit(
	corners: readonly { x: number; y: number; z: number }[],
	width: number,
	height: number,
	scale: number,
	support?: { x: number; y: number; z: number },
	inset = 0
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
	const previous = Math.min(
		cardModelFit(corners, width, height) * scale,
		cardModelFit(envelope, width, height, 0.98)
	);
	if (!support) return previous;
	return Math.min(
		previous * 1.19,
		cardModelFit([support], width + inset * 2, height + inset * 2, 0.98)
	);
}

export const cardAngles = { yaw: 16, pitch: 10, roll: 6 } as const;

// Maximum of a cos(t) + b sin(t) over [0, angle] for non-negative a and b.
function bound(degrees: number) {
	const angle = (degrees * Math.PI) / 180,
		sin = Math.sin(angle),
		cos = Math.cos(angle);
	return (a: number, b: number) =>
		b * cos <= a * sin ? Math.sqrt(a * a + b * b) : a * cos + b * sin;
}
const yawBound = bound(cardAngles.yaw),
	pitchBound = bound(cardAngles.pitch),
	rollBound = bound(cardAngles.roll);

/** Accumulate conservative ZXY extents once from the actual presented vertices. */
export function extendCardSupport(
	box: { x: number; y: number; z: number },
	point: { x: number; y: number; z: number }
) {
	const x = Math.abs(point.x),
		y = Math.abs(point.y),
		z = Math.abs(point.z);
	const horizontal = yawBound(x, z),
		depth = yawBound(z, x);
	const vertical = pitchBound(y, depth);
	box.x = Math.max(box.x, rollBound(horizontal, vertical));
	box.y = Math.max(box.y, rollBound(vertical, horizontal));
	box.z = Math.max(box.z, pitchBound(depth, y));
}
