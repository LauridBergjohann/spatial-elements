export type TransitionMode = 'synchronous' | 'asynchronous';
// One nominal clock per flight. The intervals below use forward fractions,
// except for the two document rows that always fade in travel order.
const interval = (from: number, to: number) => Object.freeze([from, to] as const);
export const spatialMotion = Object.freeze({
	catalog: Object.freeze({ duration: 400, exit: 140, reveal: 300 }),
	hero: Object.freeze({ duration: 900, warmStart: 0.05 }),
	environment: Object.freeze({
		mix: interval(0.06, 0.48), support: interval(0, 0.2),
		tray: interval(0.08, 0.86), exposure: interval(0, 1)
	}),
	photo: Object.freeze({ duration: 620, copy: interval(0.08, 0.92), wash: 0.58 }),
	panel: Object.freeze({
		text: interval(0.35, 0.72), siblings: interval(0, 0.35),
		lift: 0.32, dock: 0.235, crossfade: interval(0.57, 0.86), returnPage: interval(0.43, 0.57),
		copy: interval(0, 0.26), bezel: interval(0.66, 0.92), below: interval(0.45, 0.68),
		sheet: interval(0.14, 0.36), room: interval(0.55, 0.72), rewind: (pixels: number) => Math.min(360, 150 + pixels * 0.2)
	}),
	portal: Object.freeze({
		siblingExit: 240, rowsOut: interval(0.53, 0.86), rowsIn: interval(0.76, 1),
		// Spatial reveals follow the eased camera position.
		copy: interval(0, 0.24), reveal: interval(0.24, 0.94), bezel: interval(2 / 3, 1),
		foreground: interval(0.54, 0.88), sheet: interval(0.69, 0.85)
	})
});

export const MOTION_DURATION = spatialMotion.catalog.duration;
export const ASYNC_REVEAL_DURATION = spatialMotion.catalog.reveal;
const SYNC_REVEAL_START = 0;
export const clampProgress = (value: number) => Math.min(1, Math.max(0, value));
// With equally spaced x controls the cubic evaluates exactly to 2t - t².
export const easeOutQuad = (t: number) => 1 - (1 - t) ** 2;
export const easeOutQuadCss = 'cubic-bezier(0.3333333333,0.6666666667,0.6666666667,1)';
export const easeInOutSine = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;

// Nominal travel times in ms. See docs/spatial-surfaces.md before changing.
export const heroDuration = spatialMotion.hero.duration;
export const framedPhotoDuration = spatialMotion.photo.duration;

export function motionInterval(t: number, [start, end]: readonly [number, number]) {
	return end > start ? clampProgress((t - start) / (end - start)) : Number(t >= start);
}

export function smoothFade(t: number, range: readonly [number, number]) {
	const u = motionInterval(t, range);
	return u * u * (3 - 2 * u);
}

/** Normalized forward time and camera motion, reversing time before easing. */
export function flightTiming(elapsed: number, duration: number, reverse = false) {
	const travel = duration > 0 ? clampProgress(elapsed / duration) : 1;
	const time = reverse ? 1 - travel : travel;
	return { travel, time, motion: heroMotion(time) };
}

/** Shared acceleration for a travelling model or photograph. */
export function heroMotion(progress: number) {
	// cubic-bezier(.5, 0, .5, 1). Invert x(u) with three Newton steps.
	let u = progress;
	for (let i = 0; i < 3; i++) {
		const x = u * (1.5 + u * (u - 1.5));
		u -= (x - progress) / (1.5 - 3 * u * (1 - u));
	}
	return u * u * (3 - 2 * u);
}

/** Hero-to-hero only. A prepared first paint already shows a hint of motion. */
export function heroJourneyTiming(elapsed: number, prewarmed = false) {
	const time = clampProgress(elapsed / heroDuration);
	const progress = prewarmed ? spatialMotion.hero.warmStart + (1 - spatialMotion.hero.warmStart) * time : time;
	const motion = heroMotion(progress);
	// Let the reveal start immediately at the pick while it follows the acceleration.
	return { progress, motion, reveal: (progress + motion) / 2 };
}

/** Allow a submitted hero frame to reach the compositor before Kit replaces
 * the page. A hidden tab must never hold up navigation. */
export function firstHeroPaint() {
	return new Promise<void>(resolve => {
		const timeout = setTimeout(resolve, 64);
		requestAnimationFrame(() => setTimeout(() => { clearTimeout(timeout); resolve(); }, 0));
	});
}

/** Times are relative to prepared destination binding, never pointer activation. */
export function transitionTiming(
	elapsed: number,
	mode: TransitionMode,
	backgroundPrepared = false
) {
	const revealStart = mode === 'synchronous' ? SYNC_REVEAL_START : MOTION_DURATION;
	const revealDuration =
		mode === 'synchronous' ? MOTION_DURATION - SYNC_REVEAL_START : ASYNC_REVEAL_DURATION;
	const reveal = easeInOutSine(clampProgress((elapsed - revealStart) / revealDuration));
	return {
		motion: easeOutQuad(clampProgress(elapsed / MOTION_DURATION)),
		exit: (1 - clampProgress(elapsed / spatialMotion.catalog.exit)) ** 2,
		enter: reveal,
		background: backgroundPrepared
			? easeInOutSine(
					clampProgress((elapsed - SYNC_REVEAL_START) / (MOTION_DURATION - SYNC_REVEAL_START))
				)
			: reveal,
		geometry: reveal,
		complete: elapsed >= revealStart + revealDuration
	};
}
