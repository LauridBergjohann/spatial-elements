/** Stable diagnostic role of the existing morph. Actual part opacity uses its
 * continuous focus value and never switches at these role thresholds. */
export function sequencePreviewIsMinimap(focus: number, previous: boolean) {
	return previous ? focus > 0.4 : focus >= 0.6;
}
