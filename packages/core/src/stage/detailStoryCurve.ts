/** Gentle station emphasis, with a nonzero tangent so scrolling never docks. */
export function storyEase(value: number) {
	const t = Math.max(0, Math.min(1, value));
	return t * (0.3 + t * (2.1 - 1.4 * t));
}
export const storyEaseSpeed = (t: number) => 0.3 + 4.2 * t * (1 - t);
export function inverseStoryEase(value: number) {
	if (value <= 0 || value >= 1) return Math.max(0, Math.min(1, value));
	let t = value;
	for (let i = 0; i < 6; i++) t = Math.max(0, Math.min(1, t - (storyEase(t) - value) / storyEaseSpeed(t)));
	return t;
}
