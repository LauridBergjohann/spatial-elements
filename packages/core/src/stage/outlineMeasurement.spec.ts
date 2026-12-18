import { expect, test } from 'vitest';
import { outlineMeasurement } from './outlineMeasurement.js';

test('outline variants and instrumentation require explicit visual-test mode', () => {
	expect(outlineMeasurement('?outline=plus&outline-probe=1')).toBeUndefined();
	expect(outlineMeasurement('?stage-test=0&outline=b')).toBeUndefined();
	expect(outlineMeasurement('?stage-test=1&outline=other')).toEqual({ variant: 'd', probe: false });
	expect(outlineMeasurement('?stage-test=1&outline=plus')).toEqual({
		variant: 'plus',
		probe: false
	});
	expect(outlineMeasurement('?stage-test=1&outline=b&outline-probe=1')).toEqual({
		variant: 'b',
		probe: true
	});
});
