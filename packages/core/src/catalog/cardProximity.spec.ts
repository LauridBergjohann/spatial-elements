import { expect, it } from 'vitest';
import { ScenePointerEntry } from './cardProximity.js';

it('softens a direct hit and tracks freely only after dwelling inside that card', () => {
	const entry = new ScenePointerEntry();
	entry.update(0.7, 0);
	entry.update(1, 1000);
	const first = entry.response(1000, 1);
	expect(first).toBeLessThan(0.35);
	expect(entry.response(1000, 0.1)).toBeLessThan(first);
	entry.update(1, 1100);
	const tracking = entry.response(1400, 1);
	expect(tracking).toBeGreaterThan(1);
	expect(entry.response(1200, 1)).toBeCloseTo((first + tracking) / 2);
	expect(entry.response(1399, 0.1)).toBeLessThan(tracking);
	expect(entry.response(1400, 0.1)).toBe(tracking);
	// Still in the glow margin, but no longer over the card.
	entry.update(0.99, 1500);
	entry.update(1, 1520);
	expect(entry.response(1520, 1)).toBe(first);
});
