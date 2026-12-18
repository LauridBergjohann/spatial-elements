/** A single interruptible track per semantic role. No pending timers or
 * callbacks can resurrect an old group after a step or page change. */
export class HighlightMotion<T> {
	id?: T;
	value = 0;
	private start = 0;
	private from = 0;
	private goal = 0;
	private duration = 0;
	reset() {
		this.id = undefined;
		this.value = this.goal = this.duration = 0;
	}
	update(id: T | undefined, now: number, reduced: boolean, selection = false) {
		const goal = Number(id !== undefined);
		if (this.goal !== goal || (goal && this.id !== id)) {
			this.from = goal && this.id !== id ? 0 : this.value;
			if (goal) this.id = id;
			this.goal = goal;
			this.start = now;
			this.duration = selection ? (goal ? 180 : 150) : goal ? 120 : 100;
		}
		const t =
			reduced || !this.duration ? 1 : Math.min(1, Math.max(0, (now - this.start) / this.duration));
		this.value = t === 1 ? this.goal : this.from + (this.goal - this.from) * t * (2 - t);
		if (!this.value && !this.goal) this.id = undefined;
		return t < 1;
	}
}
