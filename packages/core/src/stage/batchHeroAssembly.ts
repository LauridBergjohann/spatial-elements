import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Only the detail instance needs individual step nodes. Join the hero's static
 * opaque step meshes by shared material, retaining every index and attribute.
 * The asset cache continues to own the original, unmerged geometry.
 */
export function batchHeroAssembly(root: THREE.Object3D) {
	const groups = new Map<THREE.Material, THREE.Mesh[]>();
	const identity = new THREE.Matrix4();
	for (const step of root.children) {
		if (!Number.isInteger(step.userData.spatialSequenceStep)) continue;
		step.traverseVisible((mesh) => {
			if (
				!(mesh instanceof THREE.Mesh) ||
				mesh.type !== 'Mesh' ||
				mesh.children.length ||
				mesh instanceof THREE.InstancedMesh ||
				mesh instanceof THREE.SkinnedMesh ||
				mesh.morphTargetInfluences ||
				Array.isArray(mesh.material) ||
				mesh.material.transparent ||
				mesh.geometry.groups.length ||
				mesh.geometry.drawRange.count !== Infinity
			)
				return;
			// Only combine vertices already expressed in the common assembly frame.
			for (let node: THREE.Object3D | null = mesh; node && node !== root; node = node.parent) {
				if (node.matrixAutoUpdate) node.updateMatrix();
				if (!node.matrix.equals(identity) || node.renderOrder) return;
			}
			const group = groups.get(mesh.material) ?? [];
			group.push(mesh);
			groups.set(mesh.material, group);
		});
	}
	const owned: THREE.BufferGeometry[] = [];
	for (const meshes of groups.values()) {
		if (meshes.length < 2) continue;
		const geometries = meshes.map((mesh) => mesh.geometry);
		const signature = (geometry: THREE.BufferGeometry) =>
			JSON.stringify([
				!!geometry.index,
				...Object.keys(geometry.attributes)
					.sort()
					.map((key) => {
						const a = geometry.attributes[key];
						return [key, a.array.constructor.name, a.itemSize, a.normalized];
					})
			]);
		const layout = signature(geometries[0]);
		if (geometries.some((geometry) => signature(geometry) !== layout)) continue;
		const combined = mergeGeometries(geometries);
		if (!combined) continue;
		// GLTFLoader already supplied bounds in this common local frame.
		// Avoid rescanning millions of positions on the first full-detail draw.
		if (geometries.every(geometry => geometry.boundingBox)) {
			const bounds = combined.boundingBox = new THREE.Box3();
			for (const geometry of geometries) bounds.union(geometry.boundingBox!);
			combined.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
		}
		owned.push(combined);
		meshes[0].geometry = combined;
		for (const mesh of meshes.slice(1)) mesh.removeFromParent();
	}
	return owned;
}
