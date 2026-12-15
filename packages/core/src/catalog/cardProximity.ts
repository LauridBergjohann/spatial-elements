type Rect = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

/** Smooth falloff outside the whole card. X and Y remain continuous across each edge. */
export function cardProximity(x: number, y: number, rect: Rect, reach = true) {
	const { left, top, width, height } = rect;
	if (!width || !height) return { x: 0, y: 0 };
	const dx = x - left - width / 2,
		dy = y - top - height / 2;
	const distance = Math.hypot(
		Math.max(0, Math.abs(dx) - width / 2),
		Math.max(0, Math.abs(dy) - height / 2)
	);
	const margin = Math.min(152, Math.max(68, width * 0.34));
	const t = reach ? Math.min(distance / margin, 1) : Number(distance > 0);
	const weight = 1 - t * t * (3 - 2 * t);
	const axis = (v: number) => weight * Math.max(-1, Math.min(1, v));
	return { x: axis((2 * dx) / width), y: axis((2 * dy) / height) };
}
