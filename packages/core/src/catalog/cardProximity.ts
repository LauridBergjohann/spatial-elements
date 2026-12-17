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

/** Each interactive view has its own entry clock. Merely crossing a neighbouring
 * card's proximity margin must not consume its gentle start. */
export class ScenePointerEntry {
	private entered?: number;
	update(weight: number, now: number) {
		if (weight < 1) this.entered = undefined;
		else this.entered ??= now;
	}

	blend(now: number, dtMs: number, passThrough: number, tracking: boolean) {
		const rate = tracking ? this.response(now, passThrough) : 1;
		return 1 - Math.exp((-Math.max(0, Math.min(32, dtMs)) * rate) / 85);
	}

	response(now: number, passThrough: number) {
		// The existing 85 ms exponential filter starts at ~300 ms and
		// accelerates to ~60 ms. Brief crossings retain speed suppression.
		const t = this.entered === undefined ? 0 : Math.min(1, Math.max(0, now - this.entered) / 400);
		const tracking = t * t * (3 - 2 * t);
		return 0.28 * passThrough * (1 - tracking) + 1.4 * tracking;
	}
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

/**
 * A fast pass over a card can last less than a single render frame. Slow
 * only the response to that impulse, never change the eventual pose. Use
 * event timestamps so the result is independent of GPU and display speed.
 */
export class CardPointerMotion {
	private last = -Infinity;
	private x = 0;
	private y = 0;
	private speed = 0;

	move(x: number, y: number, time: number) {
		const elapsed = time - this.last;
		const speed = Math.hypot(x - this.x, y - this.y) / Math.max(1, elapsed);
		// Attack immediately, decay between samples to absorb coalesced events.
		this.speed = elapsed > 120 ? 0 : Math.max(speed, this.speed * Math.exp(-elapsed / 30));
		this.x = x;
		this.y = y;
		this.last = time;
	}

	reset() {
		this.last = -Infinity;
		this.speed = 0;
	}

	response(now: number) {
		const speed = this.speed * Math.exp(-Math.max(0, now - this.last - 20) / 28);
		// Keep deliberate tracking at the original rate up to 600 CSS px/s.
		const t = Math.max(0, Math.min(1, (speed - 0.6) / 1.65));
		return 1 - 0.91 * t * t * (3 - 2 * t);
	}
}
