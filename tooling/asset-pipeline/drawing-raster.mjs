import { Vector3 } from 'three';

// Depth and face lighting in projected coordinates. Cropped views can extend
// beyond all four edges. Never wrap an off-page sample into the next row.
export function rasterize(pts, index, color, w, height, depth, shade, fill) {
	const a = new Vector3(),
		b = new Vector3(),
		c = new Vector3(),
		n = new Vector3();
	for (let i = 0; i < index.length; i += 3) {
		a.fromArray(pts, 3 * index[i]);
		b.fromArray(pts, 3 * index[i + 1]);
		c.fromArray(pts, 3 * index[i + 2]);
		const l = Math.floor(Math.min(a.x, b.x, c.x)),
			r = Math.ceil(Math.max(a.x, b.x, c.x)),
			t = Math.floor(Math.min(a.y, b.y, c.y)),
			bottom = Math.ceil(Math.max(a.y, b.y, c.y));
		if (r < 0 || l >= w || t >= height || bottom < 0) continue;
		b.sub(a);
		c.sub(a);
		n.crossVectors(b, c);
		const det = n.z;
		if (Math.abs(det) < 1e-6) continue;
		n.normalize().multiplyScalar(Math.sign(det));
		const light = 153 + Math.round(61 * n.z - 27 * n.y - 22 * n.x);
		for (let j = Math.max(0, t); j <= Math.min(height - 1, bottom); j++)
			for (let k = Math.max(0, l); k <= Math.min(w - 1, r); k++) {
				const dx = k + 0.5 - a.x,
					dy = j + 0.5 - a.y,
					u = (dx * c.y - dy * c.x) / det,
					v = (b.x * dy - b.y * dx) / det;
				if (u < 0 || v < 0 || u + v > 1) continue;
				const at = j * w + k,
					d = a.z + u * b.z + v * c.z;
				if (d > depth[at]) {
					depth[at] = d;
					shade[at] = light;
					fill[at] = Math.max(0, color);
				}
			}
	}
}
