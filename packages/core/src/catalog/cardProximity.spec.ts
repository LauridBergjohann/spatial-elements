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
	const moving = entry.response(1100, 1);
	expect(moving).toBeGreaterThan(first);
	expect(entry.response(1240, 1)).toBeGreaterThan(moving);
	expect(entry.response(1240, 0.1)).toBeGreaterThan(1);
	// Still in the glow margin, but no longer over the card.
	entry.update(0.99, 1300);
	entry.update(1, 1320);
	expect(entry.response(1320, 1)).toBe(first);
});
