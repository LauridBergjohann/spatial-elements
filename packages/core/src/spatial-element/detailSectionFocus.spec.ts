import { expect, test } from 'vitest';
import { resolveDetailSectionFocus } from './detailSectionFocus.js';

test('a tall pane reserves camera travel without adding document height', () => {
	const result = resolveDetailSectionFocus(182, 1626, 856);
	expect(result).toEqual({ focus: 536, hold: 80 });
});

test('a naturally lower feature retains the reading centre', () => {
	expect(resolveDetailSectionFocus(182, 962, 1200)).toEqual({ focus: 572, hold: 78 });
});

test('a short introduction keeps the focus below the pane header', () => {
	const result = resolveDetailSectionFocus(182, 1626, 300);
	expect(result.focus).toBeGreaterThan(182);
	expect(result.hold).toBeGreaterThan(0);
	expect(result.hold).toBeLessThan(300 - result.focus);
});
