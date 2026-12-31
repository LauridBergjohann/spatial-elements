import { expect, it } from 'vitest';
import { Vector2 } from 'three/webgpu';
import { HeroDissolve } from './HeroDissolve.js';

it('clips surface islands to the same side of the moving seam on the return trip', () => {
	const d = new HeroDissolve();
	const origin = new Vector2(0.17, 0.81);
	const at = (p: number, inward: boolean) => {
		d.update(origin, 390, 740, p, p, 1, 1, 1, inward, false);
		return [d.coverage(origin.x, origin.y), d.coverage(0.8, 0.1), d.coverage(0.49, 0.4)];
	};
	try {
		expect(at(0, false).every((v) => v < -0.045)).toBe(true);
		expect(at(1, false).every((v) => v > 0.045)).toBe(true);
		const mid = at(0.46, false);
		expect(mid[0]).toBeGreaterThan(0.045);
		expect(mid[1]).toBeLessThan(-0.045);
		at(0.54, true).forEach((value, i) => expect(value).toBeCloseTo(-mid[i], 6));
	} finally {
		d.dispose();
	}
});
