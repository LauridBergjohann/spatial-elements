import * as THREE from 'three/webgpu';
import { texture, uniform, vec4 } from 'three/tsl';

/** Only used when the support and the room have different opacity. Composite
 * the complete opaque stack once. Never expose the hidden faces of a slab. */
export class EnvironmentBlend {
	private background = new THREE.Scene();
	private opacity = uniform(0);
	private target = new THREE.RenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
	private material = new THREE.NodeMaterial();
	private quad = new THREE.QuadMesh(this.material);
	private release?: ReturnType<typeof setTimeout>;
	constructor(full = false) {
		this.target.depthBuffer = full;
		this.material.fragmentNode = vec4(texture(this.target.texture).rgb, this.opacity);
		this.material.depthTest = this.material.depthWrite = this.material.toneMapped = false;
		this.material.transparent = true;
		this.material.toneMapped = full;
	}
	render(
		renderer: THREE.WebGPURenderer,
		scene: THREE.Scene,
		camera: THREE.Camera,
		opacity: number
	) {
		this.background.background = scene.background;
		this.background.backgroundNode = scene.backgroundNode;
		this.background.backgroundIntensity = scene.backgroundIntensity;
		this.background.backgroundBlurriness = scene.backgroundBlurriness;
		this.background.backgroundRotation.copy(scene.backgroundRotation);
		this.composite(renderer, () => renderer.render(this.background, camera), opacity);
	}
	composite(renderer: THREE.WebGPURenderer, draw: () => void, opacity: number) {
		const current = renderer.getRenderTarget();
		const size = current ?? renderer.getDrawingBufferSize(new THREE.Vector2());
		this.target.setSize(size.width, size.height);
		try {
			renderer.setRenderTarget(this.target);
			renderer.clear();
			draw();
		} finally {
			renderer.setRenderTarget(current);
		}
		this.opacity.value = opacity;
		this.quad.render(renderer);
		clearTimeout(this.release);
		this.release = setTimeout(() => this.target.dispose(), 750);
	}
	dispose() {
		clearTimeout(this.release);
		this.target.dispose();
		this.material.dispose();
	}
}
