import { BufferGeometry, Matrix4, Mesh, Ray, type Object3D, type Raycaster } from 'three/webgpu';
import { MeshBVH } from 'three-mesh-bvh';

/** Local acceleration only. Never patches Mesh.prototype or the shared asset's geometry/index. */
export class InspectionRaycast {
	private readonly trees = new Map<BufferGeometry, { tree: MeshBVH; geometry: BufferGeometry }>();
	private readonly inverse = new Matrix4();
	private readonly localRay = new Ray();
	ready(mesh: Mesh) {
		return this.trees.has(mesh.geometry);
	}
	prepare(mesh: Mesh) {
		let entry = this.trees.get(mesh.geometry);
		if (!entry) {
			// Sharing read-only attributes avoids copying positions. The wrapper owns bounds,
			// groups and any index the BVH generates for a non-indexed source.
			const geometry = new BufferGeometry();
			for (const [name, attribute] of Object.entries(mesh.geometry.attributes))
				geometry.setAttribute(name, attribute);
			geometry.setIndex(mesh.geometry.index);
			geometry.groups = mesh.geometry.groups.map((group) => ({ ...group }));
			geometry.setDrawRange(mesh.geometry.drawRange.start, mesh.geometry.drawRange.count);
			entry = { geometry, tree: new MeshBVH(geometry, { indirect: true }) };
			this.trees.set(mesh.geometry, entry);
		}
		return entry;
	}
	distance(object: Object3D, raycaster: Raycaster): number | undefined {
		const mesh = object as Mesh;
		if (
			!mesh.isMesh ||
			'isSkinnedMesh' in mesh ||
			'isInstancedMesh' in mesh ||
			mesh.morphTargetInfluences?.length
		)
			return raycaster.intersectObject(object, false)[0]?.distance;
		this.inverse.copy(mesh.matrixWorld).invert();
		this.localRay.copy(raycaster.ray).applyMatrix4(this.inverse);
		const bounds = mesh.geometry.boundingBox;
		if (bounds && !this.localRay.intersectsBox(bounds)) return;
		const entry = this.prepare(mesh);
		const hit = entry.tree.raycastFirst(this.localRay, mesh.material);
		if (!hit) return;
		const distance = hit.point.applyMatrix4(mesh.matrixWorld).distanceTo(raycaster.ray.origin);
		return distance >= raycaster.near && distance <= raycaster.far ? distance : undefined;
	}
	clear() {
		for (const entry of this.trees.values()) entry.geometry.dispose();
		this.trees.clear();
	}
}
