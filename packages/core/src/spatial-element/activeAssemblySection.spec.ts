import { expect, test } from 'vitest';
import { resolveActiveAssemblySection as active } from './activeAssemblySection.js';

const bounds = [
	{ id: 'intro', top: 100, bottom: 400, assembly: false },
	{ id: 'assembly', top: 400, bottom: 900, assembly: true },
	{ id: 'notes', top: 900, bottom: 1200, assembly: false }
];
test('mounting, partial visibility, overview and ordinary content cannot own a build', () => {
	expect(active(bounds, 550, 0, 1000, 80)).toBeUndefined();
	expect(active(bounds, 550, 40, 1000, 80)).toBeUndefined();
	expect(active(bounds, 300, 200, 1000, 80)).toBeUndefined();
	expect(active(bounds, 550, 200, 1000, 80)).toBe('assembly');
	expect(active(bounds, 750, 300, 1000, 80)).toBe('assembly');
	expect(active(bounds, 950, 500, 1000, 80)).toBeUndefined();
	expect(active(bounds, 550, 200, 1000, 80)).toBe('assembly');
});
test('a short final ordinary section releases the build at the document end', () => {
	expect(active(bounds, 550, 1000, 1000, 80)).toBeUndefined();
	expect(active(bounds.slice(0, 2), 550, 1000, 1000, 80)).toBe('assembly');
});
