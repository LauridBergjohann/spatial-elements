// Print plates from the exact per-part surfaces used for picking in the viewer.
import { unpackInspectionSurfaces } from '../../packages/core/dist/stage/inspectionGeometry.js';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Vector3, Box3 } from 'three';
import sharp from 'sharp';
import { rasterize } from './drawing-raster.mjs';

const root = 'apps/website/static/',
	file = root + 'assets/inspection/item-workstation';
const dir = 'tmp/pdfs/workstation/';
mkdirSync(dir, { recursive: true });
const { assemblySteps, frameRevision } = JSON.parse(readFileSync(file + '.json')).definition;
const geometry = await unpackInspectionSurfaces(gunzipSync(readFileSync(file + '.bin')));
if (geometry.frameRevision !== frameRevision || assemblySteps.length !== 35)
	throw Error('Review workstation sequence');
const targets = geometry.targets.map((t) => ({
	...t,
	step: assemblySteps.findIndex((ids) => ids.includes(t.id)) + 1
}));
const bin = {
	yellow: [253, 182, 40],
	blue: [49, 143, 214],
	red: [222, 61, 44],
	green: [20, 152, 91],
	grey: [107, 115, 117]
};
const palette = [
	[217, 223, 221],
	[226, 182, 124],
	[98, 113, 120],
	[25, 192, 154],
	...Object.values(bin)
];
// The small position key and enlarged drawing use the same physical coordinate frame.
const locations = [];
const vec = new Vector3();
async function plate(name, step, eye, width, height, detail = true, explode = false) {
	const z = new Vector3(...eye).normalize(),
		x = new Vector3(z.z, 0, -z.x).normalize(),
		y = new Vector3().crossVectors(z, x);
	const bounds = new Box3(),
		world = new Box3();
	const pieces = targets
		// For the last underside detail, remove the bench and bin rail in front of the cap.
		.filter((t) => t.step <= step && (!detail || step !== 35 || /^(divider|cap|panel|board)-/.test(t.id)))
		.map(({ step: at, id, positions, indices }) => {
			const active = detail && step === at,
				pts = new Float32Array(positions.length);
			const family = id.split('-')[0];
			const base = Object.hasOwn(bin, family)
				? 4 + Object.keys(bin).indexOf(family)
				: family === 'top'
					? 1
					: ['monitor', 'handles', 'hook', 'round', 'cap'].includes(family)
						? 2
						: 0;
			// Pull the accessory groups apart along their mounting axes.
			const shift =
				!explode || at === 0
					? [0, 0, 0]
					: at === 26
						? [-0.12, -0.19, 0.07]
						: at === 27
							? [-0.28, 0, 0.03]
							: at === 32
								? [0, 0.22, 0]
								: at === 25 || [29, 30, 31, 33, 34].includes(at)
									? [0.22, 0, 0.02]
									: [5, 6, 14].includes(at)
										? [-0.14, 0, 0.12]
										: at <= 4 || at === 13
											? [0, 0.09, 0.04]
											: [7, 8, 9, 10, 11, 12].includes(at)
												? [0, -0.015, 0.26]
												: [0, 0.09, 0.27];
			for (let i = 0; i < positions.length; i += 3) {
				vec.fromArray(positions, i);
				if (active) world.expandByPoint(vec);
				vec.x += shift[0];
				vec.y += shift[1];
				vec.z += shift[2];
				pts[i] = vec.dot(x);
				pts[i + 1] = -vec.dot(y);
				pts[i + 2] = vec.dot(z);
				if (active || !detail) bounds.expandByPoint(vec.fromArray(pts, i));
			}
			return { pts, indices, color: active ? 3 : base, active };
		});
	if (detail) locations.push(world.getCenter(new Vector3()).toArray());
	const c = bounds.getCenter(new Vector3()),
		size = bounds.getSize(new Vector3());
	const zoom =
		Math.min(width / Math.max(0.115, size.x), height / Math.max(0.085, size.y)) *
		(detail ? 0.67 : 0.95);
	const w = width,
		h = height;
	const layers = () => [
		new Float32Array(w * h).fill(-Infinity),
		new Uint8Array(w * h),
		new Uint8Array(w * h)
	];
	const shown = layers(),
		highlight = layers();
	for (const { pts, indices, color, active } of pieces) {
		for (let i = 0; i < pts.length; i += 3) {
			pts[i] = w / 2 + (pts[i] - c.x) * zoom;
			pts[i + 1] = h / 2 + (pts[i + 1] - c.y) * zoom;
			pts[i + 2] *= zoom;
		}
		rasterize(pts, indices, color, w, h, ...shown);
		if (active) rasterize(pts, indices, color, w, h, ...highlight);
	}
	const pixels = Buffer.alloc(w * h * 4),
		neighbors = [-2, 2, -2 * w, 2 * w];
	let marks = 0;
	for (let i = 0; i < w * h; i++) {
		if (shown[0][i] === -Infinity) continue;
		const on = highlight[0][i] !== -Infinity;
		if (on) marks++;
		const hidden = on && shown[0][i] > highlight[0][i] + 1;
		const [depth, shade, fill] = on ? highlight : shown;
		const edge = neighbors.some((j) => depth[i] - depth[i + j] > 8 || shade[i] - shade[i + j] > 36);
		const rgb = edge ? (on ? [1, 73, 61] : [38, 48, 50]) : palette[fill[i]];
		for (let k = 0; k < 3; k++) {
			let v = edge ? rgb[k] : Math.min(255, (rgb[k] * shade[i]) / 215);
			if (detail && !on) v = 255 - (255 - v) * 0.68;
			if (hidden) v = v * 0.72 + 65;
			pixels[4 * i + k] = v;
		}
		pixels[4 * i + 3] = 255;
	}
	if (detail && !marks) throw Error('Missing part ' + step);
	await sharp(pixels, { raw: { width: w, height: h, channels: 4 } })
		.resize(w / 2)
		.png()
		.toFile(dir + name + '.png');
}
await sharp(root + 'spatial-elements-logo.svg', { density: 144 })
	.resize(184)
	.png()
	.toFile(dir + 'logo.png');
for (let i = 1; i <= 3; i++)
	await sharp(root + 'assets/showcase/item-workstation/item-workstation-image-0' + i + '.webp')
		.trim()
		.png()
		.toFile(dir + 'view' + i + '.png');
await plate('base', 0, [0.48, 0.29, 1], 2400, 2400, false);
await plate('groups', 35, [0.55, 0.44, 1], 2800, 2800, false, true);
for (let i = 1; i <= 35; i++) {
	const eye =
		{
			1: [-0.55, 0.28, 1],
			3: [-0.2, 0.22, 1],
			13: [0.4, 0.15, -1],
			25: [0.3, 0.28, 1],
			26: [-0.32, -0.28, 1],
			27: [-1, 0.38, 0.42],
			32: [0.5, 0.1, 1],
			35: [0.52, -0.65, 1]
		}[i] ?? (i >= 29 ? [-0.3, 0.24, 1] : [0.34, 0.3, 1]);
	await plate('step' + i, i, eye, 2000, 1440);
}
writeFileSync(dir + 'locations.json', JSON.stringify(locations));
