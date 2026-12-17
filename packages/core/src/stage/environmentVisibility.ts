import { MathUtils, type Vector3 } from 'three/webgpu';
import type {
	SpatialEnvironment,
	SpatialEnvironmentOptions
} from '../spatial-element/spatialHero.js';
import type { DetailSectionFrame } from '../spatial-element/spatialSplitSection.js';
import { detailSectionSegment } from './DetailSectionTimeline.js';

export function splitAmount(frame?: DetailSectionFrame) {
	if (!frame || frame.anchors.length < 2) return 0;
	const { from, to, progress } = frame.story ?? detailSectionSegment(frame.anchors, frame.scrollY);
	if (from === to) return from === 0 ? 0 : 1;
	return from === 0 ? progress : to === 0 ? 1 - progress : 1;
}

const smooth = MathUtils.smoothstep;

/** Defocus depends on the viewing angle, independent of the support fade or story. */
export function underViewSoftness(eye: Vector3, focus: Vector3) {
	const elevation = (focus.y - eye.y) / Math.max(1e-6, eye.distanceTo(focus));
	return smooth(elevation, -0.06, 0.5);
}
/** Evaluate after applying orbit, fit, parallax and the active station focus.
 * Distances are in the authored world, including the capture height. */
export function environmentVisibility(
	env: SpatialEnvironment,
	options: SpatialEnvironmentOptions,
	eye: Vector3,
	focus: Vector3,
	split: number,
	hero = false
) {
	const ground = env.groundProjection;
	const distance = Math.max(1e-6, eye.distanceTo(focus));
	const height = eye.y - (ground ? 0 : (env.surface?.position?.[1] ?? 0));
	const elevation = (eye.y - focus.y) / distance;
	// At close range the eye can be just above a target below the surface.
	// Keep the worktop under the product until the camera is close to grazing it.
	const tabletop = options.softBackgroundBelow && !ground && env.surface?.kind !== 'floor';
	const clearance = smooth(height / distance, 0, tabletop ? 0.08 : 0.14);
	// A standing observer can look horizontally across a room. Only fade
	// a modelled floor when the camera actually approaches the ground.
	const angle =
		env.surface?.kind === 'floor' ? 1 : smooth(elevation, -0.025, hero ? 0.065 : tabletop ? 0.16 : Math.sin(Math.PI / 12));
	const story = options.splitSections === 'keep' || !options.splitSections ? 1 : 1 - split;
	const surface =
		options.surfaceVisibility === 'hidden'
			? 0
			: options.surfaceVisibility === 'always'
				? 1
				: ground
					? 1
					: angle * clearance;
	let validity = 1;
	let room = 1;
	if (ground) {
		const h = ground.captureHeight;
		const lateral = Math.hypot(eye.x, eye.z);
		// A softly focused panorama remains plausible over a wider range than
		// the projected floor. Lose both before exposing the underside or sky.
		room =
			smooth(height / h, 0.015, 0.12) *
			(1 - smooth(height / h, 3.8, 4.8)) *
			(1 - smooth(lateral / h, 5.4, 7)) *
			smooth(distance / h, 0.08, 0.28) *
			(1 - smooth(Math.abs(elevation), 0.8, 0.98));
		// Stop the wall pass before the free camera crosses the room boundary.
		const inside = ground.wallRadius
			? (1 - smooth(lateral / ground.wallRadius, 0.73, 0.98)) *
				(1 - smooth(height / ground.radius, 0.75, 0.98))
			: 1;
		validity =
			inside *
			smooth(height / h, 0.055, 0.31) *
			(1 - smooth(height / h, 2.1, 3.8)) *
			(1 - smooth(lateral / h, 3.5, 5.4)) *
			smooth(distance / h, 0.2, 0.6) *
			(1 - smooth(Math.abs(elevation), 0.62, 0.92));
	}
	// A soft room remains opaque. Mixing in the page colour washes out an HDR
	// precisely when the user can see most of it behind the product.
	if (!options.softBackgroundBelow && options.fadeBackgroundWithSurface && !ground) room *= surface;
	const support = surface * story * validity;
	return {
		support,
		background: Math.max(support, room * (options.splitSections === 'isolate' ? 1 - split : 1)),
		validity
	};
}
