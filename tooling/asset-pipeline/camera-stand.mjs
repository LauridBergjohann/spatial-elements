import { Document } from '@gltf-transform/core';
import { BoxGeometry, CylinderGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createIO } from './showcase-io.mjs';
import { fileURLToPath } from 'node:url';

// A non-interactive weighted desk stand with a slim clip rail for the webcam.
const pieces = [
	new RoundedBoxGeometry(0.126, 0.008, 0.09, 2, 0.004).translate(0, 0.004, 0),
	new CylinderGeometry(0.006, 0.008, 0.12, 24).translate(0, 0.064, 0),
	new BoxGeometry(0.092, 0.032, 0.008).translate(0, 0.124, 0)
];
await save('stand', pieces);
await save('cabinet', [
	new RoundedBoxGeometry(1.63, 0.76, 0.58, 1, 0.003).translate(0, -0.38, 0),
	...[-0.55, 0, 0.55].flatMap((x) => [
		new RoundedBoxGeometry(0.536, 0.22, 0.012, 1, 0.002).translate(x, -0.115, 0.295),
		new RoundedBoxGeometry(0.29, 0.014, 0.022, 1, 0.002).translate(x, -0.047, 0.312)
	])
]);
async function save(name, pieces) {
	const geometry = mergeGeometries(pieces.map((g) => (g.index ? g.toNonIndexed() : g)));
	const doc = new Document(),
		buffer = doc.createBuffer();
	const primitive = doc
		.createPrimitive()
		.setMaterial(
			doc
				.createMaterial('Graphite')
				.setBaseColorFactor([0.032, 0.034, 0.039, 1])
				.setMetallicFactor(0.65)
				.setRoughnessFactor(0.42)
		);
	for (const name of ['position', 'normal'])
		primitive.setAttribute(
			name.toUpperCase(),
			doc
				.createAccessor()
				.setBuffer(buffer)
				.setType('VEC3')
				.setArray(geometry.getAttribute(name).array)
		);
	doc.createScene().addChild(doc.createNode().setMesh(doc.createMesh().addPrimitive(primitive)));
	const io = await createIO();
	await io.write(
		fileURLToPath(
			new URL('../../apps/website/static/assets/showcase/hero/' + name + '.glb', import.meta.url)
		),
		doc
	);
}
