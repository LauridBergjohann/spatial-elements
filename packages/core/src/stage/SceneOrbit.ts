import {
	Box3,
	MathUtils,
	Matrix4,
	Vector3,
	type Object3D,
	type PerspectiveCamera
} from 'three/webgpu';
import type { SpatialHeroCamera } from '../spatial-element/spatialHero.js';
import { getWheelZoomTargetDistance } from './stageMath.js';

const up = new Vector3(0, 1, 0);
const { clamp, degToRad } = MathUtils;
type Limits = SpatialHeroCamera['orbit'];
function limit(value: number | undefined, fallback: number, max: number) {
	return clamp(value !== undefined && Number.isFinite(value) ? value : fallback, 0, max);
}
function initial() {
	return { yaw: 0, pitch: 0, distance: 1, x: 0, y: 0 };
}

/** A page-local camera adjustment. Never mutates the authored shot, models,
 * lights, or shared environment. Pan is measured on the target plane. */
export class SceneOrbit {
	readonly pose = initial();
	private readonly target = initial();
	private last = 0;
	private moving = false;
	private readonly pan = new Vector3();
	private readonly neutral = new Matrix4();
	private readonly clip = new Matrix4();
	private readonly bounds = new Box3();
	private readonly projected = new Box3();

	reset() {
		if (!this.moving && !this.adjusted) return;
		Object.assign(this.pose, initial());
		Object.assign(this.target, this.pose);
		this.moving = false;
	}
	private wake() {
		if (!this.moving) this.last = performance.now();
		this.moving = true;
	}
	turn(dx: number, dy: number, width: number, height: number, limits: Limits, preview: boolean) {
		if (limits === false) return;
		const yaw = degToRad(preview ? limit(limits?.previewYaw, 14, 45) : limit(limits?.yaw, 25, 75));
		const pitch = degToRad(
			preview ? limit(limits?.previewPitch, 7, 25) : limit(limits?.pitch, 12, 45)
		);
		const gain = (preview ? 0.96 : 1.65) / Math.max(220, Math.min(width, height));
		const t = this.target;
		t.yaw = clamp(t.yaw - dx * gain, -yaw, yaw);
		t.pitch = clamp(t.pitch + dy * gain, -pitch, pitch);
		this.wake();
	}
	wheel(delta: number, x: number, y: number, limits: Limits) {
		const next = getWheelZoomTargetDistance(this.target.distance, delta, 1, 0.1, 1);
		this.zoom(next / this.target.distance, x, y, 0, 0, limits);
	}
	/** x/y are relative to the frame centre. dx/dy move the pinch centroid.
	 * On zoom out the allowable pan shrinks continuously back to zero. */
	zoom(ratio: number, x: number, y: number, dx: number, dy: number, limits: Limits) {
		if (limits === false) return;
		const t = this.target;
		const distance = clamp(t.distance * ratio, 1 / Math.max(1, limit(limits?.maxZoom, 1.4, 2)), 1);
		const bound = Math.min((1 - distance) / 2, limit(limits?.pan, 0.1, 0.2));
		t.x = bound ? clamp(t.x + x * (t.distance - distance) - dx * distance, -bound, bound) : 0;
		t.y = bound ? clamp(t.y + y * (t.distance - distance) - dy * distance, -bound, bound) : 0;
		t.distance = distance;
		this.wake();
	}
	step(now: number, reduced: boolean) {
		if (!this.moving) return false;
		const mix = reduced ? 1 : 1 - Math.exp(-clamp(now - this.last, 1, 48) / 38);
		this.last = now;
		this.moving = false;
		for (const key of ['yaw', 'pitch', 'distance', 'x', 'y'] as const) {
			const d = this.target[key] - this.pose[key];
			if (Math.abs(d) < 0.00005 || reduced) this.pose[key] = this.target[key];
			else {
				this.pose[key] += mix * d;
				this.moving = true;
			}
		}
		return this.moving;
	}
	get zoomed() {
		return this.target.distance < 1;
	}
	get adjusted() {
		return !!(this.pose.yaw || this.pose.pitch || this.pose.distance !== 1);
	}

	/** Run after passive parallax. World yaw keeps the horizon level. */
	apply(camera: PerspectiveCamera, look: Vector3, distance: number, weight: number) {
		const { yaw, pitch, x, y, distance: dolly } = this.pose;
		if (!weight || (!yaw && !pitch && dolly === 1)) return distance;
		camera.rotateOnWorldAxis(up, yaw * weight);
		const elevation = Math.asin(
			clamp(this.pan.set(0, 0, 1).applyQuaternion(camera.quaternion).y, -1, 1)
		);
		// Avoid looking underneath a support or rolling over the vertical pole.
		const low = Math.min(elevation, degToRad(2));
		const high = Math.max(elevation, degToRad(86));
		camera.rotateX(-clamp(pitch * weight, low - elevation, high - elevation));
		const span = 2 * distance * Math.tan(degToRad(camera.fov / 2)) * weight;
		look.add(
			this.pan.set(x * span * camera.aspect, -y * span, 0).applyQuaternion(camera.quaternion)
		);
		return distance * (1 + (dolly - 1) * weight);
	}

	/** With narrow crops, turning around the shared centre can push the
	 * nearest products out of frame. Correct the unzoomed framing only.
	 * Project eight cached corners per placement, independent of mesh size. */
	frame(
		camera: PerspectiveCamera,
		models: readonly { root: Object3D; bounds: Box3 }[],
		weight: number,
		radius: number,
		adjusted: number,
		shift: number
	) {
		const { yaw, pitch, x, y } = this.pose;
		const amount = MathUtils.smoothstep(Math.hypot(yaw, pitch) * weight, 0, 0.18);
		if (!amount || !models.length) return;
		const span = 2 * radius * Math.tan(degToRad(camera.fov / 2)) * weight;
		this.neutral
			.makeTranslation(x * span * camera.aspect, -y * span, adjusted - radius)
			.multiply(camera.matrixWorldInverse)
			.premultiply(camera.projectionMatrix);
		this.bounds.makeEmpty();
		for (const { root, bounds } of models) {
			// The placement is a direct child of the identity scene root.
			this.clip.multiplyMatrices(this.neutral, root.matrix);
			this.bounds.union(this.projected.copy(bounds).applyMatrix4(this.clip));
		}
		const { min, max } = this.bounds;
		if (this.bounds.isEmpty() || max.z > 1 || min.z < 0) return;
		const scale = Math.max(0.7, Math.min(1, 1.9 / (max.x - min.x), 1.82 / (max.y - min.y)));
		const correction = (lo: number, hi: number, margin: number) =>
			Math.max(0, -margin - lo * scale) - Math.max(0, hi * scale - margin);
		const dx = correction(min.x, max.x, 0.95);
		const dy = correction(min.y, max.y, 0.91);
		if (!dx && !dy && scale === 1) return;
		camera.zoom = 1 - amount * (1 - scale);
		camera.setViewOffset(
			camera.aspect,
			1,
			(-dx * amount * camera.aspect) / 2,
			shift * camera.zoom + (dy * amount) / 2,
			camera.aspect,
			1
		);
	}
}
