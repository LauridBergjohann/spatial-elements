import { aluminium, anodise } from './industrial-finishes.mjs';
import { beech, worktop } from './workstation-finishes.mjs';
import { Document } from '@gltf-transform/core';
import { getBounds } from '@gltf-transform/functions';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdir } from 'node:fs/promises';

// Metres. The decoded, audited high LOD retains the original item profile cross section.
// Keep the cut faces on the ends and move only the two ends of the extrusion apart.
// Solid anodised metal uses no length-dependent UVs. Caps and pads are separate parts.
export async function makeIndustrialExample(io, id, staticRoot, output) {
	const input = await io.read(
		path.join(staticRoot, 'assets/showcase/item-profile/item-profile-high.glb')
	);
	const node = input
		.getRoot()
		.listNodes()
		.find((n) => n.getMesh());
	const { min, max } = getBounds(node);
	const size = max.map((x, i) => x - min[i]);
	assert.ok(size.every((x, i) => Math.abs(x - [0.04, 0.04, 0.101][i]) < 0.0001));
	const source = node
		.getMesh()
		.listPrimitives()
		.map((primitive) => {
			const part = new T.BufferGeometry();
			for (const attr of ['POSITION', 'NORMAL', 'COLOR_0']) {
				const a = primitive.getAttribute(attr);
				if (!a) continue;
				const v = new Float32Array(a.getCount() * 3);
				for (let i = 0; i < a.getCount(); i++) v.set(a.getElement(i, []), 3 * i);
				part.setAttribute(
					attr === 'COLOR_0' ? 'color' : attr.toLowerCase(),
					new T.BufferAttribute(v, 3)
				);
			}
			part.setIndex(Array.from(primitive.getIndices().getArray()));
			return part
				.toNonIndexed()
				.applyMatrix4(new T.Matrix4().fromArray(node.getWorldMatrix()))
				.translate(...min.map((x, i) => -(x + max[i]) / 2));
		});
	const metal = [],
		solids = [];
	function add(batch, part, position, hex) {
		const g = part.index ? part.toNonIndexed() : part;
		g.deleteAttribute('uv');
		const rgb = new T.Color(hex);
		const colors = new Float32Array(g.attributes.position.count * 3);
		for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
		if (g.attributes.color) {
			for (let i = 0; i < colors.length; i++) colors[i] *= g.attributes.color.array[i];
		}
		g.setAttribute('color', new T.BufferAttribute(colors, 3));
		batch.push(g.translate(...position));
	}
	function rail(axis, length, x, y, z) {
		for (const template of source) {
			const g = template.clone(),
				p = g.attributes.position;
			for (let i = 0; i < p.count; i++) {
				const end = p.getZ(i);
				p.setZ(i, end + (Math.sign(end) * (length - size[2])) / 2);
			}
			if (axis === 'x') g.rotateY(Math.PI / 2);
			if (axis === 'y') g.rotateX(-Math.PI / 2);
			add(metal, g, [x, y, z], parseInt(aluminium.hex, 16));
		}
	}
	const rack = id === 'item-shelving';
	const x = rack ? 0.58 : 0.73,
		z = rack ? 0.23 : 0.33;
	const top = rack ? 1.796 : 0.86;
	const rubber = 0x20262c;
	for (const i of [-1, 1])
		for (const j of [-1, 1]) {
			const center = [i * x, 0, j * z];
			rail('y', top - 0.032, i * x, (top + 0.032) / 2, j * z);
			add(
				metal,
				new T.CylinderGeometry(0.008, 0.008, 0.02, 12),
				[center[0], 0.022, center[2]],
				0x818991
			);
			add(
				rack ? solids : metal,
				new T.CylinderGeometry(0.019, 0.019, 0.012, 20),
				[i * x, 0.006, j * z],
				rubber
			);
			if (rack) add(solids, new T.BoxGeometry(0.04, 0.004, 0.04), [i * x, 1.798, j * z], rubber);
		}
	for (const y of rack ? [0.14, 0.655, 1.17, 1.685] : [0.2, 0.84]) {
		for (const i of [-1, 1]) {
			rail('z', 2 * z - 0.04, i * x, y, 0);
			if (rack || i === -1 || y > 0.3) rail('x', 2 * x - 0.04, 0, y, i * z);
		}
		if (rack)
			add(
				solids,
				new RoundedBoxGeometry(1.12, 0.021, 0.497, 1, 0.002),
				[0, y + 0.0305, 0],
				0x505357
			);
	}
	if (!rack) {
		const { p, n, uv } = worktop();
		const board = new T.BufferGeometry();
		board.setAttribute('position', new T.BufferAttribute(p, 3));
		board.setAttribute('normal', new T.BufferAttribute(n, 3));
		board.setAttribute('uv', new T.BufferAttribute(uv, 2));
		solids.push(
			board
				.translate(-750, -909.5, -536)
				.scale(1.6 / 1500, 0.001, 0.8 / 750)
				.translate(0, 0.88, 0)
		);
		for (const i of [-1, 1])
			for (const j of [-1, 1])
				add(metal, new T.BoxGeometry(0.043, 0.014, 0.043), [i * x, 0.039, j * z], rubber);
	}
	const doc = new Document(),
		buffer = doc.createBuffer(),
		mesh = doc.createMesh(id);
	for (const batch of [metal, solids]) {
		const g = mergeGeometries(batch);
		const wood = batch === solids && !rack;
		const material =
			batch === metal
				? anodise(doc.createMaterial('Anodised aluminium'), true)
				: doc
						.createMaterial(wood ? 'Beech' : 'Panels and pads')
						.setRoughnessFactor(wood ? 0.43 : 0.58)
						.setMetallicFactor(0);
		if (wood)
			material.setBaseColorTexture(
				doc
					.createTexture('Beech')
					.setImage(await beech(2048))
					.setMimeType('image/jpeg')
			);
		const primitive = doc.createPrimitive().setMaterial(material);
		for (const [name, attribute] of [
			['POSITION', 'position'],
			['NORMAL', 'normal'],
			wood ? ['TEXCOORD_0', 'uv'] : ['COLOR_0', 'color']
		])
			primitive.setAttribute(
				name,
				doc
					.createAccessor()
					.setBuffer(buffer)
					.setType(attribute === 'uv' ? 'VEC2' : 'VEC3')
					.setArray(g.attributes[attribute].array)
			);
		mesh.addPrimitive(primitive);
	}
	doc.createScene().addChild(doc.createNode(id).setMesh(mesh));
	await mkdir(path.dirname(output), { recursive: true });
	await io.write(output, doc);
}
