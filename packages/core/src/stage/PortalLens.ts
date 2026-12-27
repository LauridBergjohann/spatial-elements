import { Matrix4, Vector3, type PerspectiveCamera } from 'three/webgpu';
import type { SpatialSurfaceBinding } from '../spatial-element/spatialHero.js';
import type { BackdropPose } from '../spatial-element/backdrop.js';
import { ease, mix, type Point } from './portalGeometry.js';

/** Physical dolly from the submitted (possibly panned) lens to a front view
 * of the display. Flatten its profile only at the end of the move. */
export class PortalLens {
	private planes = new Map<SpatialSurfaceBinding, Matrix4>();
	private origin;
	private end;
	private normal;
	private depth;
	private destinationDepth;
	private flatten = 0;
	private initialHeight;
	get height() {
		return Math.round(mix(this.initialHeight, this.viewport.y, ease(this.t * 1.65)));
	}
	t = 0;
	submitted?: () => void;

	constructor(
		camera: PerspectiveCamera, strips: SpatialSurfaceBinding[],
		cover: BackdropPose, private viewport: Point, height: number
	) {
		this.origin = camera.clone();
		this.initialHeight = height;
		const [span, rows] = strips[0].options.resolution;
		const point = (index: number, x: number, y: number) =>
			new Vector3(x, y, 0).applyMatrix4(new Matrix4().fromArray(strips[index].worldMatrix!));
		const a = point(0, 0, 0);
		const horizontal = point(strips.length-1, span, 0).sub(a);
		const vertical = point(0, 0, rows).sub(a);
		const pitch = horizontal.length() / (span * strips.length);
		const right = horizontal.normalize(), down = vertical.normalize();
		const normal = this.normal = new Vector3().crossVectors(down, right).normalize();
		const middle = point(Math.floor(strips.length/2), strips.length % 2 ? span/2 : 0, rows/2);
		// Isotropic logical pixels at the join even if the mesh UV aspect
		// differs slightly from the original artwork.
		const origin = middle.clone().addScaledVector(right, -pitch * span * strips.length / 2)
			.addScaledVector(down, -rows * pitch / 2);
		strips.forEach((entry, i) => {
			this.planes.set(entry, new Matrix4().makeBasis(right.clone().multiplyScalar(pitch),
				down.clone().multiplyScalar(pitch), normal)
				.setPosition(origin.clone().addScaledVector(right, pitch * span * i)));
		});
		const centre = origin.clone().addScaledVector(right, pitch * (viewport.x/2-cover.x)/cover.scale)
			.addScaledVector(down, pitch * (viewport.y/2-cover.y)/cover.scale);
		this.depth = camera.position.clone().sub(centre).dot(normal);
		this.end = camera.clone();
		this.end.zoom = 1;
		this.end.fov = camera.getEffectiveFOV();
		this.destinationDepth = pitch * viewport.y / (2 * cover.scale * Math.tan(this.end.fov * Math.PI/360));
		if (!(this.depth > 0 && this.destinationDepth > camera.near)) throw new Error('Display behind the lens');
		this.end.position.copy(centre).addScaledVector(normal, this.destinationDepth);
		this.end.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(right, down.clone().negate(), normal));
	}

	sample(camera: PerspectiveCamera) {
		const t = ease(this.t);
		this.flatten = ease((this.t - 0.68) / 0.32);
		camera.copy(this.origin);
		// Interpolate magnification logarithmically and remove lateral offset
		// at the same rate as depth so the subject stays in the frame.
		const z = this.depth * Math.pow(this.destinationDepth / this.depth, t);
		const weight = Math.abs(this.depth - this.destinationDepth) < 1e-6 ? t :
			(this.depth - z) / (this.depth - this.destinationDepth);
		camera.position.lerp(this.end.position, weight);
		camera.quaternion.slerp(this.end.quaternion, t);
		camera.fov = mix(this.origin.getEffectiveFOV(), this.end.fov, t);
		camera.zoom = 1;
		camera.aspect = this.viewport.x / this.height;
		camera.updateProjectionMatrix();
		for (const i of [8, 9]) camera.projectionMatrix.elements[i] = this.origin.projectionMatrix.elements[i] * (1-t);
		camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
		camera.updateMatrixWorld();
	}

	plane(binding: SpatialSurfaceBinding, world: Matrix4) {
		const end = this.planes.get(binding);
		if (!end || this.flatten === 0) return;
		for (let i=0; i<16; i++) world.elements[i] = mix(world.elements[i], end.elements[i], this.flatten);
	}
}
