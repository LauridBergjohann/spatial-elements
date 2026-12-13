// Run with node tooling/asset-pipeline/build-industrial-hall.mjs.
// An original 30 x 48 m column-free production bay. World units are metres.
// Batch the fixed architecture into a single mesh with baked daylight. The
// independently lit concrete slab receives live shadows from the products.
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsUnlit } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { BoxGeometry, Color, Euler, Matrix4, Vector3 } from 'three';

const folder = new URL('../../apps/website/static/assets/showcase/hero/', import.meta.url);
const file = (name) => fileURLToPath(new URL(name, folder));
const positions = [],
	colors = [],
	indices = [];
const cube = new BoxGeometry();
const point = new Vector3(),
	normal = new Vector3();
const sun = new Vector3(-1, 1.3, 0.42).normalize();
const rotate = new Matrix4(),
	scale = new Matrix4();
const wall = new Matrix4();
const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, x) => {
	const t = clamp((x - a) / (b - a));
	return t * t * (3 - 2 * t);
};
let seed = 2617;
function random() {
	seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
	return seed / 4294967296;
}

function box(x, y, z, w, h, d, color, angle = 0, glow = false) {
	const offset = positions.length / 3,
		base = new Color(color);
	rotate
		.makeRotationFromEuler(new Euler(0, 0, angle))
		.setPosition(x, y, z)
		.premultiply(wall);
	scale.makeScale(w, h, d).premultiply(rotate);
	for (let i = 0; i < cube.attributes.position.count; i++) {
		point.fromBufferAttribute(cube.attributes.position, i).applyMatrix4(scale);
		normal.fromBufferAttribute(cube.attributes.normal, i).transformDirection(rotate);
		positions.push(...point.toArray());
		// Baked occlusion at floor, eaves and flanges. Let the high lights
		// spill down the window wall, with a cooler fill from the roof.
		const height = point.y;
		const distance = Math.max(15 - Math.abs(point.x), 24 - Math.abs(point.z + 8));
		const bounce = 0.56 + 0.44 * smooth(0, 0.82, height);
		const occlusion = 0.72 + 0.28 * smooth(0, 3.8, distance);
		const daylight =
			bounce * occlusion * (0.66 + 0.35 * smooth(0, 4.2, height) - 0.25 * smooth(5.5, 7.6, height));
		const side = smooth(-10, 14, point.x);
		const light = glow
			? 0.95 + 0.42 * smooth(3, 5.8, height) - 0.48 * side
			: (0.58 + 0.4 * Math.max(0, normal.dot(sun)) + normal.y * 0.16 + 0.24 * side) * daylight;
		colors.push(...base.toArray().map((c) => Math.round(clamp(c * light) * 255)));
	}
	for (const i of cube.index.array) indices.push(offset + i);
}
const steel = 0x647681,
	edge = 0x90a0a9,
	iron = 0x394954,
	white = 0xe3e9ec,
	stripe = 0xeab33c;
function door(x) {
	// Recessed sectional vehicle doors with a glazed inspection strip.
	box(x, 1.875, 0.1, 4.65, 3.75, 0.15, iron);
	for (let i = 0; i < 8; i++) {
		box(x, 0.227 + i * 0.454, 0.19, 4.28, 0.443, 0.045, 0x758993);
		box(x, 0.012 + i * 0.454, 0.22, 4.28, 0.019, 0.016, edge);
	}
	for (let i = -1.5; i < 2; i++) {
		box(x + i * 1.03, 1.59, 0.23, 0.91, 0.29, 0.04, iron);
		box(x + i * 1.03, 1.59, 0.255, 0.83, 0.21, 0.012, 0xb6d4de, 0, true);
	}
	for (const s of [-1, 1]) {
		box(x + s * 2.18, 1.85, 0.25, 0.085, 3.7, 0.1, steel);
		box(x + s * 2.48, 0.46, 0.54, 0.11, 0.92, 0.11, stripe);
		box(x + s * 2.48, 0.05, 0.54, 0.24, 0.1, 0.24, iron);
		box(x + s * 2.48, 0.7, 0.54, 0.114, 0.1, 0.114, iron);
	}
}
function elevation(x, z, yaw, bays, loading) {
	wall.makeRotationY(yaw).setPosition(x, 0, z);
	const width = 6 * bays;
	// Panel bays get individual jambs and shaded edges.
	for (const h of [2.78, 3.51]) {
		box(0, h, 0.12, width, 0.064, 0.09, 0x646e6d);
		box(0, h + 0.05, 0.11, width, 0.03, 0.09, 0x85908e);
	}
	box(0, 2.92, 0.175, width, 0.044, 0.065, 0xa06040);
	box(0, 0.71, 0, width, 1.42, 0.09, 0x74838b);
	box(0, 0.1, 0.058, width, 0.2, 0.04, 0x404d55);
	for (const y of [1.44, 2.52, 3.62, 6.32, 7.14]) box(0, y, 0.034, width, 0.055, 0.11, steel);
	for (let i = 0; i < bays; i++) {
		const u = (i + 0.5) * 6 - width / 2;
		box(u, 3.7, -0.14, 6, 7.4, 0.24, 0xaab7be);
		for (const s of [-1, 1]) {
			box(u + s * 2.83, 2.52, 0.012, 0.26, 2.14, 0.043, 0x919ca5);
			box(u + s * 2.74, 2.63, 0.161, 0.055, 0.71, 0.12, iron);
		}
		for (let j = 1; j < 12; j++) box(u - 3 + j * 0.5, 2.52, 0.012, 0.02, 2.12, 0.05, 0x9caab2);
		if (loading && (i === 1 || i === bays - 2)) door(u);
		else if (i === 0 || i === bays - 1) {
			for (const s of [-1, 1]) box(u, 1.86, 0.13, 6.24, 0.065, 0.09, steel, s * 0.543);
		} else if (i === Math.floor(bays / 2)) {
			box(u, 1.14, 0.085, 1.35, 2.28, 0.14, iron);
			box(u, 1.09, 0.164, 1.18, 2.18, 0.03, 0x597580);
			box(u, 1.51, 0.19, 0.8, 0.42, 0.03, 0x98b5be);
			box(u + 0.42, 1.02, 0.216, 0.2, 0.038, 0.045, white);
			box(u, 2.45, 0.19, 0.52, 0.21, 0.08, 0x15836e, 0, true);
			box(u, 2.45, 0.238, 0.21, 0.064, 0.03, white, 0, true);
			const cabinet = u + (loading ? 1.23 : -1.23);
			box(cabinet, 0.99, 0.14, 0.42, 0.71, 0.29, 0xac4936);
			box(cabinet, 1.14, 0.29, 0.26, 0.12, 0.02, white);
		} else if (i % 2 === 1) {
			box(u, 2.08, 0.05, 1.45, 0.69, 0.08, iron);
			for (let slat = 0; slat < 6; slat++)
				box(u, 1.83 + slat * 0.1, 0.106, 1.39, 0.058, 0.06, steel);
		}
		for (let j = 0; j < 5; j++) {
			const pane = u + (j - 2) * 1.13;
			box(pane, 5, 0.06, 1.085, 2.49, 0.045, random() < 0.5 ? 0xd4e7ef : 0xd9e9eb, 0, true);
			box(pane, 4.19, 0.088, 1.085, 0.84, 0.019, random() < 0.5 ? 0xa9c5d3 : 0xb6cbd3, 0, true);
		}
	}
	for (const y of [3.7, 4.61, 5.46, 6.24]) box(0, y, 0.099, width, 0.064, 0.13, steel);
	for (let i = 0; i <= bays; i++) {
		const u = i * 6 - width / 2;
		box(u, 3.54, 0.19, 0.145, 7.08, 0.38, steel);
		box(u, 3.54, 0.386, 0.292, 7.08, 0.044, edge);
		box(u, 0.29, 0.23, 0.53, 0.58, 0.52, iron);
		box(u, 1.05, 0.403, 0.305, 0.132, 0.066, stripe);
	}
}
elevation(0, -32, 0, 5, true);
elevation(0, 16, Math.PI, 5, true);
elevation(-15, -8, Math.PI / 2, 8, false);
elevation(15, -8, -Math.PI / 2, 8, false);
wall.identity();
box(0, 7.46, -8, 30.2, 0.22, 48.2, 0xa7b5bf);
for (let z = -32; z <= 16; z += 6) {
	for (const y of [6.22, 7.17]) {
		box(0, y, z, 30, 0.19, 0.12, iron);
		box(0, y - 0.095, z, 30, 0.046, 0.265, edge);
	}
	for (let i = 0; i < 20; i++)
		box(i * 1.5 - 14.25, 6.7, z, 1.78, 0.086, 0.084, steel, i % 2 ? -0.565 : 0.565);
}
for (let x = -14; x <= 14; x += 2) box(x, 7.28, -8, 0.112, 0.14, 48, steel);
for (let x = -12; x <= 12; x += 6) {
	box(x, 6.035, -8, 0.132, 0.084, 48, iron);
	for (let z = -29; z < 16; z += 6) {
		box(x, 5.945, z, 0.27, 0.12, 3, steel);
		box(x, 5.877, z, 0.235, 0.035, 2.91, 0xf5fbff, 0, true);
	}
}

const doc = new Document(),
	buffer = doc.createBuffer();
const attr = (type, array) => doc.createAccessor().setType(type).setBuffer(buffer).setArray(array);
const unlit = doc.createExtension(KHRMaterialsUnlit);
const material = doc
	.createMaterial('Painted steel and daylight')
	.setExtension('KHR_materials_unlit', unlit.createUnlit());
const primitive = doc
	.createPrimitive()
	.setMaterial(material)
	.setAttribute('POSITION', attr('VEC3', new Float32Array(positions)))
	.setAttribute('COLOR_0', attr('VEC3', new Uint8Array(colors)).setNormalized(true))
	.setIndices(attr('SCALAR', new Uint32Array(indices)));
const shell = doc.createMesh('Factory shell').addPrimitive(primitive);
doc.createScene('Assembly hall').addChild(doc.createNode('Steel frame').setMesh(shell));
await MeshoptEncoder.ready;
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 15 }));
await new NodeIO()
	.registerExtensions(ALL_EXTENSIONS)
	.registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
	.write(file('assembly-hall.glb'), doc);
console.log('Assembly hall triangles', indices.length / 3);

// Trowelled concrete, expansion joints and the soft footprints of the
// clerestory bays. Bake once for a single texture lookup per floor pixel.
const width = 1536,
	height = 2458;
const pixels = Buffer.alloc(width * height * 3);
const noise = new Float32Array(512 * 512).map(() => random() - 0.5);
function value(x, z, frequency) {
	const a = x * frequency,
		b = z * frequency;
	const i = Math.floor(a),
		j = Math.floor(b);
	const u = smooth(0, 1, a - i),
		v = smooth(0, 1, b - j);
	const left = i & 511,
		right = (i + 1) & 511,
		top = (j & 511) * 512,
		bottom = ((j + 1) & 511) * 512;
	return (
		(noise[top + left] * (1 - u) + noise[top + right] * u) * (1 - v) +
		(noise[bottom + left] * (1 - u) + noise[bottom + right] * u) * v
	);
}
const seam = (x, pitch) => Math.abs(x - pitch * Math.round(x / pitch));
for (let j = 0; j < height; j++)
	for (let i = 0; i < width; i++) {
		const x = ((i + 0.5) * 30) / width - 15,
			z = ((j + 0.5) * 48) / height - 32;
		const wallDistance = Math.min(15 - Math.abs(x), z + 32, 16 - z);
		const diffuse =
			13 * value(x, z, 0.63) +
			10 * value(x, z, 1.9) +
			8 * value(x, z, 6) +
			7 * value(x, z, 19) +
			13 * (random() - 0.5);
		const joint = Math.min(seam(x - 1, 5), seam(z + 1, 6));
		const grout = 1 - 0.18 * smooth(0.024, 0.002, joint) - 0.038 * smooth(0.13, 0, joint);
		const columnOffset =
			15 - Math.abs(x) < Math.min(z + 32, 16 - z) ? seam(z + 2, 6) : seam(x + 3, 6);
		const foot = 1 - 0.56 * smooth(1.42, 0.15, Math.hypot(wallDistance, columnOffset));
		const falloff =
			foot * (0.5 + 0.35 * smooth(0, 1.1, wallDistance) + 0.15 * smooth(1.1, 5, wallDistance));
		const u = x - 0.18 * (z + 4),
			v = z + 0.13 * x;
		const sideLight = smooth(-13, -10, u) * smooth(2, -4, u);
		const pane = smooth(0.31, 0.09, seam(v, 1.2));
		const bar = smooth(3, 2.25, seam(v, 6)) * (1 - 0.24 * pane);
		const skylight = smooth(2.2, 0.25, seam(x, 6)) * smooth(3, 0.6, seam(z + 2, 6));
		const intensity = falloff * grout * (0.91 + 0.72 * sideLight * bar + 0.084 * skylight);
		const tone = (155 + diffuse) * intensity;
		const at = (j * width + i) * 3;
		pixels[at] = Math.min(255, tone * 0.98);
		pixels[at + 1] = Math.min(255, tone);
		pixels[at + 2] = Math.min(255, tone * 1.012);
	}
await sharp(pixels, { raw: { width, height, channels: 3 } })
	.webp({ quality: 89 })
	.toFile(file('assembly-floor.webp'));
