import type { Object3D } from 'three';

/** Cumulative, one-based model states authored as glTF node extras.spatialSequenceStep. */
export interface SpatialModelSequence {
	/** Number of steps. Every representation must contain each step from 1 through steps. */
	steps: number;
}

export interface SpatialModelSequenceState {
	readonly step: number;
	readonly steps: number;
	readonly ready: boolean;
}

/** Framework-neutral commands for the active detail presentation. */
export interface SpatialModelSequenceControls extends SpatialModelSequenceState {
	/** Returns false when unavailable, stale, or passed a non-finite value. */
	setStep(step: number): boolean;
}

interface Binding {
	nodes: { node: Object3D; step: number; visible: boolean }[];
	applied: number;
	valid: boolean;
}
const authoredVisibility = '__spatialSequenceAuthoredVisibility';

/** Restore cloned instance visibility before measuring a new minimap's canonical frame. */
export function restoreModelSequenceVisibility(root: Object3D) {
	root.traverse((node) => {
		if (typeof node.userData[authoredVisibility] !== 'boolean') return;
		node.visible = node.userData[authoredVisibility];
		delete node.userData[authoredVisibility];
	});
}

/** Owns instance visibility only; never edits geometry, transforms, or cache-owned source scenes. */
export class ModelSequenceController {
	private bindings = new Map<Object3D, Binding>();
	private key?: string;
	private value?: SpatialModelSequenceState;
	constructor(
		private readonly changed: (
			key: string | undefined,
			state: SpatialModelSequenceState | undefined
		) => void = () => {}
	) {}
	get state() {
		return this.value;
	}
	configure(key?: string, definition?: SpatialModelSequence) {
		this.reset();
		if (!key || !definition) return;
		if (!Number.isSafeInteger(definition.steps) || definition.steps < 1)
			throw new Error('modelSequence.steps must be a positive safe integer.');
		this.key = key;
		this.value = { step: definition.steps, steps: definition.steps, ready: false };
		this.changed(this.key, this.value);
	}
	/** Refresh after model replacement, LOD refinement, or minimap creation. */
	sync(roots: readonly Object3D[], available = true): boolean {
		if (!this.value) return false;
		let changed = false;
		const current = new Set(roots);
		for (const [root, binding] of this.bindings)
			if (!current.has(root)) {
				for (const entry of binding.nodes) {
					entry.node.visible = entry.visible;
					delete entry.node.userData[authoredVisibility];
				}
				this.bindings.delete(root);
			}
		for (const root of current) {
			let binding = this.bindings.get(root);
			if (!binding) {
				const nodes: Binding['nodes'] = [],
					steps = new Set<number>();
				let valid = true;
				root.traverse((node) => {
					const step = node.userData.spatialSequenceStep;
					if (step === undefined) return;
					if (!Number.isSafeInteger(step) || step < 1 || step > this.value!.steps) {
						valid = false;
						return;
					}
					const visible =
						typeof node.userData[authoredVisibility] === 'boolean'
							? node.userData[authoredVisibility]
							: node.visible;
					node.userData[authoredVisibility] = visible;
					steps.add(step);
					nodes.push({ node, step, visible });
				});
				binding = { nodes, applied: -1, valid: valid && steps.size === this.value.steps };
				this.bindings.set(root, binding);
			}
			if (!binding.valid || binding.applied === this.value.step) continue;
			for (const entry of binding.nodes)
				entry.node.visible = entry.visible && entry.step <= this.value.step;
			binding.applied = this.value.step;
			changed = true;
		}
		const ready =
			available && current.size > 0 && [...current].every((root) => this.bindings.get(root)!.valid);
		if (ready !== this.value.ready) {
			this.value = { ...this.value, ready };
			this.changed(this.key, this.value);
		}
		return changed;
	}
	setStep(key: string, step: number): boolean {
		if (this.key !== key || !this.value?.ready || !Number.isFinite(step)) return false;
		step = Math.max(1, Math.min(this.value.steps, Math.round(step)));
		if (step !== this.value.step) {
			this.value = { ...this.value, step };
			this.changed(this.key, this.value);
		}
		return true;
	}
	reset() {
		for (const binding of this.bindings.values())
			for (const entry of binding.nodes) {
				entry.node.visible = entry.visible;
				delete entry.node.userData[authoredVisibility];
			}
		this.bindings.clear();
		this.key = undefined;
		this.value = undefined;
		this.changed(undefined, undefined);
	}
}
