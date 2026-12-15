type Rect = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

/** Smooth falloff outside the whole card. X and Y remain continuous across each edge. */
export function cardProximity(x: number, y: number, rect: Rect, reach = true) {
	const { left, top, width, height } = rect;
	if (!width || !height) return { x: 0, y: 0, weight: 0 };
	const dx = x - left - width / 2,
		dy = y - top - height / 2;
	const distance = Math.hypot(
		Math.max(0, Math.abs(dx) - width / 2),
		Math.max(0, Math.abs(dy) - height / 2)
	);
	const margin = Math.min(76, Math.max(34, width * 0.17));
	const t = reach ? Math.min(distance / margin, 1) : Number(distance > 0);
	const weight = 1 - t * t * (3 - 2 * t);
	const axis = (v: number) => weight * Math.max(-1, Math.min(1, v));
	return { x: axis((2 * dx) / width), y: axis((2 * dy) / height), weight };
}

const emphasis = new WeakMap<HTMLElement, number>();

/** Reuse the measured motion falloff for both borders and glow, including the card centre. */
export function setCardProximity(card: HTMLElement, weight: number) {
	const property = '--spatial-card-proximity';
	const percent = Math.round(weight * 100);
	if ((emphasis.get(card) ?? 0) === percent) return;
	if (percent) {
		emphasis.set(card, percent);
		card.style.setProperty(property, percent + '%');
	} else {
		emphasis.delete(card);
		card.style.removeProperty(property);
	}
}
