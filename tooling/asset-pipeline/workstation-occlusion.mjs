import { BufferGeometry, Float32BufferAttribute, Vector3, DoubleSide, Ray } from 'three';
import { MeshBVH } from 'three-mesh-bvh';

// Sample short-range occlusion once in CAD space. It gives the recessed
// aluminium channels depth without screen-space passes or additional maps.
export function bakeOcclusion(instances, range = 60) {
	const groups = instances.flatMap((instance) => instance.groups);
	const vertices = [],
		indices = [];
	for (const { p, indices: triangles } of groups) {
		const base = vertices.length / 3;
		for (const coord of p) vertices.push(coord);
		for (const i of triangles) indices.push(i + base);
	}
	const mesh = new BufferGeometry();
	mesh.setAttribute('position', new Float32BufferAttribute(vertices, 3));
	mesh.setIndex(indices);
	const bvh = new MeshBVH(mesh);
	const dirs = Array.from({ length: 32 }, (_, i) => {
		const t = (i + 0.5) / 16 - 1,
			r = Math.sqrt(1 - t * t),
			a = i * 2.399963;
		return new Vector3(r * Math.cos(a), t, r * Math.sin(a));
	});
	const ray = new Ray(),
		normal = new Vector3();
	for (const group of groups) {
		if (group.uv) continue;
		const { p, n } = group;
		group.shade = new Float32Array(p.length / 3);
		for (let i = 0; i < p.length; i += 3) {
			normal.fromArray(n, i);
			ray.origin.fromArray(p, i).addScaledVector(normal, 0.25);
			let blocked = 0,
				total = 0;
			for (const dir of dirs) {
				const w = dir.dot(normal);
				if (w < 0.1) continue;
				total += w;
				ray.direction.copy(dir);
				const hit = bvh.raycastFirst(ray, DoubleSide, 0.05, range);
				if (hit) blocked += w * (1 - hit.distance / range);
			}
			group.shade[i / 3] = 1 - (0.8 * blocked) / (total || 1);
		}
	}
}
