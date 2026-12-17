import { Vector3 } from 'three';

export const size = 384;
export function render(groups, front, size = 384) {
	const min = new Vector3(Infinity, Infinity, Infinity),
		max = min.clone().negate(),
		v = new Vector3();
	for (const { positions: p } of groups)
		for (let i = 0; i < p.length; i += 3) {
			v.fromArray(p, i);
			min.min(v);
			max.max(v);
		}
	const dims = max.clone().sub(min).toArray();
	const [long, mid, short] = [0, 1, 2].sort((a, b) => dims[b] - dims[a]);
	const axes = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
	const z = front
		? axes[2]
		: axes[short]
				.clone()
				.addScaledVector(axes[mid], 0.84)
				.addScaledVector(axes[long], 0.48)
				.normalize();
	const x = front
		? axes[0]
		: axes[long]
				.clone()
				.addScaledVector(z, -z.dot(axes[long]))
				.normalize()
				.applyAxisAngle(z, dims[long] > 2 * dims[mid] ? -0.73 : -0.48);
	const y = new Vector3().crossVectors(z, x);
	const center = min.clone().lerp(max, 0.5);
	const scale =
		(size * 0.92) /
		Math.max(
			...[x, y].map((axis) => dims.reduce((s, n, i) => s + n * Math.abs(axis.getComponent(i)), 0))
		);
	const coord = (a, v) => (v.dot(a) - center.dot(a)) * scale;
	const project = (point) => [size / 2 + coord(x, point), size / 2 - coord(y, point)];
	const buffer = Buffer.alloc(size * size * 4),
		depth = new Float32Array(size * size).fill(-Infinity);
	const [a, b, c] = Array.from({ length: 3 }, () => new Vector3());
	const point = (p, i, out) => {
		v.fromArray(p, i);
		out.set(size / 2 + coord(x, v), size / 2 - coord(y, v), coord(z, v));
	};
	for (const { positions: p, color } of groups)
		for (let i = 0; i < p.length; i += 9) {
			point(p, i, a);
			point(p, i + 3, b);
			point(p, i + 6, c);
			const left = Math.floor(Math.min(a.x, b.x, c.x)),
				right = Math.ceil(Math.max(a.x, b.x, c.x));
			const top = Math.floor(Math.min(a.y, b.y, c.y)),
				bottom = Math.ceil(Math.max(a.y, b.y, c.y));
			b.sub(a);
			c.sub(a);
			const normal = v.crossVectors(b, c),
				det = normal.z;
			if (Math.abs(det) < 1e-8) continue;
			normal.normalize().multiplyScalar(Math.sign(det));
			const light =
				0.52 + 0.57 * Math.max(0, normal.dot(key)) + 0.22 * Math.max(0, normal.dot(fill));
			const shine = 64 * Math.max(0, normal.dot(specular)) ** 12 + 18 * (1 - normal.z) ** 3;
			const [r, g, blue] = color.map((n) => Math.min(255, Math.max(16, n) * light + shine));
			for (let row = top; row < bottom; row++)
				for (let col = left; col < right; col++) {
					const dx = col + 0.5 - a.x,
						dy = row + 0.5 - a.y;
					const u = (dx * c.y - dy * c.x) / det,
						w = (dy * b.x - dx * b.y) / det;
					if (u < 0 || w < 0 || u + w > 1) continue;
					const d = a.z + u * b.z + w * c.z,
						k = row * size + col;
					if (depth[k] >= d) continue;
					depth[k] = d;
					buffer[4 * k] = r;
					buffer[4 * k + 1] = g;
					buffer[4 * k + 2] = blue;
					buffer[4 * k + 3] = 255;
				}
		}
	// Local contact shading and a fine silhouette rim on pale parts.
	for (let k = size; k < depth.length - size; k++)
		if (Number.isFinite(depth[k])) {
			let f = 1;
			for (const j of [-3, 3, -3 * size, 3 * size, -9, 9, -9 * size, 9 * size]) {
				if (depth[k + j] === -Infinity) f *= 0.94;
				else if (depth[k + j] > depth[k] + Math.min(12, Math.abs(j) / size + 5)) f *= 0.89;
			}
			for (let i = 0; i < 3; i++) buffer[4 * k + i] *= f;
		}
	return { buffer, project, scale };
}
const key = new Vector3(-0.4, -0.68, 0.7).normalize(),
	fill = new Vector3(0.9, 0.2, 0.3).normalize(),
	specular = new Vector3(-0.23, -0.4, 0.85).normalize();
