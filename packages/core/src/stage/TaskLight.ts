import * as THREE from 'three/webgpu';
import { uv } from 'three/tsl';
import type { SpatialPlacement } from '../spatial-element/spatialHero.js';

/** Separate from the pick, outline and fit trees. The whole fixture changes
 * parents with its owner's shadow in the live sibling dissolve. */
export class TaskLight extends THREE.Group {
	private readonly emitter: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
	private readonly light: THREE.SpotLight;
	private readonly spill: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicNodeMaterial>;

	constructor(options: NonNullable<SpatialPlacement['taskLight']>) {
		super();
		this.matrixAutoUpdate = false;
		this.emitter = new THREE.Mesh(
			new THREE.BoxGeometry(...options.size),
			new THREE.MeshBasicMaterial({ color: new THREE.Color(options.color).multiplyScalar(12) })
		);
		this.emitter.position.fromArray(options.position);
		// A feathered fringe just around the diffuser. It is depth tested,
		// travels with the fixture and needs no bloom or screen capture.
		const [width, height, depth] = options.size;
		const radius = Math.max(height * 4.5, 0.0001);
		const size = width + 2 * radius;
		const fringe = new THREE.MeshBasicNodeMaterial({
			color: options.color, blending: THREE.AdditiveBlending, transparent: true,
			depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true
		});
		const delta = uv().sub(0.5).abs();
		const dx = delta.x.mul(size).sub(width * 0.43).max(0).div(radius);
		const dy = delta.y.mul(2);
		fringe.opacityNode = dx.mul(dx).add(dy.mul(dy)).mul(-4.3).exp().mul(0.62);
		this.spill = new THREE.Mesh(new THREE.PlaneGeometry(size, radius * 2), fringe);
		this.spill.position.z = depth * 0.51;
		this.emitter.add(this.spill);
		this.light = new THREE.SpotLight(options.color, options.intensity, options.range, 0.78, 0.93);
		this.light.position.copy(this.emitter.position);
		this.light.position.y -= options.size[1];
		this.light.target.position.fromArray(options.direction ?? [0, -1, 0]).add(this.light.position);
		this.light.layers.enable(30);
		this.add(this.emitter, this.light, this.light.target);
	}

	follow(matrix: THREE.Matrix4, enabled: boolean) {
		this.visible = enabled;
		this.matrix.copy(matrix);
		this.matrixWorldNeedsUpdate = true;
	}

	dispose() {
		this.removeFromParent();
		this.light.dispose();
		this.spill.geometry.dispose();
		this.spill.material.dispose();
		this.emitter.geometry.dispose();
		this.emitter.material.dispose();
	}
}
