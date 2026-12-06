import type { Material, Mesh, Object3D } from 'three';

type Materials = Material | Material[];
interface OpacityState {
	rest: Materials;
	fade?: Materials;
	factors: Map<string, number>;
}
const states = new WeakMap<Mesh, OpacityState>();
const originals = new WeakMap<Material, Material>();
const list = (materials: Materials) => Array.isArray(materials) ? materials : [materials];

/** Independent presentation fades multiply without modifying shared authored materials.
 * Stable opaque/transparent material identities avoid rebuilding GPU pipelines per frame. */
export function setMeshOpacity(mesh: Mesh, channel: string, opacity: number) {
	let state = states.get(mesh);
	if (!state) {
		if (opacity === 1) return;
		state = { rest: mesh.material, factors: new Map() };
		states.set(mesh, state);
	}
	state.factors.set(channel, Math.max(0, Math.min(1, opacity)));
	apply(mesh, state);
}

function apply(mesh: Mesh, state: OpacityState) {
	const opacity = [...state.factors.values()].reduce((a, b) => a * b, 1);
	if (opacity === 1) { mesh.material = state.rest; return; }
	if (!state.fade) {
		const clone = (material: Material) => {
			const fade = material.clone();
			fade.transparent = true;
			fade.depthWrite = false;
			originals.set(fade, material);
			return fade;
		};
		state.fade = Array.isArray(state.rest) ? state.rest.map(clone) : clone(state.rest);
	}
	const rest = list(state.rest);
	list(state.fade).forEach((material, index) => { material.opacity = rest[index].opacity * opacity; });
	mesh.material = state.fade;
}

/** Release a channel, or all channels when the mesh itself is being disposed. */
export function releaseMeshOpacity(mesh: Mesh, channel?: string) {
	const state = states.get(mesh);
	if (!state) return;
	if (channel) state.factors.delete(channel);
	else state.factors.clear();
	apply(mesh, state);
	if (!state.factors.size) {
		if (state.fade) for (const material of list(state.fade)) material.dispose();
		states.delete(mesh);
	}
}

/** Object3D.clone shares materials; new representations must start from authored opacity. */
export function restoreClonedOpacity(root: Object3D) {
	root.traverse(node => {
		const mesh = node as Mesh;
		if (!mesh.isMesh) return;
		const original = (material: Material) => originals.get(material) ?? material;
		mesh.material = Array.isArray(mesh.material) ? mesh.material.map(original) : original(mesh.material);
	});
}
