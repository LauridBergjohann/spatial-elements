import { Matrix4, Vector3, type PerspectiveCamera } from 'three/webgpu';
import type { SpatialSurfaceBinding } from '../spatial-element/spatialHero.js';
import { mix, type Point } from './portalGeometry.js';

/** Physical dolly from the submitted (possibly panned) lens to a front view
 * of the display. The target is the measured hero, including its aspect. */
export class PortalLens {
	private planes = new Map<SpatialSurfaceBinding, Matrix4>();
	private origin;
	private end;
	private normal;
	private depth;
	private destinationDepth;
	private displayBasis;
	private inverseBasis;
	private verticalScale;
	private offset;
	private initialHeight;
	get height() {
		return mix(this.initialHeight, this.viewport.y, this.t);
	}
	t = 0;

	constructor(
		camera: PerspectiveCamera, strips: SpatialSurfaceBinding[],
		private viewport: Point, height: number, private focus?: Point
	) {
		this.origin = camera.clone();
		this.initialHeight = height;
		const [span, rows] = strips[0].options.resolution;
		const point = (index: number, x: number, y: number) =>
			new Vector3(x, y, 0).applyMatrix4(new Matrix4().fromArray(strips[index].worldMatrix!));
		const a = point(0, 0, 0);
		const horizontal = point(strips.length-1, span, 0).sub(a);
		const vertical = point(0, 0, rows).sub(a);
		const length = horizontal.length();
		const pitch = length / (span * strips.length);
		const pitchY = length * viewport.y / viewport.x / rows;
		const right = horizontal.normalize(), down = vertical.normalize();
		const normal = this.normal = new Vector3().crossVectors(down, right).normalize();
		const middle = point(Math.floor(strips.length/2), strips.length % 2 ? span/2 : 0, rows/2);
		// Expand the opening to the hero's aspect. Artwork compensates this
		// change of basis in logical pixels, so circles remain circular.
		const origin = middle.clone().addScaledVector(right, -pitch * span * strips.length / 2)
			.addScaledVector(down, -rows * pitchY / 2);
		strips.forEach((entry, i) => {
			this.planes.set(entry, new Matrix4().makeBasis(right.clone().multiplyScalar(pitch),
				down.clone().multiplyScalar(pitchY), normal)
				.setPosition(origin.clone().addScaledVector(right, pitch * span * i)));
		});
		// The physical bezel and the projected strips must share the same
		// four edges even when the new aspect differs from the LCD's.
		this.displayBasis = new Matrix4().makeBasis(right, down, normal).setPosition(a);
		this.inverseBasis = this.displayBasis.clone().invert();
		this.verticalScale = pitchY * rows / point(0, 0, rows).distanceTo(a);
		this.offset = origin.clone().applyMatrix4(this.inverseBasis);
		this.depth = camera.position.clone().sub(middle).dot(normal);
		this.end = camera.clone();
		this.end.zoom = 1;
		this.end.fov = camera.getEffectiveFOV();
		this.destinationDepth = length * height / (2 * viewport.x * Math.tan(this.end.fov * Math.PI/360));
		if (!(this.depth > 0 && this.destinationDepth > camera.near)) throw new Error('Display behind the lens');
		this.end.position.copy(middle).addScaledVector(normal, this.destinationDepth);
		this.end.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(right, down.clone().negate(), normal));
	}

	sample(camera: PerspectiveCamera) {
		const t = this.t;
		camera.copy(this.origin);
		// Linear interpolation in inverse depth controls projected width.
		const z = 1 / mix(1 / this.depth, 1 / this.destinationDepth, t);
		const weight = Math.abs(this.depth - this.destinationDepth) < 1e-6 ? t :
			(this.depth - z) / (this.depth - this.destinationDepth);
		camera.position.lerp(this.end.position, weight);
		camera.quaternion.slerp(this.end.quaternion, t);
		camera.fov = 360 / Math.PI * Math.atan(
			Math.tan(this.end.fov * Math.PI / 360) * this.height / this.initialHeight
		);
		camera.zoom = 1;
		camera.aspect = this.viewport.x / this.height;
		camera.updateProjectionMatrix();
		for (const i of [8, 9]) camera.projectionMatrix.elements[i] = this.origin.projectionMatrix.elements[i] * (1-t);
		// Shift the principal point towards the selected sub-surface during
		// the dive. Both docks and the full display route retain their lens.
		if (this.focus) {
			const weight = 4 * t * (1 - t);
			camera.projectionMatrix.elements[8] += weight * this.focus.x;
			camera.projectionMatrix.elements[9] -= weight * this.focus.y;
		}
		camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
		camera.updateMatrixWorld();
	}

	/** Change the basis for the GPU room only, after projecting the DOM. */
	alignBezel(camera: PerspectiveCamera) {
		const t = this.t;
		if (!t) return;
		const adjustment = new Matrix4().makeScale(1, mix(1, this.verticalScale, t), 1)
			.setPosition(this.offset.clone().multiplyScalar(t));
		camera.projectionMatrix.multiply(camera.matrixWorldInverse)
			.multiply(this.displayBasis).multiply(adjustment).multiply(this.inverseBasis)
			.multiply(camera.matrixWorld);
		camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
	}

	plane(binding: SpatialSurfaceBinding, world: Matrix4) {
		const end = this.planes.get(binding);
		if (!end || this.t === 0) return;
		for (let i=0; i<16; i++) world.elements[i] = mix(world.elements[i], end.elements[i], this.t);
	}
}
