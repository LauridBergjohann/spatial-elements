import type { Object3D } from 'three';
import { restoreClonedOpacity } from './meshOpacity.js';
import type { SequenceTransition } from './SequenceTransitionPass.js';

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

type SequenceInput = Object3D | { root: Object3D; step: number; blend?: number };

interface Binding {
	nodes: { node: Object3D; step: number; visible: boolean }[];
	applied: number;
	blend: number;
	valid: boolean;
}
const authoredVisibility = '__spatialSequenceAuthoredVisibility';

/** Restore cloned instance visibility before measuring a new minimap's canonical frame. */
export function restoreModelSequenceVisibility(root: Object3D) {
	restoreClonedOpacity(root);
	root.traverse((node) => {
		if (typeof node.userData[authoredVisibility] !== 'boolean') return;
		node.visible = node.userData[authoredVisibility];
		delete node.userData[authoredVisibility];
	});
}

/** Owns endpoint visibility; renderers blend images without changing materials. */
export class ModelSequenceController {
	/** Exact presentation revisions from the latest sync, including restored releases. */
	readonly changedRoots = new Set<Object3D>();
	/** Visibility/picking changes only, excluding intermediate transition revisions. */
	readonly visibilityChangedRoots = new Set<Object3D>();
	// Reuse the index for Low, High and preview. Duplicate roots keep the last input.
	private readonly inputs = new Map<Object3D, SequenceInput>();
	private bindings = new Map<Object3D, Binding>();
	private endpointDepth = 0;
	private readonly endpointFrames: { nodes: Object3D[]; visible: boolean[] }[] = [];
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
	sync(roots: readonly SequenceInput[], available = true): boolean {
		this.changedRoots.clear();
		this.visibilityChangedRoots.clear();
		if (!this.value) return false;
		let changed = false;
		const current = this.inputs;
		for (const entry of roots) current.set('root' in entry ? entry.root : entry, entry);
		let ready = available && current.size > 0;
		for (const [root, binding] of this.bindings)
			if (!current.has(root)) {
				if (binding.blend > 0) { changed = true; this.changedRoots.add(root); }
				for (const entry of binding.nodes) {
					if (entry.node.visible !== entry.visible) { changed = true; this.changedRoots.add(root); this.visibilityChangedRoots.add(root); }
					entry.node.visible = entry.visible;
					delete entry.node.userData[authoredVisibility];
				}
				this.bindings.delete(root);
			}
		for (const [root, input] of current) {
			const step = 'root' in input ? Math.max(1, Math.min(this.value.steps, Math.round(input.step))) : this.value.step;
			const blend = 'root' in input ? Math.max(0, Math.min(1, input.blend ?? 1)) : 1;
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
				binding = { nodes, applied: -1, blend: -1, valid: valid && steps.size === this.value.steps };
				this.bindings.set(root, binding);
			}
			if (!binding.valid) { ready = false; continue; }
			if (binding.applied === step && binding.blend === blend) continue;
			// Intermediate wipe frames only update a uniform. Visibility changes at
			// an endpoint or a new step, never once per part per animation frame.
			if (binding.applied !== step || (binding.blend === 1) !== (blend === 1)) for (const entry of binding.nodes) {
				const visible = entry.visible && (entry.step <= step || blend < 1);
				if (entry.node.visible !== visible) this.visibilityChangedRoots.add(root);
				entry.node.visible = visible;
			}
			binding.applied = step;
			binding.blend = blend;
			this.changedRoots.add(root);
			changed = true;
		}
		current.clear();
		if (ready !== this.value.ready) {
			this.value = { ...this.value, ready };
			this.changed(this.key, this.value);
		}
		return changed;
	}
	/** The stored step can outlive the wipe. Only a drawn partial endpoint
	 * needs a different shadow from the complete product. */
	shadowStep(root: Object3D | undefined, complete: boolean) {
		const binding = root && this.bindings.get(root);
		if (complete || !binding?.valid || binding.blend <= 0 || binding.applied >= (this.value?.steps ?? 0)) return;
		return binding.applied;
	}
	transition(root?: Object3D, finishChanges = false): SequenceTransition | undefined {
		const binding = root && this.bindings.get(root);
		return binding?.valid && (finishChanges || binding.applied < (this.value?.steps ?? 0)) && binding.blend > 0 && binding.blend < 1
			? { progress: binding.blend } : undefined;
	}
	/** Borrow endpoint visibility for a draw, restoring it even after renderer failure. */
	withEndpoint<T>(roots: readonly Object3D[], complete: boolean, draw: () => T): T {
		// Reuse a tiny stack even for nested captures. Creating one restore object
		// per brick twice per frame made the assembly wipe a source of GC pressure.
		const restore = this.endpointFrames[this.endpointDepth++] ??= { nodes: [], visible: [] };
		let count = 0;
		try {
			for (const root of roots) {
				const binding = this.bindings.get(root);
				if (!binding?.valid) continue;
				for (const entry of binding.nodes) {
					const visible = entry.visible && (complete || entry.step <= binding.applied);
					if (entry.node.visible === visible) continue;
					restore.nodes[count] = entry.node; restore.visible[count++] = entry.node.visible;
					entry.node.visible = visible;
				}
			}
			return draw();
		} finally {
			for (let index = count - 1; index >= 0; index--) restore.nodes[index].visible = restore.visible[index];
			restore.nodes.length = restore.visible.length = 0;
			this.endpointDepth--;
		}
	}
	setStep(key: string, step: number): boolean {
		if (this.key !== key || !this.value?.ready || !Number.isFinite(step)) return false;
		return this.applyStep(step);
	}
	/** Central presentation target, also retained while a representation is loading.
	 * This is effective scene state, never the assembly section's remembered choice. */
	applyStep(step: number): boolean {
		if (!this.value || !Number.isFinite(step)) return false;
		step = Math.max(1, Math.min(this.value.steps, Math.round(step)));
		if (step !== this.value.step) {
			this.value = { ...this.value, step };
			this.changed(this.key, this.value);
		}
		return true;
	}
	/** Keep a partial build on its transferred detail instances. A navigation
	 * reset releases the controller before these nodes reach the complete table. */
	retainSteps(roots: readonly Object3D[]) {
		const state = this.value;
		if (!state || state.step === state.steps) return;
		const missing = roots.flatMap(root => this.bindings.get(root)?.nodes.filter(entry =>
			entry.visible && !entry.node.visible && entry.step > state.step) ?? []);
		if (!missing.length) return;
		return (progress: number) => {
			const through = state.step + Math.round((state.steps - state.step) * progress);
			for (const { node, step } of missing) node.visible = step <= through;
		};
	}

	reset() {
		this.changedRoots.clear();
		this.visibilityChangedRoots.clear();
		for (const binding of this.bindings.values()) {
			for (const entry of binding.nodes) {
				entry.node.visible = entry.visible;
				delete entry.node.userData[authoredVisibility];
			}
		}
		this.bindings.clear();
		this.key = undefined;
		this.value = undefined;
		this.changed(undefined, undefined);
	}
}
