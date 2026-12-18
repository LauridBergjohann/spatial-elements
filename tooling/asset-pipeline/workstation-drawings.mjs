// Orthographic hidden-line drawings from the same model the reader can orbit.
// Rasterise at 2x and stroke depth/normal discontinuities, never triangle edges.
import { fileURLToPath } from 'node:url';
import { readFile, writeFile } from 'node:fs/promises';
import { Vector3 } from 'three';
import sharp from 'sharp';
import { createIO } from './showcase-io.mjs';

const root = new URL('../../apps/website/', import.meta.url);
const file = new URL('src/lib/showcase/photo-assets.json', root);
const id = process.argv[2] ?? 'item-workstation';
const catalog = JSON.parse(await readFile(file));
const entry = catalog.find((p) => p.productId === id) ?? { productId: id };
if (!catalog.includes(entry)) catalog.push(entry);
const dimensions = { 'item-assembly-table': [1600, 900, 800], 'item-shelving': [1200, 1800, 500] }[id];
const recipe = JSON.parse(
	await readFile(new URL('showcase-media.json', import.meta.url))
).products.find((p) => p.id === id);
const model = await (
	await createIO()
).read(fileURLToPath(new URL('static/assets/showcase/' + id + '/' + id + '-high.glb', root)));
const parts = model
	.getRoot()
	.listMeshes()
	.flatMap((mesh) => mesh.listPrimitives());
const size = 1600,
	scale = 2,
	w = size * scale;
const ink = '#151617',
	accent = '#202122';
function view(direction, zoom) {
	const z = new Vector3(...direction).normalize(),
		x = Math.abs(z.y) === 1 ? new Vector3(1, 0, 0) : new Vector3(z.z, 0, -z.x).normalize(),
		y = new Vector3().crossVectors(z, x);
	const project = (v) => [800 + zoom * x.dot(v), 845 - zoom * y.dot(v), zoom * z.dot(v)];
	const depth = new Float32Array(w * w).fill(-Infinity),
		shade = new Uint8Array(w * w),
		fill = new Uint8Array(w * w);
	const a = new Vector3(),
		b = new Vector3(),
		c = new Vector3(),
		n = new Vector3();
	const bounds = {},
		palette = [
			[224, 224, 222],
			[196, 196, 194],
			[143, 143, 141],
			[217, 180, 129],
			[85, 86, 87]
		];
	for (const primitive of parts) {
		const pos = primitive.getAttribute('POSITION'),
			index = primitive.getIndices().getArray(),
			mat = primitive.getMaterial().getName();
		const color = mat === 'Panels and pads' ? 2 : ['Anodised aluminium', 'Grooves', 'Polymer', 'Beech', 'Display'].indexOf(mat);
		const pts = new Float32Array(pos.getCount() * 3);
		const box = (bounds[mat] ??= { x: Infinity, X: -Infinity, y: Infinity, Y: -Infinity });
		for (let i = 0; i < pos.getCount(); i++) {
			a.fromArray(pos.getElement(i, []));
			// Furniture meshes are in metres, with their feet on y=0.
			if (dimensions) a.y -= dimensions[1] / 2000;
			const [u, v, d] = project(a);
			box.x = Math.min(box.x, u);
			box.X = Math.max(box.X, u);
			box.y = Math.min(box.y, v);
			box.Y = Math.max(box.Y, v);
			pts[i * 3] = u * scale;
			pts[i * 3 + 1] = v * scale;
			pts[i * 3 + 2] = d * scale;
		}
		for (let i = 0; i < index.length; i += 3) {
			a.fromArray(pts, 3 * index[i]);
			b.fromArray(pts, 3 * index[i + 1]);
			c.fromArray(pts, 3 * index[i + 2]);
			const l = Math.floor(Math.min(a.x, b.x, c.x)),
				r = Math.ceil(Math.max(a.x, b.x, c.x)),
				t = Math.floor(Math.min(a.y, b.y, c.y)),
				bottom = Math.ceil(Math.max(a.y, b.y, c.y));
			b.sub(a);
			c.sub(a);
			n.crossVectors(b, c);
			const det = n.z;
			if (Math.abs(det) < 1e-6) continue;
			n.normalize().multiplyScalar(Math.sign(det));
			const light = 153 + Math.round(61 * n.z - 27 * n.y - 22 * n.x);
			for (let j = t; j <= bottom; j++)
				for (let k = l; k <= r; k++) {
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
	const image = Buffer.alloc(w * w * 4);
	const offsets = [-3, 3, -3 * w, 3 * w];
	for (let i = 0; i < w * w; i++) {
		if (depth[i] === -Infinity) continue;
		const edge = offsets.some((j) => depth[i] - depth[i + j] > 11 || shade[i] - shade[i + j] > 32);
		const rgb = edge ? [25, 25, 25] : palette[fill[i]];
		for (let k = 0; k < 3; k++)
			image[4 * i + k] = Math.min(255, rgb[k] * (edge ? 1 : shade[i] / 220));
		image[4 * i + 3] = 255;
	}
	return { image, bounds };
}
function label(x, y, text, font = 31, align = 'middle', color = ink) {
	return `<text x="${x}" y="${y}" text-anchor="${align}" fill="${color}" font-family="Arial, sans-serif" font-weight="700" font-size="${font}">${text}</text>`;
}
function line(d, color = accent, width = 3.2) {
	return `<path d="${d}" stroke="${color}" stroke-width="${width}" fill="none"/>`;
}
function dim(a, b, base, target, text, vertical = false) {
	const h = base < target ? 1 : -1,
		center = (a + b) / 2;
	return (
		`<g transform="${vertical ? 'translate(0 1600) rotate(-90)' : ''}">` +
		line(
			`M${a} ${target} V${base - 12 * h} M${b} ${target} V${base - 12 * h} M${a} ${base} H${center - 65} M${center + 65} ${base} H${b}`
		) +
		line(`M${a - 8} ${base + 8}l16 -16 M${b - 8} ${base + 8}l16 -16`, accent, 4) +
		label(center, base + 13, text, 38, 'middle', accent) +
		'</g>'
	);
}
function svg(content) {
	return Buffer.from(
		`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${w}" viewBox="0 0 1600 1600">${content}</svg>`
	);
}
const drawings = [];
for (const [i, config] of recipe.images.entries()) {
	const { image, bounds } = view(
		[
			[0, 0, 1],
			[0, 1, 0],
			[0.57, 0.46, 1]
		][i],
		dimensions
			? [1000 / Math.max(dimensions[0], dimensions[1]), 1120 / dimensions[0], id === 'item-shelving' ? 0.53 : 0.62][i] * 1000
			: [1050, 1210, 953][i]
	);
	const board = bounds.Beech;
	let notes = '';
	if (dimensions) {
		const boxes = Object.values(bounds);
		const l = Math.min(...boxes.map(b => b.x)), r = Math.max(...boxes.map(b => b.X));
		const t = Math.min(...boxes.map(b => b.y)), b = Math.max(...boxes.map(b => b.Y));
		if (i < 2) {
			notes = dim(l, r, t - 110, t - 10, dimensions[0].toLocaleString('en-US')) +
				dim(size - b, size - t, r + 110, r + 10, dimensions[i + 1].toLocaleString('en-US'), true);
		}
	} else if (!i) {
		notes =
			dim(275, 1325, 254, 375, '2,262') +
			dim(1600 - 1366, 1600 - 324, 1420, 1336, '2,245', true) +
			dim(board.x, board.X, 1440, board.Y + 12, '1,500') +
			dim(1600 - 1366, 1600 - board.y, 160, board.x - 10, '930', true);
	} else if (i === 1) {
		notes =
			dim(195, 1405, 426, 562, '2,262') +
			dim(1600 - 1113, 1600 - 577, 1470, 1414, '1,002', true) +
			dim(board.x, board.X, 1250, board.Y + 10, '1,500') +
			dim(1600 - board.Y, 1600 - board.y, 158, board.x - 6, '750', true);
	}
	const full = await sharp(image, { raw: { width: w, height: w, channels: 4 } })
		.composite([{ input: svg(notes) }])
		.png()
		.toBuffer();
	const name = id + '-image-0' + (i + 1);
	async function output(width, suffix) {
		const src = '/assets/showcase/' + id + '/' + name + suffix + '.webp';
		const { size: bytes } = await sharp(full)
			.resize(width)
			.webp({ quality: 94, smartSubsample: true })
			.toFile(fileURLToPath(new URL('static' + src, root)));
		return { src, width, height: width, bytes };
	}
	drawings.push({
		id: name,
		label: config.label,
		alt: config.alt,
		role: 'gallery',
		fit: 'contain',
		...(await output(size, '')),
		small: await output(620, '-small')
	});
}
entry.images = drawings;
await writeFile(file, JSON.stringify(catalog, null, 2) + '\n');
