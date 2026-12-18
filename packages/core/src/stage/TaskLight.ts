import * as THREE from 'three/webgpu';
import type { SpatialPlacement } from '../spatial-element/spatialHero.js';

/** Separate from the pick, outline and fit trees. The whole fixture changes
 * parents with its owner's shadow in the live sibling dissolve. */
export class TaskLight extends THREE.Group {
	private readonly emitter: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
	private readonly light: THREE.SpotLight;

	constructor(options: NonNullable<SpatialPlacement['taskLight']>) {
		super();
		this.matrixAutoUpdate = false;
		this.emitter = new THREE.Mesh(
			new THREE.BoxGeometry(...options.size),
			new THREE.MeshBasicMaterial({ color: new THREE.Color(options.color).multiplyScalar(12) })
		);
		this.emitter.position.fromArray(options.position);
		this.light = new THREE.SpotLight(options.color, options.intensity, options.range, 0.94, 0.84);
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
		this.emitter.geometry.dispose();
		this.emitter.material.dispose();
	}
}
