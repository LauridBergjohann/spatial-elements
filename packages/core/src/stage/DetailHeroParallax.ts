import { MathUtils, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import type { DetailSectionFrame } from '../spatial-element/spatialSplitSection.js';
import { detailSectionSegment } from './DetailSectionTimeline.js';

export interface HeroParallaxSample { rise: number; pitch: number; weight: number; originWeight?: number }
/** Bounded, position-driven motion. The first authored pose ends the hero effect. */
export function sampleDetailHeroParallax(scrollY: number, height: number, frame?: DetailSectionFrame): HeroParallaxSample {
	if (frame?.fixedStage) return { rise: 0, pitch: 0, weight: 0 };
	const at = (y: number, useStory = true) => {
		const segment = frame?.anchors.length ? detailSectionSegment(frame.anchors, y) : undefined;
		const weight = useStory && frame?.story ? frame.story.from === 0 ? 1 - frame.story.progress : 0 : !segment ? 1 : segment.from === 0 ? 1 - segment.progress : 0;
		const limit = Math.max(1, height * 0.22);
		const progress = 1 - Math.exp(-Math.max(0, y) * 0.55 / limit);
		return { rise: limit * progress * weight, pitch: MathUtils.degToRad(9) * progress * weight, weight };
	};
	const nav = frame?.navigation;
	if (!nav) return at(scrollY);
	// Anchor travel has one direct leg, including its presentation offset.
	const t = nav.progress ?? (nav.toY === nav.fromY ? 1 : MathUtils.clamp((scrollY - nav.fromY) / (nav.toY - nav.fromY), 0, 1));
	const a = at(nav.fromY, false), b = at(nav.toY, false);
	return { rise: MathUtils.lerp(a.rise, b.rise, t), pitch: MathUtils.lerp(a.pitch, b.pitch, t), weight: MathUtils.lerp(a.weight, b.weight, t), originWeight: a.weight * (1 - t) };
}

/** Compose outside the pose/zoom state, so repeated frames never accumulate motion. */
export class DetailHeroParallax {
	private readonly applied = new Quaternion();
	private originPitch = 0;
	private pitch = 0;
	private weight = 1;
	remove(camera: PerspectiveCamera, target: Vector3) {
		if (this.applied.w === 1) return;
		camera.position.sub(target).applyQuaternion(this.applied.invert()).add(target);
		camera.lookAt(target);
		camera.updateMatrixWorld(true);
		this.applied.identity();
	}
	apply(camera: PerspectiveCamera, target: Vector3, sample: HeroParallaxSample) {
		this.pitch = sample.pitch;
		this.weight = sample.weight;
		const originWeight = sample.originWeight ?? sample.weight;
		const angle = sample.pitch - this.originPitch * originWeight;
		if (originWeight === 0) this.originPitch = 0;
		if (Math.abs(angle) < 1e-10) return;
		const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
		this.applied.setFromAxisAngle(right, angle);
		camera.position.sub(target).applyQuaternion(this.applied).add(target);
		camera.lookAt(target);
		camera.updateMatrixWorld(true);
	}
	/** A user gesture owns the visible pose, including any previous camera offset. */
	adopt() {
		this.applied.identity();
		this.originPitch = this.weight > 1e-6 ? this.pitch / this.weight : 0;
	}
	reset() { this.applied.identity(); this.originPitch = this.pitch = 0; this.weight = 1; }
}
