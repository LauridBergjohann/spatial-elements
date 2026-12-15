import type { SpatialHeroScene } from '../spatial-element/spatialHero.js';

const duration = 900;
const stagger = 100;
const cancelDuration = 140;
const sensorGain = 3;

export function heroSensorTarget(yaw: number, pitch: number) {
	const project = (angle: number) => Math.max(-1.5, Math.min(1.5, (angle * sensorGain) / 10));
	return [project(yaw), project(-pitch)] as const;
}

export interface HighlightFrame {
	progress: number;
	reducedMotion: boolean;
}

export interface HighlightSample {
	opacity: number;
	/** Undefined for a static, reduced-motion outline. */
	phase?: number;
}

/** One clock per scene, retained with the scene across a detail round trip. */
export class HeroHighlight {
	private consumed = false;
	private timer?: ReturnType<typeof setTimeout>;
	private run?: {
		start: number;
		last: number;
		initialProgress: number;
		order: number[];
		still: boolean;
		fade?: number;
	};
	starts = 0;
	get active() {
		return !!this.run;
	}
	get pending() {
		return !this.run && this.timer !== undefined;
	}
	constructor(
		private read: () => HighlightFrame,
		private invalidate: () => void,
		private visible: () => number[]
	) {}

	present(option: SpatialHeroScene['highlight']) {
		if (this.consumed || !option) return;
		this.consumed = true;
		const frame = this.read();
		if (frame.progress || frame.reducedMotion || (option !== true && option.autoStart === false))
			return;
		this.timer = setTimeout(() => {
			this.timer = undefined;
			const current = this.read();
			if (!current.progress && !current.reducedMotion) this.play();
		}, 500);
	}

	play() {
		this.cancel();
		const frame = this.read();
		if (frame.progress >= 0.4) return;
		const order = this.visible();
		if (!order.length) return;
		this.starts++;
		const now = performance.now();
		this.run = {
			start: now,
			last: now,
			initialProgress: frame.progress,
			order,
			still: frame.reducedMotion
		};
		this.invalidate();
	}

	cancel() {
		this.consumed = true;
		clearTimeout(this.timer);
		this.timer = undefined;
		if (this.run) {
			this.run = undefined;
			this.invalidate();
		}
	}

	/** The caller also paints the frame on which a running effect expires. */
	tick(frame: HighlightFrame, now: number) {
		const run = this.run;
		if (frame.progress && !run) this.cancel();
		if (!run) return;
		// A busy stage may spend several hundred milliseconds preparing assets
		// between frames. Never skip an entire band on a cold first visit.
		run.start += Math.max(0, now - run.last - 80);
		run.last = now;
		if (frame.progress > run.initialProgress) run.fade ??= now;
		if (
			frame.progress >= 0.4 ||
			frame.reducedMotion !== run.still ||
			(run.fade !== undefined && now - run.fade >= cancelDuration) ||
			(!run.still && now - run.start >= duration + (run.order.length - 1) * stagger)
		) {
			this.cancel();
			return;
		}
		if (!run.still || run.fade !== undefined) this.invalidate();
		// Count the static hold from the first stage frame, even on a cold GPU.
		else this.timer ??= setTimeout(() => this.cancel(), 1400);
	}

	sample(index: number, now: number, progress: number): HighlightSample | undefined {
		const run = this.run;
		if (!run) return;
		const rank = run.order.indexOf(index);
		if (rank < 0) return;
		const opacity = Math.max(
			0,
			Math.min(
				1 - progress / 0.4,
				run.fade === undefined ? 1 : 1 - (now - run.fade) / cancelDuration
			)
		);
		if (run.still) return { opacity: opacity * 0.65 };
		const phase = (now - run.start - rank * stagger) / duration;
		if (phase >= 0 && phase < 1) return { opacity, phase };
	}
}
