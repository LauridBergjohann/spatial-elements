import * as THREE from 'three/webgpu';
import { length, mix, oneMinus, smoothstep, texture, uniform, uv, vec2 } from 'three/tsl';
import { clearFullTarget, withRendererState } from './rendererState.js';

export type SequenceTransitionKind = 'vertical' | 'radial';
export interface SequenceTransition { progress: number; fromBottom?: boolean }

/** Mix complete rendered states, never transparent individual bricks.
 * One multisampled endpoint and one color-only resolve target are reused. The
 * destination is the other endpoint; a resolve/copy avoids sampling an attachment
 * while writing it. Allocation is lazy; endpoints skip all extra submissions. */
export class SequenceTransitionPass {
	private endpoint?: THREE.RenderTarget;
	private resolved?: THREE.RenderTarget;
	private readonly empty = new THREE.Texture();
	private readonly from = texture(this.empty);
	private readonly to = texture(this.empty);
	private readonly output = texture(this.empty);
	private readonly progress = uniform(0);
	private readonly aspect = uniform(1);
	private readonly fromBottom = uniform(true);
	private readonly material = new THREE.NodeMaterial();
	private readonly copyMaterial = new THREE.NodeMaterial();
	private readonly quad = new THREE.QuadMesh(this.material);
	private readonly copy = new THREE.QuadMesh(this.copyMaterial);
	private captures = 0;
	private composites = 0;
	constructor(readonly kind: SequenceTransitionKind) {
		// QuadMesh UVs start at the top, matching WebGPU render-target coordinates.
		const position = kind === 'vertical' ? this.fromBottom.select(oneMinus(uv().y), uv().y)
			: oneMinus(length(uv().sub(0.5).mul(vec2(this.aspect, 1))).mul(2).div(length(vec2(this.aspect, 1))));
		const edge = this.progress.mul(1.4).sub(0.2);
		const weight = oneMinus(smoothstep(edge.sub(0.2), edge.add(0.2), position));
		// Render targets contain premultiplied linear color. Mixing all four
		// channels preserves transparent edges without darkening or alpha stacking.
		this.material.fragmentNode = mix(this.from, this.to, weight);
		this.copyMaterial.fragmentNode = this.output;
		for (const material of [this.material, this.copyMaterial]) {
			material.depthTest = material.depthWrite = false;
			material.blending = THREE.NoBlending;
			material.toneMapped = false;
		}
	}
	get targets() { return [this.endpoint, this.resolved].filter((target): target is THREE.RenderTarget => Boolean(target)); }
	get stats() { return { kind: this.kind, captures: this.captures, composites: this.composites, progress: this.progress.value, fromBottom: this.fromBottom.value }; }
	render(renderer: THREE.WebGPURenderer, destination: THREE.RenderTarget, progress: number, draw: (complete: boolean) => void, fromBottom = true) {
		if (progress <= 0 || progress >= 1) { draw(progress <= 0); return; }
		this.ensureTargets(destination);
		this.progress.value = progress;
		this.fromBottom.value = fromBottom;
		this.aspect.value = destination.width / Math.max(1, destination.height);
		this.from.value = this.endpoint!.texture;
		this.to.value = destination.texture;
		this.output.value = this.resolved!.texture;
		withRendererState(renderer, () => {
			renderer.setScissorTest(false);
			// Each scene callback owns its clear; avoid an extra clear-only GPU pass.
			renderer.setRenderTarget(this.endpoint!); draw(true);
			renderer.setRenderTarget(destination); draw(false);
			this.captures += 2;
			renderer.setRenderTarget(this.resolved!); clearFullTarget(renderer); this.quad.render(renderer);
			renderer.setRenderTarget(destination); clearFullTarget(renderer); this.copy.render(renderer);
			this.composites++;
		});
	}
	private ensureTargets(destination: THREE.RenderTarget) {
		if (!this.endpoint || this.endpoint.samples !== destination.samples || this.endpoint.texture.type !== destination.texture.type) {
			this.releaseTargets();
			this.endpoint = new THREE.RenderTarget(1, 1, { depthBuffer: true, samples: destination.samples, type: destination.texture.type });
			this.resolved = new THREE.RenderTarget(1, 1, { depthBuffer: false, type: destination.texture.type });
			for (const target of this.targets) {
				target.texture.colorSpace = THREE.NoColorSpace;
				target.texture.generateMipmaps = false;
				target.texture.minFilter = target.texture.magFilter = THREE.LinearFilter;
			}
		}
		for (const target of this.targets) if (target.width !== destination.width || target.height !== destination.height) target.setSize(destination.width, destination.height);
	}
	releaseTargets() { for (const target of this.targets) target.dispose(); this.endpoint = this.resolved = undefined; }
	dispose() { this.releaseTargets(); this.empty.dispose(); this.material.dispose(); this.copyMaterial.dispose(); }
}
