// Orthographic hidden-line drawings from the same model the reader can orbit.
// Rasterise at 2x and stroke depth/normal discontinuities, never triangle edges.
import { fileURLToPath } from 'node:url';
import { readFile, writeFile } from 'node:fs/promises';
import { Vector3 } from 'three';
import sharp from 'sharp';
import { createIO } from './showcase-io.mjs';

const root = new URL('../../apps/website/', import.meta.url);
const file = new URL('src/lib/showcase/photo-assets.json', root);
const id = 'item-workstation';
const catalog = JSON.parse(await readFile(file));
const entry = catalog.find((p) => p.productId === id);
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
const ink = '#193952',
	accent = '#096882';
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
			[240, 246, 249],
			[222, 238, 244],
			[190, 215, 226],
			[246, 218, 170],
			[126, 190, 202]
		];
	for (const primitive of parts) {
		const pos = primitive.getAttribute('POSITION'),
			index = primitive.getIndices().getArray(),
			mat = primitive.getMaterial().getName();
		const color = ['Anodised aluminium', 'Grooves', 'Polymer', 'Beech', 'Display'].indexOf(mat);
		const uv = mat === 'Grooves' ? primitive.getAttribute('TEXCOORD_0')?.getArray() : null;
		const pts = new Float32Array(pos.getCount() * 3);
		const box = (bounds[mat] ??= { x: Infinity, X: -Infinity, y: Infinity, Y: -Infinity });
		for (let i = 0; i < pos.getCount(); i++) {
			const [u, v, d] = project(a.fromArray(pos.getElement(i, [])));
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
			const light = 174 + Math.round(38 * n.z - 19 * n.y - 15 * n.x);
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
						if (uv) {
							const sample = (k) =>
								uv[2 * index[i] + k] * (1 - u - v) +
								uv[2 * index[i + 1] + k] * u +
								uv[2 * index[i + 2] + k] * v;
							const tx = sample(0),
								ty = sample(1);
							if (tx > 0.125 && Math.abs(((ty * 10 + (tx > 0.5 ? 0.5 : 0)) % 1) - 0.5) < 0.065)
								shade[at] -= 23;
						}
					}
				}
		}
	}
	const image = Buffer.alloc(w * w * 4);
	const offsets = [-2, 2, -2 * w, 2 * w];
	for (let i = 0; i < w * w; i++) {
		if (depth[i] === -Infinity) continue;
		const edge = offsets.some((j) => depth[i] - depth[i + j] > 15 || shade[i] - shade[i + j] > 32);
		const rgb = edge ? [24, 56, 78] : palette[fill[i]];
		for (let k = 0; k < 3; k++)
			image[4 * i + k] = Math.min(255, rgb[k] * (edge ? 1 : shade[i] / 220));
		image[4 * i + 3] = 255;
	}
	return { image, project, bounds };
}
function label(x, y, text, font = 31, align = 'middle', color = ink) {
	return `<text x="${x}" y="${y}" text-anchor="${align}" fill="${color}" font-family="Arial, sans-serif" font-weight="600" font-size="${font}">${text}</text>`;
}
function line(d, color = accent, width = 2) {
	return `<path d="${d}" stroke="${color}" stroke-width="${width}" fill="none"/>`;
}
function dim(a, b, base, target, text, vertical = false) {
	const h = base < target ? 1 : -1,
		center = (a + b) / 2;
	return (
		`<g transform="${vertical ? 'translate(0 1600) rotate(-90)' : ''}">` +
		line(
			`M${a} ${target} V${base - 12 * h} M${b} ${target} V${base - 12 * h} M${a} ${base} H${b}`
		) +
		line(`M${a - 8} ${base + 8}l16 -16 M${b - 8} ${base + 8}l16 -16`, accent, 4) +
		`<rect x="${center - 66}" y="${base - 22}" width="132" height="44" rx="8" fill="#f8fbfc"/>` +
		label(center, base + 11, text, 32, 'middle', accent) +
		'</g>'
	);
}
function note(project, point, u, v, text) {
	const [x, y] = project(new Vector3(...point)),
		left = u < x,
		dir = left ? 1 : -1;
	return (
		line(`M${x} ${y} L${u + dir * 215} ${v} H${u}`, accent, 3) +
		`<circle cx="${x}" cy="${y}" r="9" stroke="white" stroke-width="3" fill="${accent}"/>` +
		label(u, v - 16, text, 31, left ? 'start' : 'end', accent)
	);
}
function svg(content) {
	return Buffer.from(
		`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${w}" viewBox="0 0 1600 1600">${content}</svg>`
	);
}
const drawings = [];
for (const [i, config] of recipe.images.entries()) {
	const { image, project, bounds } = view(
		[
			[0, 0, 1],
			[0, 1, 0],
			[0.57, 0.46, 1]
		][i],
		[1050, 1210, 953][i]
	);
	const board = bounds.Beech;
	let notes = '';
	if (!i) {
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
	} else {
		notes =
			note(project, [-0.39, 0.26, 0.18], 76, 440, 'Display') +
			note(project, [0.43, 0.134, 0.015], 1520, 548, 'Tool panel') +
			note(project, [0.244, -0.278, -0.11], 1520, 1160, 'Lift column') +
			note(project, [-0.202, -0.1, 0.212], 76, 1200, 'Beech top');
	}
	const backdrop = svg(
		`<defs><pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M0 40 V0 H40" fill="none" stroke="#d7e5ea" stroke-width="1"/></pattern></defs>
 <rect width="1600" height="1600" fill="#f8fbfc"/><rect x="40" y="200" width="1520" height="1280" fill="url(#grid)"/>` +
			label(74, 76, 'ITEM    /    A1002006243', 26, 'start', accent) +
			label(71, 151, config.label, 62, 'start') +
			label(1526, 145, '0' + (i + 1) + '   /   03', 36, 'end', accent) +
			line('M72 196H1528 M72 1490H1528', '#87aebb') +
			label(72, 1555, 'Ergonomic workstation', 30, 'start') +
			label(
				1528,
				1555,
				i === 2 ? 'Assembly reference' : 'Model dimensions in mm',
				26,
				'end',
				accent
			)
	);
	const full = await sharp(backdrop)
		.composite([{ input: image, raw: { width: w, height: w, channels: 4 } }, { input: svg(notes) }])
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
