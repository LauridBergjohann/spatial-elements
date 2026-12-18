import type { Node, Object3D, WebGPURenderer } from 'three/webgpu';
import { Fn, If, renderGroup, context, dot, mix, uniform, vec3, vec4 } from 'three/tsl';

/** Scope the finish to the main product draw. Authored sequence nodes can
 * contain multiple meshes, and the same material can occur in every step. */
export class AssemblyFocus {
	private readonly steps = new WeakMap<Object3D, number>();
	private readonly previous = uniform(0).setGroup(renderGroup);
	private since = 0;
	private readonly current = uniform(0).setGroup(renderGroup);
	private readonly progress = uniform(1).setGroup(renderGroup);
	private readonly floor = uniform(0).setGroup(renderGroup);
	private readonly gain = uniform(0).setGroup(renderGroup);
	// Three can keep an unchanged mesh's object bindings across frames.
	// Only the authored step belongs there. The active step and fade are
	// shared render uniforms so even stationary meshes change immediately.
	private readonly placement = uniform(0).onObjectUpdate(({ object }) =>
		object ? this.stepOf(object) : 0
	);
	private readonly finish = context({
		getOutput: (rgba: Node<'vec4'>) =>
			Fn(() => {
				// A draw-uniform branch avoids processing unrelated surfaces and
				// keeps the shader stable through overview / build transitions.
				const output = rgba.toVar();
				If(this.placement.greaterThan(0).and(this.placement.lessThan(this.current)), () => {
					const weight = this.placement.equal(this.previous).select(this.progress, 1);
					// Lighting has already been evaluated. Compress the specular shoulder
					// together with diffuse detail, retaining contact shading and alpha.
					const rgb = rgba.rgb.toVar();
					const y = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
					const value = y.max(0).toVar();
					const contrast = value.div(value.add(1)).sqrt().mul(this.gain).add(this.floor);
					const muted = mix(vec3(value), rgb, 0.24)
						.mul(contrast.div(value.add(0.025)))
						.add(this.floor.mul(0.025).div(value.add(0.025)));
					output.assign(vec4(mix(rgb, muted, weight), rgba.a));
				});
				return output;
			})()
	});

	update(step: number, now: number, dark: boolean, reduced: boolean) {
		if (step !== this.current.value) {
			this.previous.value = step > this.current.value ? this.current.value : 0;
			this.current.value = step;
			this.since = now;
		}
		this.floor.value = dark ? 0.009 : 0.105;
		this.gain.value = dark ? 0.26 : 0.64;
		this.progress.value =
			this.previous.value && !reduced ? Math.min(1, Math.max(0, (now - this.since) / 250)) : 1;
		return this.progress.value < 1;
	}
	get active() { return this.current.value > 1; }

	/** A complete-product capture must also restore the original finish.
	 * The render-group binding is sampled separately for each endpoint. */
	withEndpoint(complete: boolean, draw: () => void) {
		const step = this.current.value;
		if (complete) this.current.value = 0;
		try { draw(); } finally { this.current.value = step; }
	}
	private stepOf(object: Object3D) {
		let step = this.steps.get(object);
		if (step === undefined) {
			step = 0;
			for (let node: Object3D | null = object; node; node = node.parent)
				if (node.userData.spatialSequenceStep) {
					step = node.userData.spatialSequenceStep;
					break;
				}
			this.steps.set(object, step!);
		}
		return step!;
	}
	amount(object: Object3D) {
		const step = this.stepOf(object);
		if (!step || step >= this.current.value) return 0;
		return step === this.previous.value ? this.progress.value : 1;
	}
	render(renderer: WebGPURenderer, draw: () => void) {
		const regular = renderer.contextNode;
		renderer.contextNode = this.finish;
		try {
			draw();
		} finally {
			renderer.contextNode = regular;
		}
	}
}
