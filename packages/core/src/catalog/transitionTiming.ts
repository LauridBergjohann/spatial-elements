export type TransitionMode = 'synchronous' | 'asynchronous';
export const MOTION_DURATION = 400;
export const ASYNC_REVEAL_DURATION = 300;
const SYNC_REVEAL_START = 0;
export const clampProgress = (value: number) => Math.min(1, Math.max(0, value));
// With equally spaced x controls the cubic evaluates exactly to 2t - t².
export const easeOutQuad = (t: number) => 1 - (1 - t) ** 2;
export const easeOutQuadCss = 'cubic-bezier(0.3333333333,0.6666666667,0.6666666667,1)';
export const easeInOutSine = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;

// Nominal travel times in ms. See docs/spatial-surfaces.md before changing.
export const heroDuration = 900;
export const framedPhotoDuration = 620;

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
	const progress = prewarmed ? 0.05 + 0.95 * time : time;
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
		exit: (1 - clampProgress(elapsed / 140)) ** 2,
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
