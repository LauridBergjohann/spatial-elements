import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import * as T from 'three';
import sharp from 'sharp';
import { bakeOcclusion } from './workstation-occlusion.mjs';
import { compactPrimitive } from '@gltf-transform/functions';
import { aluminium, anodise, channelOcclusion } from './industrial-finishes.mjs';

function attribute(doc, type, data) {
	return doc
		.createAccessor()
		.setBuffer(doc.getRoot().listBuffers()[0])
		.setType(type)
		.setArray(data);
}
function surface(doc, primitive, positions, normals, indices, uv) {
	for (const name of primitive.listSemantics()) primitive.setAttribute(name, null);
	primitive.setIndices(attribute(doc, 'SCALAR', Uint32Array.from(indices)));
	primitive.setAttribute('POSITION', attribute(doc, 'VEC3', Float32Array.from(positions)));
	primitive.setAttribute('NORMAL', attribute(doc, 'VEC3', Float32Array.from(normals)));
	if (uv) primitive.setAttribute('TEXCOORD_0', attribute(doc, 'VEC2', Float32Array.from(uv)));
}

// The source decal was a box 44 microns above the metal. Print it on the
// existing chest triangles, sharing the exact same edges as the side panels.
async function printBadge(doc, node, body, badge) {
	const matrix = new T.Matrix4().fromArray(node.getWorldMatrix());
	const points = body.getAttribute('POSITION'),
		normals = body.getAttribute('NORMAL');
	const indices = body.getIndices().getArray(),
		keep = [],
		pos = [],
		normal = [],
		uv = [];
	const corners = new Map();
	for (let i = 0; i < points.getCount(); i++) {
		const { x, y, z } = new T.Vector3(...points.getElement(i, []))
			.applyMatrix4(matrix)
			.multiplyScalar(1000);
		if (
			Math.abs(z + 3.5) < 0.001 &&
			Math.abs(Math.abs(x + 11.188) - 16) < 0.001 &&
			Math.abs(Math.abs(y - 105) - 50) < 0.001
		)
			corners.set(i, [x < 0 ? 0 : 1, y > 105 ? 0 : 1]);
	}
	for (let i = 0; i < indices.length; i += 3) {
		const tri = indices.subarray(i, i + 3);
		if (!tri.every((j) => corners.has(j))) {
			keep.push(...tri);
			continue;
		}
		for (const j of tri) {
			pos.push(...points.getElement(j, []));
			normal.push(...normals.getElement(j, []));
			uv.push(...corners.get(j));
		}
	}
	assert.equal(pos.length, 18);
	body.setIndices(attribute(doc, 'SCALAR', new Uint32Array(keep)));
	compactPrimitive(body);
	surface(doc, badge, pos, normal, [0, 1, 2, 3, 4, 5], uv);
	const material = anodise(badge.getMaterial(), true);
	const ink = material.getBaseColorTexture();
	ink
		.setImage(
			await sharp(ink.getImage())
				.resize(248, 248)
				.extend({ left: 4, right: 4, top: 100, bottom: 452, background: '#' + aluminium.hex })
				.png()
				.toBuffer()
		)
		.setMimeType('image/png');
}

// The CAD has actual slots and cut faces. Give the saw cut a fine, shallow
// directional relief in millimetre space. A greyscale height map cannot be
// sampled as a tangent-space normal (it tips both axes in the same direction).
async function finishExtrusion(doc) {
	const node = doc
		.getRoot()
		.listNodes()
		.find((n) => n.getMesh());
	const world = new T.Matrix4().fromArray(node.getWorldMatrix());
	for (const primitive of node.getMesh().listPrimitives()) {
		const mat = anodise(primitive.getMaterial());
		const cut = mat.getName() === 'Profil_Kante.002';
		const positions = primitive.getAttribute('POSITION');
		const uv = [],
			color = [];
		for (let i = 0; i < positions.getCount(); i++) {
			const v = new T.Vector3(...positions.getElement(i, []))
				.applyMatrix4(world)
				.multiplyScalar(1000);
			const x = v.x,
				y = v.y - 20.2;
			if (cut) {
				uv.push(0.5 + x / 41, 0.5 + y / 41);
			} else {
				// Bake the reduced skylight inside the extrusion, also used by
				// the rack and table. Keep the outer radii fully reflective.
				const open = T.MathUtils.smoothstep(Math.max(Math.abs(x), Math.abs(y)), 7, 19.5);
				const k = 1 - channelOcclusion * 0.76 * (1 - open);
				color.push(k, k, k);
				uv.push(0.5 + (x + y) / 82, 0.5 + v.z / 101);
			}
		}
		primitive.setAttribute('TEXCOORD_0', attribute(doc, 'VEC2', new Float32Array(uv)));
		if (cut) {
			mat
				.setBaseColorTexture(null)
				.setBaseColorFactor([0.63, 0.64, 0.65, 1])
				.setMetallicFactor(0.88)
				.setRoughnessFactor(0.37);
		} else {
			primitive.setAttribute('COLOR_0', attribute(doc, 'VEC3', new Float32Array(color)));
		}
		const width = cut ? 384 : 512,
			height = cut ? 384 : 32;
		const pixels = Buffer.alloc(width * height * 3);
		let seed = 8723;
		const grain = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5;
		const marks = Float32Array.from({ length: 1024 }, grain);
		for (let j = 0; j < height; j++)
			for (let i = 0; i < width; i++) {
				const u = cut ? i + 0.62 * j + j * j * 0.00015 : i;
				const row = Math.floor(u);
				const slope = T.MathUtils.lerp(marks[row], marks[row + 1], u - row) + 0.075 * grain();
				const dx = 0.4 * slope,
					dy = cut ? dx * (0.62 + 0.0003 * j) : 0;
				const scale = 127.5 / Math.hypot(dx, dy, 1);
				const k = 3 * (j * width + i);
				pixels[k] = Math.round(127.5 + dx * scale);
				pixels[k + 1] = Math.round(127.5 + dy * scale);
				pixels[k + 2] = Math.round(127.5 + scale);
			}
		const map = await sharp(pixels, { raw: { width, height, channels: 3 } })
			.png()
			.toBuffer();
		mat
			.setNormalTexture(
				doc
					.createTexture(cut ? 'Sawn' : 'Satin')
					.setImage(map)
					.setMimeType('image/png')
			)
			.setNormalScale(cut ? 0.28 : 0.08);
	}
}

export async function finishProfiles(doc, id) {
	if (id === 'item-profile') return finishExtrusion(doc);
	if (id === 'item-end-cap' || id === 'item-impact-protector') {
		for (const mat of doc.getRoot().listMaterials()) {
			// Moulded plastic and safety paint over steel are dielectric surfaces.
			mat.setMetallicFactor(0.03).setRoughnessFactor(id === 'item-end-cap' ? 0.48 : 0.36);
			if (mat.getName() === 'surface.002') mat.setBaseColorFactor([0.026, 0.027, 0.029, 1]);
		}
	}
	if (id !== 'item-robot') return;
	const node = doc
		.getRoot()
		.listNodes()
		.find((n) => n.getMesh());
	const parts = Object.fromEntries(
		node
			.getMesh()
			.listPrimitives()
			.map((p) => [p.getMaterial().getName(), p])
	);
	const silver = anodise(parts.Aluminium.getMaterial());
	parts.Kunststoff.getMaterial()
		.setBaseColorFactor([...new T.Color('#a7aaad').toArray(), 1])
		.setMetallicFactor(0.08)
		.setRoughnessFactor(0.49);
	for (const key of ['Aluminium-Towalisiert', 'Stanz']) parts[key].setMaterial(silver);
	// Keep both finishes in one draw. The eye inserts are turned bright
	// aluminium, the recessed screw heads a darker steel.
	const steel = parts.Schrauben.getMaterial()
		.setMetallicFactor(0.61)
		.setRoughnessFactor(0.35)
		.setBaseColorFactor([1, 1, 1, 1]);
	parts['Metall-Augen-Inner'].setMaterial(steel);
	await printBadge(doc, node, parts.Aluminium, parts.Aufkleber);
	// Tighten the four R4 corners of the 40 mm chest extrusion to R2.
	// Keep the tangent points shared with the printed front and lower cap.
	const chestWorld = new T.Matrix4().fromArray(node.getWorldMatrix());
	const local = chestWorld.clone().invert();
	const point = new T.Vector3();
	for (const part of [parts.Aluminium, parts.Aufkleber, parts.Kunststoff]) {
		const positions = part.getAttribute('POSITION');
		for (let i = 0; i < positions.getCount(); i++) {
			point.fromArray(positions.getElement(i, [])).applyMatrix4(chestWorld).multiplyScalar(1000);
			const x = point.x + 11.188, z = point.z + 23.5;
			if (point.y < 51.99 || point.y > 155.001 ||
				Math.max(Math.abs(x), Math.abs(z)) > 20.001 ||
				Math.min(Math.abs(x), Math.abs(z)) < 15.999) continue;
			point.x = Math.sign(x) * (10 + 0.5 * Math.abs(x)) - 11.188;
			point.z = Math.sign(z) * (10 + 0.5 * Math.abs(z)) - 23.5;
			positions.setElement(i, point.multiplyScalar(0.001).applyMatrix4(local).toArray());
		}
	}
	// The blind bores should shade the inside of the eyes, without
	// darkening the front rings. Reuse the workstation's offline AO bake.
	const world = new T.Matrix4().fromArray(node.getWorldMatrix());
	const groups = Object.values(parts).map((part) => {
		const geometry = new T.BufferGeometry();
		for (const attr of ['POSITION', 'NORMAL']) {
			geometry.setAttribute(
				attr.toLowerCase(),
				new T.Float32BufferAttribute(part.getAttribute(attr).getArray(), 3)
			);
		}
		geometry.applyMatrix4(world).scale(1000, 1000, 1000);
		return {
			part,
			indices: part.getIndices().getArray(),
			p: geometry.attributes.position.array,
			n: geometry.attributes.normal.array
		};
	});
	bakeOcclusion([{ groups }], 14);
	for (const { part, p, n, shade } of groups) {
		if (part === parts.Aufkleber) continue;
		const eyes = part === parts['Metall-Augen-Inner'];
		const tint = new T.Color(eyes ? 0xd8d9da : part === parts.Schrauben ? 0x929598 : 0xffffff);
		const data = new Float32Array(p.length);
		for (let j = 0; j < p.length; j += 3) {
			const socket = eyes && n[j + 2] < 0.8;
			const rim = part === parts['Aluminium-Towalisiert'] && p[j + 1] > 154 && p[j + 2] > 46;
			const strength = socket ? 0.52 : rim ? 1.42 : 1;
			const value = strength * (0.18 + 0.82 * shade[j / 3]);
			data[j] = tint.r * value;
			data[j + 1] = tint.g * value;
			data[j + 2] = tint.b * value;
		}
		part.setAttribute('COLOR_0', attribute(doc, 'VEC3', data));
	}
}

// Sweep an M8 x 1.25 profile around Y. Both ends run out to the 26-sided
// shoulder of the supplied bolt. Analytic flank normals avoid a lighting seam.
export async function threadBolt(io, input, output, low) {
	const doc = await io.read(input);
	const node = doc
		.getRoot()
		.listNodes()
		.find((n) => n.getMesh());
	const shaft = node
		.getMesh()
		.listPrimitives()
		.find((p) => p.getMaterial().getName() === 'Gewinde');
	const pitch = 1.25,
		bottom = -11.4332,
		top = 7.4,
		count = low ? 26 : 78;
	const pos = [],
		normal = [],
		index = [];
	// Round the crest and root into the straight flanks. Sample the same
	// radius and derivative on both LODs, with fewer flank rings on cards.
	const profile = [];
	const fillet = 0.145,
		slope = 0.65 / ((0.5 - fillet) * pitch);
	for (const phase of low
		? [0, 0.125, 0.375, 0.5, 0.625, 0.875]
		: [0, 0.07, fillet, 0.5 - fillet, 0.43, 0.5, 0.57, 0.5 + fillet, 1 - fillet, 0.93]) {
		const u = Math.min(phase, 1 - phase);
		const t = Math.min(u, 0.5 - u);
		const d = t < fillet ? (t * t) / (2 * fillet) : t - fillet / 2;
		const r = u < 0.25 ? 4 - slope * d * pitch : 3.35 + slope * d * pitch;
		profile.push([phase, r, (phase < 0.5 ? -1 : 1) * slope * Math.min(1, t / fillet)]);
	}
	for (let turn = -2; turn <= 16; turn++)
		for (const [offset, radius, slope] of profile) {
			for (let i = 0; i <= count; i++) {
				const a = (i / count) * Math.PI * 2,
					c = Math.cos(a),
					s = Math.sin(a);
				const y = T.MathUtils.clamp(bottom + (turn + offset + i / count) * pitch, bottom, top);
				const blend = Math.min(1, (y - bottom) / 0.55, (top - y) / 0.55);
				const r = 4 + (radius - 4) * blend,
					dr = slope * blend,
					twist = (dr * pitch) / (2 * Math.PI * r);
				const j = pos.length / 3,
					prev = j - count - 1;
				pos.push(r * c * 0.001, y * 0.001, r * s * 0.001);
				normal.push(...new T.Vector3(c - s * twist, -dr, s + c * twist).normalize().toArray());
				if (i && prev > 0) {
					if (pos[prev * 3 - 2] !== pos[j * 3 - 2]) index.push(prev - 1, j - 1, prev);
					if (pos[prev * 3 + 1] !== pos[j * 3 + 1]) index.push(prev, j - 1, j);
				}
			}
		}
	const g = new T.BufferGeometry();
	g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
	g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
	g.applyMatrix4(new T.Matrix4().fromArray(node.getWorldMatrix()).invert());
	surface(doc, shaft, g.attributes.position.array, g.attributes.normal.array, index);
	compactPrimitive(shaft);
	shaft.getMaterial().setNormalTexture(null).setRoughnessFactor(0.38).setMetallicFactor(0.76);
	for (const mat of doc.getRoot().listMaterials()) {
		if (mat.getName() !== 'Gewinde') mat.setMetallicFactor(0.81).setRoughnessFactor(0.34);
	}
	await mkdir(path.dirname(output), { recursive: true });
	await io.write(output, doc);
}
