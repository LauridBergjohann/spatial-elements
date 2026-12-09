/** Standard easeInOutQuad shared by authored camera poses and their framing. */
export function storyEase(value: number) {
	const t = Math.max(0, Math.min(1, value));
	return t < 0.5 ? 2 * t ** 2 : 1 - (-2 * t + 2) ** 2 / 2;
}
export const storyEaseSpeed = (value: number) => {
	const t = Math.max(0, Math.min(1, value));
	return 4 * (t < 0.5 ? t : 1 - t);
};
export function inverseStoryEase(value: number) {
	const t = Math.max(0, Math.min(1, value));
	return t < 0.5 ? Math.sqrt(t / 2) : 1 - Math.sqrt((1 - t) / 2);
}
