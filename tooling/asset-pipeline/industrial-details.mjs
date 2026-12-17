import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import * as T from 'three';
import sharp from 'sharp';
import { compactPrimitive } from '@gltf-transform/functions';
import { aluminium, anodise } from './industrial-finishes.mjs';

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

export async function finishProfiles(doc, id) {
	if (id === 'item-profile') {
		for (const mat of doc.getRoot().listMaterials()) anodise(mat, !!mat.getBaseColorTexture());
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
	const steel = parts.Schrauben.getMaterial()
		.setMetallicFactor(0.68)
		.setRoughnessFactor(0.32)
		.setBaseColorFactor([0.36, 0.38, 0.4, 1]);
	parts['Metall-Augen-Inner'].setMaterial(steel);
	await printBadge(doc, node, parts.Aluminium, parts.Aufkleber);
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
	const profile = low
		? [
				[0, 4, 0.65],
				[0.14, 4, -0.65],
				[0.5, 3.28, -0.65],
				[0.64, 3.28, 0.65]
			]
		: [
				[0, 3.98, 0.65],
				[0.025, 4, 0],
				[0.115, 4, 0],
				[0.14, 3.98, -0.65],
				[0.17, 3.92, -1.7],
				[0.46, 3.34, -1.7],
				[0.5, 3.28, -0.6],
				[0.64, 3.28, 0.6],
				[0.68, 3.34, 1.7],
				[0.97, 3.92, 1.7]
			];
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
	shaft.getMaterial().setNormalTexture(null).setRoughnessFactor(0.32).setMetallicFactor(0.66);
	await mkdir(path.dirname(output), { recursive: true });
	await io.write(output, doc);
}
