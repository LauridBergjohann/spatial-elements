import { expect, test } from 'vitest';
import { outlineMeasurement } from './outlineMeasurement.js';

test('outline variants and instrumentation require explicit visual-test mode', () => {
	expect(outlineMeasurement('?outline=e&outline-probe=1')).toBeUndefined();
	expect(outlineMeasurement('?stage-test=0&outline=b')).toBeUndefined();
	expect(outlineMeasurement('?stage-test=1&outline=other')).toEqual({ variant: 'd', probe: false });
	expect(outlineMeasurement('?stage-test=1&outline=e')).toEqual({
		variant: 'e',
		probe: false
	});
	expect(outlineMeasurement('?stage-test=1&outline=b&outline-probe=1')).toEqual({
		variant: 'b',
		probe: true
	});
});
