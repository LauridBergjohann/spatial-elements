/** Keep a compact 3XL document while reserving scroll travel for the whole product.
 * Move the shared pose focus upward only when the first feature is already near
 * the reading centre. All later anchors retain their natural spacing.
 */
export function resolveDetailSectionFocus(top: number, bottom: number, firstCentre: number) {
	const height = Math.max(1, bottom - top);
	const travel = Math.min(320, height * 0.3, Math.max(0, firstCentre - top) * 0.65);
	const focus = Math.min((top + bottom) / 2, firstCentre - travel);
	return { focus, hold: Math.min(height * 0.1, Math.max(0, firstCentre - focus) * 0.25) };
}
