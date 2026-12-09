import * as THREE from 'three/webgpu';
import { length, mix, oneMinus, smoothstep, texture, uniform, uv, vec2 } from 'three/tsl';
import { clearFullTarget, withRendererState } from './rendererState.js';

export type SequenceTransitionKind = 'vertical' | 'radial';
export interface SequenceTransition { progress: number; fromBottom?: boolean }
interface TransitionTargets {
	endpoint: THREE.RenderTarget;
	resolved: THREE.RenderTarget;
	prepared: boolean;
	release: () => void;
}

/** Mix complete rendered states, never transparent individual bricks.
 * One multisampled endpoint and one color-only resolve target are reused. The
 * destination is the other endpoint; a resolve/copy avoids sampling an attachment
 * while writing it. Full/scroll outputs retain their own storage, so changing
 * quality does not destroy/reallocate it during the transition. */
export class SequenceTransitionPass {
	private readonly outputs = new Map<THREE.RenderTarget, TransitionTargets>();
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
	private allocations = 0;
	private preparations = 0;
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
	get targets() { return [...this.outputs.values()].flatMap(({ endpoint, resolved }) => [endpoint, resolved]); }
	get stats() { return { kind: this.kind, captures: this.captures, composites: this.composites, allocations: this.allocations, preparations: this.preparations, progress: this.progress.value, fromBottom: this.fromBottom.value }; }
	/** Run once during the page's existing offscreen reveal preparation. Warm the
	 * exact formats/MSAA pipelines without drawing the scene or changing its output. */
	prepare(renderer: THREE.WebGPURenderer, destination: THREE.RenderTarget) {
		const targets = this.ensureTargets(destination);
		if (targets.prepared) return;
		this.bindTargets(destination, targets);
		withRendererState(renderer, () => {
			renderer.setScissorTest(false);
			renderer.setRenderTarget(targets.endpoint); clearFullTarget(renderer);
			renderer.setRenderTarget(targets.resolved); clearFullTarget(renderer); this.quad.render(renderer);
			// Endpoint has precisely the destination's output format and sample count.
			renderer.setRenderTarget(targets.endpoint); clearFullTarget(renderer); this.copy.render(renderer);
		});
		targets.prepared = true;
		this.preparations++;
	}
	render(renderer: THREE.WebGPURenderer, destination: THREE.RenderTarget, progress: number, draw: (complete: boolean) => void, fromBottom = true) {
		if (progress <= 0 || progress >= 1) { draw(progress <= 0); return; }
		const targets = this.ensureTargets(destination);
		this.progress.value = progress;
		this.fromBottom.value = fromBottom;
		this.bindTargets(destination, targets);
		withRendererState(renderer, () => {
			renderer.setScissorTest(false);
			// Each scene callback owns its clear; avoid an extra clear-only GPU pass.
			renderer.setRenderTarget(targets.endpoint); draw(true);
			renderer.setRenderTarget(destination); draw(false);
			this.captures += 2;
			renderer.setRenderTarget(targets.resolved); clearFullTarget(renderer); this.quad.render(renderer);
			renderer.setRenderTarget(destination); clearFullTarget(renderer); this.copy.render(renderer);
			this.composites++;
		});
		targets.prepared = true;
	}
	private bindTargets(destination: THREE.RenderTarget, targets: TransitionTargets) {
		this.aspect.value = destination.width / Math.max(1, destination.height);
		this.from.value = targets.endpoint.texture;
		this.to.value = destination.texture;
		this.output.value = targets.resolved.texture;
	}
	private ensureTargets(destination: THREE.RenderTarget) {
		let targets = this.outputs.get(destination);
		if (targets && (targets.endpoint.samples !== destination.samples || targets.endpoint.texture.type !== destination.texture.type)) {
			targets.release(); targets = undefined;
		}
		if (!targets) {
			// Main stage uses exactly two quality outputs; minimaps usually one.
			// A replaced/temporary output must never grow this cache indefinitely.
			if (this.outputs.size >= 2) this.outputs.values().next().value!.release();
			const endpoint = new THREE.RenderTarget(destination.width, destination.height, { depthBuffer: true, samples: destination.samples, type: destination.texture.type });
			const resolved = new THREE.RenderTarget(destination.width, destination.height, { depthBuffer: false, type: destination.texture.type });
			const release = () => {
				destination.removeEventListener('dispose', release);
				endpoint.dispose(); resolved.dispose(); this.outputs.delete(destination);
			};
			targets = { endpoint, resolved, prepared: false, release };
			this.outputs.set(destination, targets);
			destination.addEventListener('dispose', release);
			this.allocations++;
			for (const target of [endpoint, resolved]) {
				target.texture.colorSpace = THREE.NoColorSpace;
				target.texture.generateMipmaps = false;
				target.texture.minFilter = target.texture.magFilter = THREE.LinearFilter;
			}
		}
		for (const target of [targets.endpoint, targets.resolved]) if (target.width !== destination.width || target.height !== destination.height) {
			target.setSize(destination.width, destination.height); targets.prepared = false;
		}
		return targets;
	}
	releaseTargets() { for (const targets of this.outputs.values()) targets.release(); }
	dispose() { this.releaseTargets(); this.empty.dispose(); this.material.dispose(); this.copyMaterial.dispose(); }
}
