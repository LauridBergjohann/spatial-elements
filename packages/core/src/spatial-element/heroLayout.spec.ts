import { describe, it, expect } from 'vitest';
import { fitHeroLayout, type SpatialHeroLayout } from './spatialHero.js';

describe('responsive hero framing', () => {
	const phone = { width: 412, viewport: 747, preferred: 544, copyEnd: 326, controls: 76 };
	const windows = { mode: 'auto', stackPortrait: true, sceneAspectRatio: 1 / 1.05, maxSceneHeight: 544, gap: 0, reserveControls: false } as const;
	it('fits the scene below the measured copy without imposing a full viewport on a tablet', () => {
		expect(fitHeroLayout(windows, phone)).toMatchObject({ height: 747, sceneHeight: 421, mode: 'stacked' });
		expect(fitHeroLayout(windows, { ...phone, width: 1056, viewport: 1517, copyEnd: 252 }).height).toBe(796);
		expect(fitHeroLayout(windows, { ...phone, width: 1440, viewport: 900 }).mode).toBe('split');
	});
	it('protects the copy, minimum scene and controls with large text', () => {
		const fit = fitHeroLayout({ minSceneHeight: 200, gap: 'md' }, { ...phone, copyEnd: 670 });
		expect(fit.height).toBe(970);
		expect(fit.sceneHeight).toBe(200);
		expect(fitHeroLayout({ mode: 'overlay', maxHeight: 470 }, phone).height).toBe(470);
	});
	it('trims the wall while preserving the original scale and desk edge', () => {
		const layout: SpatialHeroLayout = { mode: 'stacked', gap: 16, reserveControls: false, subject: { top: 0.45, bottom: 0.95, minHeight: 860 } };
		const { height, scale, shift } = fitHeroLayout(layout, { ...phone, width: 1056, viewport: 1517, preferred: 1067, copyEnd: 196 });
		expect(height).toBe(860);
		const tight = fitHeroLayout(layout, { ...phone, preferred: 1010, copyEnd: 400 });
		expect(tight.height).toBeCloseTo(phone.viewport);
		expect(height * scale).toBeCloseTo(1067);
		expect(height * (0.5 + 0.5 * scale - shift)).toBeCloseTo(height);
		expect(fitHeroLayout(layout, { ...phone, preferred: 669, copyEnd: 271 })).toMatchObject({ height: 669, scale: 1, shift: 0 });
	});
});
