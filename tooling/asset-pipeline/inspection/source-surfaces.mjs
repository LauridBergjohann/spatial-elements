import { Matrix4, Vector3 } from 'three';
import { hash } from '../showcase-io.mjs';

/** Offline-only topology extraction. Source fingerprints fail closed if an authored model changes. */
export function sourceSurfaces(document, frame, excluded = []) {
	const result = [];
	for (const node of document.getRoot().listNodes()) {
		if (excluded.includes(node.getName())) continue;
		const matrix = new Matrix4()
			.fromArray(frame)
			.multiply(new Matrix4().fromArray(node.getWorldMatrix()));
		for (const [primitiveIndex, primitive] of (node.getMesh()?.listPrimitives() ?? []).entries()) {
			const attribute = primitive.getAttribute('POSITION');
			const positions = Array.from({ length: attribute.getCount() }, (_, i) =>
				new Vector3().fromArray(attribute.getElement(i, [])).applyMatrix4(matrix).toArray()
			);
			const indices = Array.from(primitive.getIndices()?.getArray() ?? positions.map((_, i) => i));
			const parents = positions.map((_, i) => i);
			const find = (i) => {
				while (parents[i] !== i) {
					parents[i] = parents[parents[i]];
					i = parents[i];
				}
				return i;
			};
			const union = (a, b) => {
				parents[find(a)] = find(b);
			};
			const welded = new Map();
			positions.forEach((p, i) => {
				const key = p.map((v) => Math.round(v * 1e7)).join(',');
				if (welded.has(key)) union(i, welded.get(key));
				else welded.set(key, i);
			});
			for (let i = 0; i < indices.length; i += 3) {
				union(indices[i], indices[i + 1]);
				union(indices[i], indices[i + 2]);
			}
			const groups = new Map();
			for (let i = 0; i < indices.length; i += 3) {
				const key = find(indices[i]);
				if (!groups.has(key)) groups.set(key, []);
				const group = groups.get(key);
				for (let j = 0; j < 3; j++) group.push(...positions[indices[i + j]]);
			}
			for (const values of groups.values()) {
				const min = [Infinity, Infinity, Infinity],
					max = [-Infinity, -Infinity, -Infinity];
				values.forEach((v, i) => {
					const axis = i % 3;
					min[axis] = Math.min(min[axis], v);
					max[axis] = Math.max(max[axis], v);
				});
				result.push({
					node: node.getName(),
					primitive: primitiveIndex,
					material: primitive.getMaterial()?.getName(),
					fingerprint: hash(new Float32Array(values)).slice(0, 20),
					min,
					max,
					center: min.map((v, i) => (v + max[i]) / 2),
					triangles: values.length / 9,
					positions: values
				});
			}
		}
	}
	return result;
}
