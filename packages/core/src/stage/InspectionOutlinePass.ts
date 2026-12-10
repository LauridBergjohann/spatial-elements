import * as THREE from 'three/webgpu';
import { max, mix, perspectiveDepthToViewZ, positionView, screenUV, texture, uniform, uv, vec2, vec4 } from 'three/tsl';
import { withRendererState } from './rendererState.js';

/** Two captures (product depth and inspection mask), then a small silhouette
 * kernel. No glow/blur pyramid, no modified product materials, no idle draws. */
export class InspectionOutlinePass {
	private readonly depth = new THREE.RenderTarget(1, 1, { depthBuffer: true });
	private readonly mask = new THREE.RenderTarget(1, 1, { depthBuffer: true });
	private readonly depthMaterial = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
	private readonly selectedMaterial = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
	private readonly hoverMaterial = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
	private readonly composite = new THREE.NodeMaterial();
	private readonly quad = new THREE.QuadMesh(this.composite);
	private readonly near = uniform(0.01);
	private readonly far = uniform(1000);
	private readonly texel = uniform(new THREE.Vector2());
	private readonly accent = uniform(new THREE.Color());
	private readonly contrast = uniform(new THREE.Color());
	private frames = 0;
	get targets() { return [this.depth, this.mask]; }
	get stats() { return { frames: this.frames, captures: this.frames * 2 }; }
	constructor() {
		this.composite.transparent = true;
		this.composite.depthTest = this.composite.depthWrite = false;
		this.depth.depthTexture = new THREE.DepthTexture(1, 1, THREE.FloatType);
		const depth = texture(this.depth.depthTexture, screenUV).r;
		const surfaceZ = perspectiveDepthToViewZ(depth, this.near, this.far);
		// Exact sidecars and LOD meshes share a frame, but differ by quantization.
		const visible = positionView.z.greaterThanEqual(surfaceZ.sub(positionView.z.abs().mul(0.0005).max(0.0001))).toFloat();
		this.selectedMaterial.fragmentNode = vec4(1, 0, visible, 0);
		this.hoverMaterial.fragmentNode = vec4(0, 1, 0, visible);
		const mask = texture(this.mask.texture);
		const centre = mask.sample(uv());
		let selected = max(centre, centre), hovered = max(centre, centre);
		let selectedOuter = max(centre, centre), hoveredOuter = max(centre, centre);
		for (const [x, y] of [[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]]) {
			selected = max(selected, mask.sample(uv().add(this.texel.mul(vec2(x, y)).mul(3))));
			hovered = max(hovered, mask.sample(uv().add(this.texel.mul(vec2(x, y)))));
			selectedOuter = max(selectedOuter, mask.sample(uv().add(this.texel.mul(vec2(x, y)).mul(4))));
			hoveredOuter = max(hoveredOuter, mask.sample(uv().add(this.texel.mul(vec2(x, y)).mul(2))));
		}
		const selectedEdge = selected.r.sub(centre.r).max(0);
		const hoverEdge = hovered.g.sub(centre.g).max(0);
		const alpha = max(selectedEdge.mul(selected.b.mul(0.7).add(0.3)), hoverEdge.mul(hovered.a.mul(0.7).add(0.3)));
		// One neutral pixel outside the accent silhouette separates it from similar
		// product colours. Reuse the same mask/depth captures, including occlusion.
		const halo = max(selectedOuter.r.sub(centre.r).max(0).mul(selectedOuter.b.mul(0.7).add(0.3)),
			hoveredOuter.g.sub(centre.g).max(0).mul(hoveredOuter.a.mul(0.7).add(0.3)));
		this.composite.fragmentNode = vec4(mix(this.contrast, this.accent, max(selectedEdge, hoverEdge)), max(alpha, halo.mul(0.9)));
		for (const material of [this.depthMaterial, this.selectedMaterial, this.hoverMaterial, this.composite]) material.toneMapped = false;
		for (const target of [this.depth, this.mask]) {
			target.texture.colorSpace = THREE.NoColorSpace;
			target.texture.minFilter = target.texture.magFilter = THREE.NearestFilter;
			target.texture.generateMipmaps = false;
		}
	}
	render(renderer: THREE.WebGPURenderer, product: THREE.Scene, maskScene: THREE.Scene, camera: THREE.PerspectiveCamera, accent: string) {
		const destination = renderer.getRenderTarget();
		if (!destination) return;
		for (const target of [this.depth, this.mask]) target.setSize(destination.width, destination.height);
		this.near.value = camera.near; this.far.value = camera.far;
		this.texel.value.set(1 / window.innerWidth, 1 / window.innerHeight);
		this.accent.value.set(accent);
		const { r, g, b } = this.accent.value;
		const neutral = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? 0 : 1;
		this.contrast.value.setRGB(neutral, neutral, neutral);
		const override = product.overrideMaterial, renderObject = renderer.getRenderObjectFunction();
		withRendererState(renderer, () => {
			try {
				renderer.setScissorTest(false);
				renderer.setClearColor(0, 0);
				renderer.setRenderTarget(this.depth); renderer.clear();
				product.overrideMaterial = this.depthMaterial;
				renderer.render(product, camera);
				product.overrideMaterial = override;
				renderer.setRenderTarget(this.mask); renderer.clear();
				renderer.setRenderObjectFunction((object, scene, camera, geometry, material, group, lights, clipping) => {
					renderer.renderObject(object, scene, camera, geometry,
						object.userData.inspectionSelected ? this.selectedMaterial : this.hoverMaterial, group, lights, clipping);
				});
				renderer.render(maskScene, camera);
				renderer.setRenderObjectFunction(renderObject);
				renderer.setRenderTarget(destination);
				this.quad.render(renderer);
				this.frames++;
			} finally { product.overrideMaterial = override; renderer.setRenderObjectFunction(renderObject); }
		});
	}
	dispose() {
		this.depth.dispose(); this.mask.dispose();
		for (const material of [this.depthMaterial, this.selectedMaterial, this.hoverMaterial, this.composite]) material.dispose();
	}
}
