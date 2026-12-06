import { expect, test } from 'vitest';
import { sequencePreviewIsMinimap as role } from './sequencePresentation.js';
test('preview role follows the existing morph with stable reversal and exact endpoints', () => {
	let minimap = false;
	for (const [focus, expected] of [[0, false], [0.5, false], [0.6, true], [1, true], [0.55, true], [0.45, true], [0.4, false], [0.55, false], [0, false], [1, true]] as const) {
		minimap = role(focus, minimap);
		expect(minimap).toBe(expected);
	}
});
