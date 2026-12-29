import { describe, expect, it } from 'vitest';
import { backdropPose } from './backdrop.js';

const layout = { resolution: [1600, 666], focus: [1070, 197], anchor: [0.55, 0.32] } as const;

describe('shared hero backdrop', () => {
	it.each([[2560, 1080], [1920, 1080], [1440, 900], [1024, 768], [390, 844]])(
		'covers %i x %i and keeps the focus inside', (width, height) => {
			const { x, y, scale } = backdropPose(layout, width, height, true);
			expect(x).toBeLessThanOrEqual(0);
			expect(y).toBeLessThanOrEqual(0);
			expect(x + 1600 * scale).toBeGreaterThanOrEqual(width - 1e-6);
			expect(y + 666 * scale).toBeGreaterThanOrEqual(height - 1e-6);
			expect(x + 1070 * scale).toBeGreaterThan(0);
			expect(x + 1070 * scale).toBeLessThan(width);
			const end = backdropPose(layout, width, height);
			expect(end.x + 1070 * end.scale).toBeCloseTo(width * 0.55);
			expect(end.y + 197 * end.scale).toBeCloseTo(height * 0.32);
		}
	);
});
