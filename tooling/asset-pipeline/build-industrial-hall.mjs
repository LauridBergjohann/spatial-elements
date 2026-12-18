// Run with node tooling/asset-pipeline/build-industrial-hall.mjs.
// An original 30 x 48 m column-free production bay. World units are metres.
// The same window texture and geometry are used at both times of day.
// Run bake-hall-shadows.mjs after changing the product poses.
import { readFile } from 'node:fs/promises';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsUnlit, EXTTextureWebP } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { BoxGeometry, Color, Euler, Matrix4, Vector3 } from 'three';

const folder = new URL('../../apps/website/static/assets/showcase/hero/', import.meta.url);
const file = (name) => fileURLToPath(new URL(name, folder));
const positions = [],
	colors = [],
	indices = [], diffusers = [];
const cube = new BoxGeometry();
const point = new Vector3(),
	normal = new Vector3();
// Transform the key used by the product bake into the hall's local axes.
const sun = new Vector3(-2.45, 10, 1.275).applyAxisAngle(new Vector3(0, 1, 0), 0.5).normalize();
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

function box(x, y, z, w, h, d, color, angle = 0, glow = false, fill = 0) {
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
		colors.push(...base.toArray().map((c) => Math.round(clamp(c * (light + fill * (1 - light))) * 255)));
	}
	for (const i of cube.index.array) (glow ? diffusers : indices).push(offset + i);
}
const steel = 0x5b6872,
	edge = 0x828a8f,
	iron = 0x69757f;
const wallPositions = [],
	wallUV = [],
	wallIndices = [],
	windowIndices = [],
	tint = [];
const sideDoors = [], endDoors = [];
const lighting = { xPitch: 6, zPitch: 12, firstZ: -29, lastZ: 7 };
const seam = (x, pitch) => Math.abs(x - pitch * Math.round(x / pitch));
function lampDistance(z) {
	return z > lighting.lastZ ? z - lighting.lastZ : seam(z - lighting.firstZ, lighting.zPitch);
}
function elevation(x, z, yaw, bays, reverse) {
	wall.makeRotationY(yaw).setPosition(x, 0, z);
	// Perspective-correct six-metre modules, all on the actual room walls.
	const layout = bays === 5 ? [0, 1, 2, 3, 4] : [1, 3, 2, 1, 0, 3, 2, 1];
	if (reverse) layout.reverse();
	for (let i = 0; i < bays; i++) {
		const u = (i - bays / 2) * 6,
			index = layout[i];
		const segment = reverse ? [index + 1, index] : [index, index + 1];
		function panel(left, right, bottom, top, finish = 1, target = wallIndices) {
			const start = wallPositions.length / 3;
			// Bake the light gradient into a sparse grid on the same wall plane.
			// Position and projection of the original atlas remain unchanged.
			const columns = Math.ceil(6 * (right - left)), rows = Math.ceil(8 * (top - bottom));
			for (let row = 0; row <= rows; row++)
				for (let col = 0; col <= columns; col++) {
					const v = bottom + (top - bottom) * row / rows;
					const side = left + (right - left) * col / columns;
					point.set(u + 6 * side, v * 7.48 - 0.06, 0).applyMatrix4(wall);
					wallPositions.push(...point.toArray());
					wallUV.push((segment[0] + side * (segment[1] - segment[0])) / 5, 1 - v);
					const dx = seam(point.x, lighting.xPitch), dz = lampDistance(point.z);
					const spill = Math.exp(-0.094 * (dx * dx + dz * dz));
					const glass = target === windowIndices;
					const edge = smooth(0, 0.34, Math.min(side, 1 - side));
					const wash = glass
						? (0.50 + 0.25 * edge + 0.34 * Math.sin(v * Math.PI)) * (0.91 + 0.57 * spill)
						: (0.54 + 0.28 * edge + 0.93 * spill) * (0.57 + 0.43 * smooth(0, 0.13, v));
					const brightness = (0.68 + 0.27 * v) * (x > 0 ? 0.86 : 1)
						* (i === 0 || i === bays - 1 ? 0.86 : 1) * wash * finish;
					tint.push(...[0.94, 0.97, 1].map((f) => Math.round(255 * clamp(brightness * f))));
				}
			for (let row = 0; row < rows; row++)
				for (let col = 0; col < columns; col++) {
					const a = start + row * (columns + 1) + col, b = a + columns + 1;
					target.push(a, a + 1, b, b, a + 1, b + 1);
				}
		}
		// Split at the transom in the existing elevation atlas. Glass can
		// transmit cool skylight independently of the opaque panels below.
		const transom = 0.374;
		panel(0, 1, transom, 1, 1, windowIndices);
		if (index === 4) {
			// Anthracite roller shutter with a clear vision strip. Keep the
			// original cladding, tracks and glazing on the same material.
			const left = reverse ? 0.09 : 0.065, right = reverse ? 0.935 : 0.91;
			panel(0, 1, 0.335, transom);
			panel(0, left, 0, 0.335);
			panel(right, 1, 0, 0.335);
			panel(left, right, 0, 0.15, 0.23);
			panel(left, right, 0.15, 0.205);
			panel(left, right, 0.205, 0.335, 0.23);
		} else if (index === 0) {
			// The emergency sign is backlit, even when the wall is in shade.
			const left = reverse ? 0.673 : 0.25, right = left + 0.077;
			const door = new Vector3(u + 6 * (left + right) / 2, 0, 0).applyMatrix4(wall);
			if (x === 0) endDoors.push(door.x);
			else sideDoors.push(door.z);
			panel(0, 1, 0, 0.274);
			panel(0, 1, 0.303, transom);
			panel(0, left, 0.274, 0.303);
			panel(right, 1, 0.274, 0.303);
			panel(left, right, 0.274, 0.303, 1.5, windowIndices);
		} else panel(0, 1, 0, transom);
		// Flanges catch skylight independently from the cladding.
		box(u, 3.69, 0.13, 0.23, 7.38, 0.29, 0xb6c1ca, 0, false, 0.42);
		box(u, 3.69, 0.29, 0.29, 7.38, 0.05, 0xd3d9de, 0, false, 0.48);
		box(u, 0.29, 0.21, 0.42, 0.58, 0.43, 0x98a4ad, 0, false, 0.34);
	}
}
elevation(0, -32, 0, 5, true);
elevation(0, 16, Math.PI, 5, false);
elevation(-15, -8, Math.PI / 2, 8, false);
elevation(15, -8, -Math.PI / 2, 8, true);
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
for (let x = -12; x <= 12; x += lighting.xPitch) {
	box(x, 6.035, -8, 0.132, 0.084, 48, iron);
	for (let z = lighting.firstZ; z <= lighting.lastZ; z += lighting.zPitch) {
		box(x, 5.945, z, 0.27, 0.12, 3, steel);
		box(x, 5.865, z, 0.36, 0.075, 1.72, 0xfffcfa, 0, true);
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
function separate(source, name, triangles) {
	const finish = source.getMaterial().clone().setName(name);
	shell.addPrimitive(
		source.clone().setMaterial(finish).setIndices(attr('SCALAR', new Uint16Array(triangles)))
	);
}
separate(primitive, 'High bay LEDs', diffusers);
doc.createExtension(EXTTextureWebP).setRequired(true);
const glazing = doc
	.createTexture('Window wall')
	.setImage(await readFile(new URL('assembly-window-wall.webp', import.meta.url)))
	.setMimeType('image/webp');
const panel = doc
	.createMaterial('Clerestory')
	.setBaseColorTexture(glazing)
	.setExtension('KHR_materials_unlit', unlit.createUnlit());
shell.addPrimitive(
	doc
		.createPrimitive()
		.setMaterial(panel)
		.setAttribute('POSITION', attr('VEC3', new Float32Array(wallPositions)))
		.setAttribute('TEXCOORD_0', attr('VEC2', new Float32Array(wallUV)))
		.setAttribute('COLOR_0', attr('VEC3', new Uint8Array(tint)).setNormalized(true))
		.setIndices(attr('SCALAR', new Uint16Array(wallIndices)))
);
separate(shell.listPrimitives()[2], 'Daylight glazing', windowIndices);
doc.createScene('Assembly hall').addChild(doc.createNode('Steel frame').setMesh(shell));
await MeshoptEncoder.ready;
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 15 }));
await new NodeIO()
	.registerExtensions(ALL_EXTENSIONS)
	.registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
	.write(file('assembly-hall.glb'), doc);
console.log('Assembly hall triangles', (indices.length + wallIndices.length + diffusers.length + windowIndices.length) / 3);

// Reusable irradiance, independent of all products. Red stores window
// illumination, green the electric pools, blue the window light along the walls.
// Inverse alpha gives accurate paint coverage even at reduced resolution.
const width = 1536,
	height = 2458;
const pixels = Buffer.alloc(width * height * 4);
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
// Use the centres of the signed doors on opposite walls. Both straight
// pedestrian routes share one open crossing, away from the loading gates.
function aisle(doors) {
	if (doors.length !== 2 || Math.abs(doors[0] - doors[1]) > 0.01)
		throw new Error('Expected aligned doors on opposite walls');
	return (doors[0] + doors[1]) / 2;
}
const crossZ = aisle(sideDoors);
const lengthX = aisle(endDoors);
const halfPath = 0.85;
for (let j = 0; j < height; j++)
	for (let i = 0; i < width; i++) {
		const x = ((i + 0.5) * 30) / width - 15,
			z = ((j + 0.5) * 48) / height - 32;
		const wallDistance = Math.min(15 - Math.abs(x), z + 32, 16 - z);
		const fleck = 0.035 * value(x, z, 0.63) + 0.029 * value(x, z, 2.7) +
			0.019 * value(x, z, 14) + 0.012 * (random() - 0.5);
		const grout = 1 - 0.066 * smooth(0.048, 0, Math.min(seam(x - 1, 5), seam(z + 1, 6)));
		const columnOffset = 15 - Math.abs(x) < Math.min(z + 32, 16 - z) ? seam(z + 2, 6) : seam(x + 3, 6);
		const foot = 1 - 0.52 * smooth(1.42, 0.15, Math.hypot(wallDistance, columnOffset));
		const ao = foot * (0.45 + 0.39 * smooth(0, 0.9, wallDistance) + 0.16 * smooth(0.9, 4, wallDistance));

		// Distance to the boundary of the union keeps the junction open.
		const across = Math.abs(z - crossZ), along = Math.abs(x - lengthX);
		const road = Math.abs(Math.min(across, along) - halfPath);
		const paint = smooth(0.097, 0.059, road) * smooth(0.05, 0.4, wallDistance);

		// Diffuse light falls away from each real window wall, in hall
		// coordinates. There is no preferred eye position on the floor.
		const side = Math.exp(-0.027 * (15 - Math.abs(x)) ** 2);
		const end = Math.exp(-0.027 * (24 - Math.abs(z + 8)) ** 2);
		const skylight = 0.61 + 0.19 * (side + end) + 0.055 * value(x, z, 0.38);
		const ambient = (skylight + 1.65 * fleck) * grout * ao;

		// Each row of ceiling lights leaves a diffuse, elliptical footprint.
		const lx = seam(x, lighting.xPitch);
		const lz = lampDistance(z);
		const pool = Math.exp(-0.23 * lx * lx - 0.10 * lz * lz);
		const centre = Math.exp(-0.93 * lx * lx - 0.37 * lz * lz);
		const bulbs = (0.31 * pool + 0.16 * centre) * ao * (1 + 4 * fleck);
		const at = (j * width + i) * 4;
		pixels[at] = Math.round(255 * clamp(ambient));
		pixels[at + 1] = Math.round(255 * clamp(bulbs));
		// Lower and upper walls meet at a column. Fade the profile into R
		// away from the border to keep the centre of the WebP inexpensive.
		const window = smooth(0, 2.86, columnOffset) ** 2 * (0.9 + 0.2 * value(x, z, 0.2));
		const rim = smooth(1.6, 0.65, wallDistance);
		pixels[at + 2] = Math.round(255 * clamp(ambient * (1 - rim) + window * rim));
		// Keep RGB data through browser alpha premultiplication.
		pixels[at + 3] = 255 - Math.round(246 * paint);
	}
await sharp(pixels, { raw: { width, height, channels: 4 } })
	.webp({ quality: 91, effort: 5 })
	.toFile(file('assembly-floor.webp'));

// Small, seamless close-up detail. Integer periods wrap exactly over the tile.
// A neutral mean keeps mipmapped distant views at the slab's original brightness.
const tileSize = 512,
	grain = Buffer.alloc(tileSize * tileSize);
for (let y = 0; y < tileSize; y++)
	for (let x = 0; x < tileSize; x++) {
		const i = y * tileSize + x;
		const speck = random();
		const pore = speck < 0.009 ? -34 : speck > 0.994 ? 20 : 0;
		grain[i] = Math.round(
			128 + value(x, y, 1) * 18 + value(x, y, 3) * 10 + value(x, y, 7) * 8 + pore
		);
	}
await sharp(grain, { raw: { width: tileSize, height: tileSize, channels: 1 } })
	.webp({ quality: 90 })
	.toFile(file('concrete-detail.webp'));
