// Generate a row of floor decals from the actual high-LOD meshes. The light
// and occlusion integrals are evaluated here, never in the frame loop.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco from 'draco3dgltf';
import { Matrix4, Vector3 } from 'three';

const root = new URL('../../apps/website/', import.meta.url);
const assets = JSON.parse(await readFile(new URL('src/lib/showcase/geometry-assets.json', root)));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
	'draco3d.decoder': await draco.createDecoderModule()
});
const tiles = [
	['item-shelving', 0.39],
	['item-assembly-table', -0.39],
	['item-impact-protector', 0.8],
	['item-workstation', 0]
];
const n = 896,
	size = 2.6,
	offsetX = 0.12,
	offsetZ = -0.0625,
	pixels = n / size;
const atlas = Buffer.alloc(n * n * tiles.length * 4);
const samples = 196;
const near = new Uint8Array(n * n),
	ambient = new Float32Array(n * n),
	direct = new Float32Array(n * n);
async function bake([id, yaw], tile) {
	const { pair } = assets.find((a) => a.spatialElementId === id);
	const doc = await io.read(fileURLToPath(new URL('static' + pair.high.url, root)));
	const positions = [],
		indices = [];
	const frame = new Matrix4().fromArray(pair.assetToFrame),
		point = new Vector3();
	doc
		.getRoot()
		.listScenes()[0]
		.traverse((node) => {
			// Only the preassembled frame stays in place through the entire guide.
			if (node.getExtras().spatialSequenceStep > 1) return;
			const transform = frame.clone().multiply(new Matrix4().fromArray(node.getWorldMatrix()));
			for (const p of node.getMesh()?.listPrimitives() ?? []) {
				const vs = p.getAttribute('POSITION'),
					offset = positions.length / 3,
					values = [];
				for (let i = 0; i < vs.getCount(); i++) {
					point.fromArray(vs.getElement(i, values)).applyMatrix4(transform);
					positions.push(point.x, Math.max(0, point.y - pair.bounds.min[1]), point.z);
				}
				for (const i of p.getIndices().getArray()) indices.push(i + offset);
			}
		});
	const x = new Float32Array(positions.length / 3),
		z = new Float32Array(x.length),
		h = new Float32Array(x.length);
	const s = Math.sin(yaw),
		c = Math.cos(yaw);
	const local = (u, v) => [u * c - v * s, u * s + v * c];
	const [cx, cz] = local(offsetX, offsetZ);
	// Rasterize one parallel projection at a time. Max coverage prevents
	// stacked shelves and hidden triangles from darkening each other.
	function project(dx, dz, ao) {
		near.fill(0);
		const length = Math.hypot(dx, 1, dz);
		for (let i = 0; i < x.length; i++) {
			const y = positions[i * 3 + 1];
			x[i] = (positions[i * 3] + dx * y - cx) * pixels + n / 2;
			z[i] = (positions[i * 3 + 2] + dz * y - cz) * pixels + n / 2;
			h[i] = ao ? 255 / (1 + Math.pow((length * y) / 0.28, 1.35)) : 255;
		}
		for (let i = 0; i < indices.length; i += 3) {
			const a = indices[i],
				b = indices[i + 1],
				d = indices[i + 2];
			const ax = x[a],
				az = z[a],
				bx = x[b],
				bz = z[b],
				dx = x[d],
				dz = z[d];
			const from = Math.max(0, Math.ceil(Math.min(az, bz, dz))),
				to = Math.min(n - 1, Math.floor(Math.max(az, bz, dz)));
			const intensity = Math.round((h[a] + h[b] + h[d]) / 3);
			if (!intensity || from > to) continue;
			for (let j = from; j <= to; j++) {
				const ab = az > j !== bz > j,
					ad = az > j !== dz > j;
				if (!ab && !ad) continue;
				const left = ab
					? ax + ((bx - ax) * (j - az)) / (bz - az)
					: ax + ((dx - ax) * (j - az)) / (dz - az);
				const right =
					ab && ad
						? ax + ((dx - ax) * (j - az)) / (dz - az)
						: bx + ((dx - bx) * (j - bz)) / (dz - bz);
				const end = Math.min(n - 1, Math.floor(Math.max(left, right))) + j * n;
				for (let k = Math.max(0, Math.ceil(Math.min(left, right))) + j * n; k <= end; k++)
					if (near[k] < intensity) near[k] = intensity;
			}
		}
		const buffer = ao ? ambient : direct;
		for (let k = 0; k < near.length; k++) buffer[k] += near[k] / (samples * 255);
	}
	ambient.fill(0);
	direct.fill(0);
	for (let i = 0; i < samples; i++) {
		const angle = i * 2.39996323,
			r = Math.sqrt((i + 0.5) / samples);
		const u = r * Math.cos(angle),
			v = r * Math.sin(angle);
		project(...local(0.245 + 0.19 * u, -0.1275 + 0.14 * v), false);
		const spread = 1 / Math.sqrt(1 - r * r);
		project(u * spread, v * spread, true);
	}
	const alpha = Buffer.alloc(n * n);
	for (let i = 0; i < alpha.length; i++) {
		const u = i % n,
			v = Math.floor(i / n);
		const fade = Math.min(1, Math.min(u, n - 1 - u, v, n - 1 - v) / 48);
		alpha[i] = Math.round(255 * fade * (1 - (1 - 0.39 * direct[i]) * (1 - 0.83 * ambient[i])));
	}
	const result = await sharp(alpha, { raw: { width: n, height: n, channels: 1 } })
		.blur(1.05)
		.greyscale()
		.raw()
		.toBuffer();
	for (let i = 0; i < result.length; i++)
		atlas[(Math.floor(i / n) * tiles.length * n + tile * n + (i % n)) * 4 + 3] = result[i];
	console.log(id, indices.length / 3, 'triangles');
}
for (const [index, tile] of tiles.entries()) await bake(tile, index);
const texture = await sharp(atlas, { raw: { width: tiles.length * n, height: n, channels: 4 } })
	.webp({ lossless: true })
	.toBuffer();
// The projection origin and tile order are part of the texture's coordinate
// system. A previous bake must never be reused at a new origin.
const revision = createHash('sha256').update(texture).digest('hex').slice(0, 16);
const manifest = {
	revision,
	size,
	offsetX,
	offsetZ,
	tiles: Object.fromEntries(tiles.map(([id, yaw], index) => [id, { index, yaw }]))
};
await writeFile(new URL('static/assets/showcase/hero/assembly-shadows.webp', root), texture);
await writeFile(
	new URL('src/lib/showcase/assembly-shadows.json', root),
	JSON.stringify(manifest, null, 2) + '\n'
);
