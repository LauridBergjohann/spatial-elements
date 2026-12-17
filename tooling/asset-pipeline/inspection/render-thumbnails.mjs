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
import { render, size } from './rasterize.mjs';
import { inspectionThumbnail } from '../../../apps/website/src/lib/showcase/inspectionThumbnail.ts';
import { inspectionIds } from '../../../apps/website/src/lib/showcase/inspectionData.ts';

const root = 'apps/website/static';
const json = async (file) => JSON.parse(await readFile(file, 'utf8'));
const assets = await json('apps/website/src/lib/showcase/geometry-assets.json');
const io = await createIO();
const generated = new Set();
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
	if (id === 'item-workstation') continue; // Generated with the CAD source in convert-workstation.mjs.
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
