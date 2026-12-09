/** Standard easeInOutCubic shared by authored camera poses and their framing. */
export function storyEase(value: number) {
	const t = Math.max(0, Math.min(1, value));
	return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
}
export const storyEaseSpeed = (value: number) => {
	const t = Math.max(0, Math.min(1, value));
	return 12 * (t < 0.5 ? t : 1 - t) ** 2;
};
export function inverseStoryEase(value: number) {
	const t = Math.max(0, Math.min(1, value));
	return t < 0.5 ? Math.cbrt(t / 4) : 1 - Math.cbrt((1 - t) / 4);
}
