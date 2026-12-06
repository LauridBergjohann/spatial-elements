/** The existing minimap morph is the only role clock. Hysteresis prevents
 * repeated visibility flips when the visitor reverses near the crossover. */
export function sequencePreviewIsMinimap(focus: number, previous: boolean) {
	return previous ? focus > 0.4 : focus >= 0.6;
}
