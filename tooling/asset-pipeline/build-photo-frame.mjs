// Run with Node 24. Optionally supply a local copy of the original photograph.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Accessor, Document, NodeIO } from '@gltf-transform/core';
import { EXTTextureWebP } from '@gltf-transform/extensions';
import sharp from 'sharp';
import { PlaneGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const source = 'https://www.bergjohann.com/images/hobbies/aviation-helicopter.webp';
const photo = process.argv[2]
	? await readFile(process.argv[2])
	: await (async () => {
			const response = await fetch(source);
			if (!response.ok) throw new Error('Photo download failed: ' + response.status);
			return new Uint8Array(await response.arrayBuffer());
		})();

const doc = new Document();
const scene = doc.createScene('Desk');
const buffer = doc.createBuffer();
const mesh = doc.createMesh('Desk frame');
scene.addChild(doc.createNode('Photo and easel').setMesh(mesh));
doc.createExtension(EXTTextureWebP).setRequired(true);
const texture = doc
	.createTexture('Helicopter flight')
	.setMimeType('image/webp')
	.setImage(photo)
	.setExtras({ source });
const { width, height } = await sharp(photo).metadata();
const w = 0.202,
	h = (w * height) / width;
const outer = w + 0.03,
	tall = h + 0.03;
const tilt = -0.17;

function add(geo, material, uv = false) {
	const primitive = doc.createPrimitive().setMaterial(material);
	function attr(type, array) {
		return doc.createAccessor().setBuffer(buffer).setType(type).setArray(array);
	}
	for (const [key, name] of [
		['position', 'POSITION'],
		['normal', 'NORMAL'],
		['uv', 'TEXCOORD_0']
	]) {
		if (key === 'uv' && !uv) continue;
		const data = geo.getAttribute(key);
		if (key === 'uv') for (let i = 0; i < data.count; i++) data.setY(i, 1 - data.getY(i));
		primitive.setAttribute(
			name,
			attr(data.itemSize === 3 ? Accessor.Type.VEC3 : Accessor.Type.VEC2, data.array)
		);
	}
	if (geo.index) primitive.setIndices(attr(Accessor.Type.SCALAR, geo.index.array));
	mesh.addPrimitive(primitive);
}
const box = (x, y, z, r = 0.001) => new RoundedBoxGeometry(x, y, z, 2, r);
const lean = (geo, z) => geo.translate(0, tall / 2, z).rotateX(tilt);
const finish = (name, rgb) =>
	doc
		.createMaterial(name)
		.setMetallicFactor(0)
		.setRoughnessFactor(0.65)
		.setBaseColorFactor([...rgb, 1]);

// The lower rear edge and easel foot share the desk plane. Dimensions are metres.
const graphite = lean(box(outer, tall, 0.014, 0.002), 0.007);
const hingeY = tall * 0.73;
const hingeZ = hingeY * Math.tan(tilt);
const depth = 0.084;
const angle = Math.atan2(depth + hingeZ, hingeY);
const foot = box(0.046, Math.hypot(hingeY, depth + hingeZ), 0.004)
	.rotateX(angle)
	.translate(0, hingeY / 2 + 0.002 * Math.sin(angle), (hingeZ - depth) / 2);
const hinge = box(0.049, 0.008, 0.007).translate(0, hingeY, hingeZ);
add(mergeGeometries([graphite, foot, hinge]), finish('Matte graphite', [0.019, 0.023, 0.03]));
add(
	lean(box(w + 0.012, h + 0.012, 0.001, 0.0004), 0.0144),
	finish('Linen mat', [0.82, 0.79, 0.74])
);
add(
	lean(new PlaneGeometry(w, h), 0.015),
	finish('Photographic print', [1, 1, 1]).setBaseColorTexture(texture).setRoughnessFactor(0.52),
	true
);

const out = new URL(
	'../../apps/website/static/assets/showcase/hero/photo-frame.glb',
	import.meta.url
);
await new NodeIO().registerExtensions([EXTTextureWebP]).write(fileURLToPath(out), doc);
