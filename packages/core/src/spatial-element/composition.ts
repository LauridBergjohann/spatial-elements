import { clampProgress, smoothFade } from '../catalog/transitionTiming.js';
import type { SpatialHeroVector } from './spatialHero.js';

/** Normalized start and finish on the shared portal clock. */
export type CompositionInterval = readonly [number, number];
export type CompositionPath = readonly [SpatialHeroVector, SpatialHeroVector, SpatialHeroVector, SpatialHeroVector];

/** Centre and width in percent of the scene. Bottom-anchored layouts use the reserved scene height. */
export interface CompositionBox {
	x: number;
	/** Offset from x as a percentage of the scene height, capped at the given width fraction. */
	horizontalShift?: readonly [width: number, height: number];
	y: number;
	width: number;
	/** Optional width limit in percent of the scene height. */
	heightLimit?: number;
	/** Upper width limit in CSS pixels. */
	maxWidth?: number;
	/** Measure y upwards from the bottom of the reserved scene. */
	fromBottom?: boolean;
}

/** Start pose relative to the resting plane. Path x and y are percentages of its size, z is in CSS pixels. */
export interface CompositionMotion {
	interval: CompositionInterval;
	path?: CompositionPath;
	scale?: number;
	rotate?: number;
	fade?: boolean;
}

/** A named plane. Applications register renderers by name and own their media and links. */
export interface SpatialCompositionLayer {
	id: string;
	renderer?: string;
	image?: { src: string; alt: string };
	box: CompositionBox;
	portrait?: CompositionBox;
	tablet?: CompositionBox;
	/** Relative depth, yaw, pitch and roll in degrees. */
	pose?: readonly [number, number, number, number];
	order?: number;
	/** Forward interval. Returning plays it in reverse unless exit is set. */
	enter?: CompositionMotion;
	/** Measured from the start of the return trip. */
	exit?: CompositionMotion;
	/** Let an embedded renderer receive local camera samples. */
	eye?: boolean;
}

/** Sample a cubic Bézier curve in the caller's coordinate system. */
export function compositionPath(path: CompositionPath, progress: number) {
	const t = clampProgress(progress), v = 1 - t;
	const [a, b, c, d] = path;
	const axis = (i: number) => v ** 3 * a[i] + 3 * v * v * t * b[i] + 3 * v * t * t * c[i] + t ** 3 * d[i];
	const slope = (i: number) => 3 * (v * v * (b[i] - a[i]) + 2 * t * v * (c[i] - b[i]) + t * t * (d[i] - c[i]));
	return {
		position: [axis(0), axis(1), axis(2)] as const,
		tangent: [slope(0), slope(1), slope(2)] as const
	};
}

/** The clock always advances in travel order, including for a return. */
export function compositionProgress(time: number, interval: CompositionInterval, reverse = false) {
	const [start, end] = interval;
	if (!(start >= 0 && start < end && end <= 1)) throw new RangeError('Expected 0 <= start < end <= 1');
	return smoothFade(reverse ? 1 - time : time, interval);
}

export function compositionPose(layer: Pick<SpatialCompositionLayer, 'enter' | 'exit'>, travel: number, reverse = false) {
	const exit = reverse && layer.exit;
	const motion = exit || layer.enter;
	const value = motion ? compositionProgress(travel, motion.interval, reverse && !exit) : 1;
	const progress = exit ? 1 - value : value;
	return {
		opacity: motion?.fade === false ? 1 : progress,
		scale: 1 + ((motion?.scale ?? 1) - 1) * (1 - progress),
		rotate: progress === 1 ? 0 : (motion?.rotate ?? 0) * (1 - progress),
		position: motion?.path ? compositionPath(motion.path, value).position : [0, 0, 0] as const
	};
}
