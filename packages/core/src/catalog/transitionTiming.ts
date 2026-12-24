export type TransitionMode = 'synchronous' | 'asynchronous';
export const MOTION_DURATION = 400;
export const ASYNC_REVEAL_DURATION = 300;
const SYNC_REVEAL_START = 0;
export const clampProgress = (value: number) => Math.min(1, Math.max(0, value));
// With equally spaced x controls the cubic evaluates exactly to 2t - t².
export const easeOutQuad = (t: number) => 1 - (1 - t) ** 2;
export const easeOutQuadCss = 'cubic-bezier(0.3333333333,0.6666666667,0.6666666667,1)';
export const easeInOutSine = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;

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
