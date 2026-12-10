import type { SpatialInspectionHit } from '../spatial-element/spatialInspection.js';
/** Selection candidate only; navigation continues through the existing gesture path. */
export class InspectionGesture {
	private candidate?: {
		hit: SpatialInspectionHit;
		id: number;
		x: number;
		y: number;
		at: number;
		scroll: number;
	};
	start(
		hit: SpatialInspectionHit | undefined,
		id: number,
		x: number,
		y: number,
		at: number,
		scroll: number
	) {
		this.candidate = hit ? { hit, id, x, y, at, scroll } : undefined;
	}
	move(id: number, x: number, y: number) {
		const c = this.candidate;
		if (c && (id !== c.id || Math.hypot(x - c.x, y - c.y) >= 6)) this.cancel();
	}
	cancel() {
		this.candidate = undefined;
	}
	finish(id: number, x: number, y: number, at: number, scroll: number) {
		const c = this.candidate;
		this.cancel();
		return c &&
			c.id === id &&
			at - c.at < 500 &&
			Math.abs(scroll - c.scroll) < 1 &&
			Math.hypot(x - c.x, y - c.y) < 6
			? c.hit
			: undefined;
	}
}
