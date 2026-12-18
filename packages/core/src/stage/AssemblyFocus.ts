import type { Node, Object3D, WebGPURenderer } from 'three/webgpu';
import { Fn, If, context, dot, mix, uniform, vec3, vec4 } from 'three/tsl';

/** Scope the finish to the main product draw. Authored sequence nodes can
 * contain multiple meshes, and the same material can occur in every step. */
export class AssemblyFocus {
	private readonly steps = new WeakMap<Object3D, number>();
	private previous = 0;
	private since = 0;
	private current = 0;
	private progress = 1;
	private readonly floor = uniform(0);
	private readonly gain = uniform(0);
	private readonly weight = uniform(0).onObjectUpdate(({ object }) =>
		object ? this.amount(object) : 0
	);
	private readonly finish = context({
		getOutput: (rgba: Node<'vec4'>) =>
			Fn(() => {
				// A draw-uniform branch avoids processing unrelated surfaces and
				// keeps the shader stable through overview / build transitions.
				const output = rgba.toVar();
				If(this.weight.greaterThan(0), () => {
					// Lighting has already been evaluated. Compress the specular shoulder
					// together with diffuse detail, retaining contact shading and alpha.
					const rgb = rgba.rgb.toVar();
					const y = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
					const value = y.max(0).toVar();
					const contrast = value.div(value.add(1)).sqrt().mul(this.gain).add(this.floor);
					const muted = mix(vec3(value), rgb, 0.24)
						.mul(contrast.div(value.add(0.025)))
						.add(this.floor.mul(0.025).div(value.add(0.025)));
					output.assign(vec4(mix(rgb, muted, this.weight), rgba.a));
				});
				return output;
			})()
	});

	update(step: number, now: number, dark: boolean, reduced: boolean) {
		if (step !== this.current) {
			this.previous = step > this.current ? this.current : 0;
			this.current = step;
			this.since = now;
		}
		this.floor.value = dark ? 0.009 : 0.105;
		this.gain.value = dark ? 0.26 : 0.64;
		this.progress =
			this.previous && !reduced ? Math.min(1, Math.max(0, (now - this.since) / 250)) : 1;
		return this.progress < 1;
	}
	amount(object: Object3D) {
		if (!this.current) return 0;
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
		if (!step || step >= this.current) return 0;
		return step === this.previous ? this.progress : 1;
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
