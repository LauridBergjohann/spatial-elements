// Offline orthographic renders of reviewed inspection surfaces. Run from the
// repository root with the same product sources used by generate-wera.mjs.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import path from 'node:path';
import assert from 'node:assert/strict';
import { MeshoptDecoder } from 'meshoptimizer';
import { Color, Matrix4, Vector3 } from 'three';
import sharp from 'sharp';
import { createIO, hash } from '../showcase-io.mjs';
import { sourceSurfaces } from './source-surfaces.mjs';
import { inspectionThumbnail } from '../../../apps/website/src/lib/showcase/inspectionThumbnail.ts';
import { inspectionIds } from '../../../apps/website/src/lib/showcase/inspectionData.ts';

const root = 'apps/website/static';
const json = async (file) => JSON.parse(await readFile(file, 'utf8'));
const assets = await json('apps/website/src/lib/showcase/geometry-assets.json');
const io = await createIO();
const generated = new Set();
const size = 384;
const rgb = (hex) =>
	new Color(hex)
		.convertLinearToSRGB()
		.toArray()
		.map((c) => c * 255);

// Use one representative instance, without the cost of loading an assembly.
async function bricks(definition) {
	await MeshoptDecoder.ready;
	const bytes = gunzipSync(await readFile(root + definition.geometry.url));
	let offset = 4 + bytes.readUInt32LE(0);
	const { targets } = JSON.parse(bytes.subarray(4, offset));
	const entries = new Map();
	for (const entry of targets) {
		const vertices = bytes.subarray(offset, (offset += entry.vertexBytes));
		const indices = bytes.subarray(offset, (offset += entry.indexBytes));
		entries.set(entry.id, () => {
			const p = new Float32Array(3 * entry.vertices),
				index = new Uint32Array(entry.indices);
			MeshoptDecoder.decodeVertexBuffer(new Uint8Array(p.buffer), entry.vertices, 12, vertices);
			MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer), entry.indices, 4, indices);
			return Float32Array.from(
				{ length: 3 * index.length },
				(_, i) => p[3 * index[Math.floor(i / 3)] + (i % 3)]
			);
		});
	}
	return (row) => [{ positions: entries.get(row.targetIds[0])(), color: rgb(row.color.hex) }];
}

async function tools(id, frame) {
	const recipe = await json('tooling/asset-pipeline/inspection/' + id + '.json');
	const source = path.join(process.argv[2] ?? '../assets/products', recipe.source);
	assert.equal(hash(await readFile(source)), recipe.sourceSha256);
	const doc = await io.read(source);
	const colors = new Map();
	for (const mat of doc.getRoot().listMaterials()) {
		const name = mat.getName().toLowerCase();
		let color = new Color()
			.fromArray(mat.getBaseColorFactor())
			.convertLinearToSRGB()
			.toArray()
			.map((c) => c * 255);
		if (mat.getBaseColorTexture()) {
			const data = await sharp(mat.getBaseColorTexture().getImage())
				.resize(1, 1)
				.removeAlpha()
				.raw()
				.toBuffer();
			color = color.map((v, i) => (v * data[i]) / 255);
		}
		if (/black|schwarz/.test(name)) color = [40, 43, 47];
		if (/metal|stahl|chrom/.test(name)) color = [170, 177, 185];
		colors.set(mat.getName(), color);
	}
	const parts = new Map(
		sourceSurfaces(doc, frame).map((c) => [c.node + '/' + c.primitive + '/' + c.fingerprint, c])
	);
	const targets = new Map(
		recipe.targets.map((t) => [
			t.id,
			t.components.map((c) => {
				const part = parts.get(c.node + '/' + c.primitive + '/' + c.fingerprint);
				return { positions: part.positions, color: colors.get(part.material) ?? [150, 155, 160] };
			})
		])
	);
	return (row) => row.targetIds.flatMap((key) => targets.get(key));
}

// Wurm connections are measured regions on a shared housing. Keep that
// context and mark the actual terminal bank in a front elevation.
async function moduleView(pair) {
	const doc = await io.read(root + pair.high.url);
	const groups = [];
	for (const node of doc.getRoot().listNodes()) {
		const transform = new Matrix4()
			.fromArray(pair.assetToFrame)
			.multiply(new Matrix4().fromArray(node.getWorldMatrix()));
		for (const prim of node.getMesh()?.listPrimitives() ?? []) {
			const pos = prim.getAttribute('POSITION'),
				uv = prim.getAttribute('TEXCOORD_0');
			const image = prim.getMaterial()?.getBaseColorTexture()?.getImage();
			const map =
				image && (await sharp(image).removeAlpha().raw().toBuffer({ resolveWithObject: true }));
			const palette = new Map();
			const indices =
				prim.getIndices()?.getArray() ?? Array.from({ length: pos.getCount() }, (_, i) => i);
			const v = new Vector3();
			for (let i = 0; i < indices.length; i += 3) {
				let texel = 0;
				if (map && uv) {
					const [u, t] = uv.getElement(indices[i], []);
					const pixel = (v, n) => Math.min(n - 1, Math.max(0, Math.floor(v * n)));
					texel = (pixel(u, map.info.width) + pixel(t, map.info.height) * map.info.width) * 3;
				}
				if (!palette.has(texel))
					palette.set(texel, {
						positions: [],
						color: map ? [...map.data.subarray(texel, texel + 3)] : [180, 185, 190]
					});
				const { positions } = palette.get(texel);
				for (let j = i; j < i + 3; j++) {
					v.fromArray(pos.getElement(indices[j], [])).applyMatrix4(transform);
					positions.push(v.x, v.y, v.z);
				}
			}
			groups.push(...palette.values());
		}
	}
	return groups;
}

function render(groups, front) {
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

const svg = (content) =>
	Buffer.from(
		`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${content}</svg>`
	);
function accessory(id) {
	// These documented accessories have no selectable geometry.
	return svg(
		id === 'strip'
			? '<g transform="rotate(-32 192 192)"><rect x="18" y="146" rx="8" width="348" height="92" fill="#22252a"/><rect x="26" y="153" width="332" height="72" rx="6" fill="#42454a" stroke="#96999a" stroke-dasharray="6 6" stroke-width="4"/></g>'
			: '<g transform="rotate(-15 192 192)"><rect x="93" y="25" width="198" height="334" rx="32" fill="#181d21"/><rect x="105" y="33" width="174" height="305" rx="21" fill="#30363a" stroke="#91969a" stroke-width="4" stroke-dasharray="8 5"/><path d="M92 124V58Q92 20 126 20H258Q291 20 291 58V124L192 167Z" fill="#42484f" stroke="#14181d" stroke-width="7"/><path d="M96 204H288" stroke="#00996b" stroke-width="19"/></g>'
	);
}

for (const id of inspectionIds) {
	const { rows, definition } = await json(root + '/assets/inspection/' + id + '.json');
	const pair = assets.find((a) => a.spatialElementId === id)?.pair;
	const housing = id.startsWith('wurm-') && render(await moduleView(pair), true);
	const parts = housing
		? null
		: id.startsWith('brick-')
			? await bricks(definition)
			: await tools(id, pair.assetToFrame);
	for (const row of rows) {
		const file = root + inspectionThumbnail(id, row.id);
		if (generated.has(file)) continue;
		const raw = { width: size, height: size, channels: 4 };
		let image;
		if (housing) {
			const marks = row.targetIds.map((t) => {
				const {
					center,
					size: [w, h]
				} = definition.targets.find((target) => target.id === t).region;
				const [x, y] = housing.project(new Vector3(...center));
				const width = Math.max(24, w * housing.scale),
					height = Math.max(19, h * housing.scale);
				return `<rect x="${x - width / 2}" y="${y - height / 2}" width="${width}" height="${height}" rx="6" fill="#ffb02e" stroke="#522500" stroke-width="5"/>`;
			});
			image = sharp(
				await sharp(housing.buffer, { raw })
					.composite([{ input: svg(marks.join('')) }])
					.png()
					.toBuffer()
			);
		} else if (!row.targetIds.length) image = sharp(accessory(row.id));
		else image = sharp(render(parts(row), false).buffer, { raw });
		await mkdir(path.dirname(file), { recursive: true });
		await writeFile(
			file,
			await image.resize(112, 112).webp({ quality: 90, alphaQuality: 95 }).toBuffer()
		);
		generated.add(file);
	}
	console.log(id, generated.size);
}
