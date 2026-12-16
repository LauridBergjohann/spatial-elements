import { MathUtils, Vector3, type PerspectiveCamera } from 'three/webgpu';
import type { SpatialHeroCamera } from '../spatial-element/spatialHero.js';
import { getWheelZoomTargetDistance } from './stageMath.js';

const revolution = 2 * Math.PI;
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
	private readonly direction = new Vector3();
	private restYaw = 0;
	private minPitch = -Math.PI / 2;
	private maxPitch = Math.PI / 2;

	reset() {
		if (!this.moving && !this.adjusted) return;
		this.restYaw = 0;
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
		const yaw = preview ? limits?.previewYaw : limits?.yaw;
		const pitch = degToRad(limit(preview ? limits?.previewPitch : limits?.pitch, 90, 90));
		const t = this.target;
		const step = Math.PI / Math.max(220, Math.min(width, height * 2));
		t.yaw -= dx * step;
		if (yaw !== undefined && Number.isFinite(yaw)) {
			const cap = degToRad(clamp(yaw, 0, 180));
			t.yaw = clamp(t.yaw, -cap, cap);
		}
		t.pitch = clamp(
			t.pitch + dy * step * 0.55,
			Math.max(-pitch, this.minPitch),
			Math.min(pitch, this.maxPitch)
		);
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

	/** Rotate the eye around one fixed world point. Never reframe from the
	 * projected bounds: a change in perspective must not move the pivot. */
	apply(
		camera: PerspectiveCamera,
		look: Vector3,
		distance: number,
		weight: number,
		passiveYaw = 0,
		passivePitch = 0,
		shift = 0
	) {
		const { yaw, pitch, x, y, distance: dolly } = this.pose;
		// Freeze the nearest equivalent home angle for an entire collapse or
		// flight. Crossing ±π while damping must not change the return path.
		if (weight === 1) this.restYaw = Math.round(yaw / revolution) * revolution;
		const horizontal = (yaw - this.restYaw) * weight + passiveYaw;
		const vertical = pitch * weight + passivePitch;
		if (horizontal) camera.rotateOnWorldAxis(up, horizontal);
		const elevation = Math.asin(
			clamp(this.direction.set(0, 0, 1).applyQuaternion(camera.quaternion).y, -1, 1)
		);
		// Keep the lens above the work surface and avoid flipping at the pole.
		// Clamp input too, so dragging away from an endpoint responds immediately.
		this.minPitch = Math.min(0, degToRad(2) - elevation);
		this.maxPitch = Math.max(0, degToRad(86) - elevation);
		if (vertical) camera.rotateX(-clamp(vertical, this.minPitch, this.maxPitch));
		const ratio = 1 + (dolly - 1) * weight;
		camera.position
			.set(0, 0, distance * ratio)
			.applyQuaternion(camera.quaternion)
			.add(look);

		// An intentional pan while zoomed moves the crop, never the orbit centre.
		const left = (x * weight) / ratio;
		const top = shift + (y * weight) / ratio;
		if (left || top)
			camera.setViewOffset(camera.aspect, 1, left * camera.aspect, top, camera.aspect, 1);
		else if (camera.view?.enabled) camera.clearViewOffset();
		else camera.updateProjectionMatrix();
		camera.updateMatrixWorld();
	}
}
