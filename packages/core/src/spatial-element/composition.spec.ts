import { expect, it } from 'vitest';
import { compositionPath, compositionPose, compositionProgress, type CompositionMotion } from './composition.js';
import { spatialMotion } from '../catalog/transitionTiming.js';

const enter: CompositionMotion = {
	interval: [0.25, 0.75],
	path: [[30, 0, 0], [20, 0, 0], [10, 0, 0], [0, 0, 0]],
	scale: 0.5,
	rotate: -10
};

it('uses a reversible travel clock on a serializable layer', () => {
	const layer = JSON.parse(JSON.stringify({ enter }));
	for (const time of [0, 0.125, 0.375, 0.5, 0.625, 0.875, 1]) {
		expect(compositionPose(layer, time)).toEqual(compositionPose(layer, 1 - time, true));
	}
	expect(compositionPose(layer, 0.5)).toEqual({ position: [15, 0, 0], rotate: -5, scale: 0.75, opacity: 0.5 });
	expect(compositionPose({}, 0)).toEqual({ position: [0, 0, 0], rotate: 0, scale: 1, opacity: 1 });
});

it('can take a separate exit path and keep an opaque image', () => {
	const exit: CompositionMotion = {
		interval: [0, 0.25], fade: false,
		path: [[0, 0, 0], [0, 0, 1], [1, 0, 2], [2, 0, 2]]
	};
	expect(compositionPose({ enter, exit }, 0, true)).toEqual(compositionPose({ enter }, 1));
	expect(compositionPose({ enter, exit }, 0.25, true)).toMatchObject({ opacity: 1, position: [2, 0, 2] });
	expect(compositionPath(exit.path!, -1).tangent).toEqual([0, 0, 3]);
	expect(compositionPath(exit.path!, 2).tangent).toEqual([3, 0, 0]);
});

it('rejects invalid intervals and gives the window time to paint before releasing the overlay', () => {
	for (const interval of [[0, 0], [0.5, 0.2], [-1, 1], [0, 1.1]] as const)
		expect(() => compositionProgress(0, interval)).toThrow(RangeError);
	expect(spatialMotion.panel.dock).toBeLessThan(spatialMotion.panel.lift);
	expect(spatialMotion.panel.dock).toBeGreaterThan(0);
});
