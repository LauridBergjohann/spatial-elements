import assert from 'node:assert/strict';
import { draco } from '@gltf-transform/functions';
import { costs, hash } from './showcase-io.mjs';

// The reviewed CAD export is a single mesh. Its 32 palette swatches encode
// the separate parts, including two alternative LCDs in the same cutout.
const INK = 1,
	BACKING = 2,
	SILVER = 3,
	LCD = 6,
	BEZEL = 7,
	ALTERNATE_LCD = 8;
function surface(document) {
	const root = document.getRoot();
	const [mesh] = root.listMeshes();
	const [primitive] = mesh.listPrimitives();
	const [position, normal, uv] = ['POSITION', 'NORMAL', 'TEXCOORD_0'].map((key) =>
		primitive.getAttribute(key).getArray()
	);
	return {
		primitive,
		position,
		normal,
		uv,
		index: primitive.getIndices().getArray(),
		offset: root.listNodes()[0].getTranslation()[2]
	};
}

/** Keep the original housing at each LOD and use the intact printed control
 * panel for both. The simplified mesh had collapsed symbols into the backing. */
async function repairHksDisplay(document, high) {
	const model = surface(document);
	const positions = [],
		normals = [],
		uvs = [],
		indices = [];
	let lcdFaces = 0,
		discarded = 0;
	for (const film of [false, true]) {
		const source = film ? surface(high) : model;
		const { index, position, normal, uv, offset } = source;
		const depth = (i) => (position[3 * i + 2] + offset) * 1000; // mm from the front rim
		const vertices = new Map(),
			bezelFaces = new Set();
		for (let j = 0; j < index.length; j += 3) {
			const a = index[j],
				b = index[j + 1],
				c = index[j + 2];
			const min = Math.min(depth(a), depth(b), depth(c));
			const max = Math.max(depth(a), depth(b), depth(c));
			const swatch = Math.floor(uv[a * 2] * 32);
			const membrane = min > -0.76 && max < -0.17 && max > -0.74;
			if (film !== membrane) continue;
			// The opaque print covers the carrier. Its parallel faces are only
			// 0.047 mm below the blue face and coincide with the case on the
			// reverse. Retain the perimeter and aperture walls in the card mesh.
			if (document !== high && swatch === BACKING && max - min < 0.01) continue;
			if (film && max < -0.24 && min > -0.26 && normal[a * 3 + 2] < 0) continue;
			// The backing shares internal walls with the printed shapes. In
			// Low, omit the subpixel relief walls of those keys as well.
			if (
				film &&
				min > -0.26 &&
				max - min > 0.02 &&
				(swatch === BACKING || (document !== high && (swatch === INK || swatch === SILVER)))
			)
				continue;
			if (swatch === ALTERNATE_LCD) {
				discarded++;
				continue;
			}
			if (swatch === LCD && min > -3.3) lcdFaces++;
			if (swatch === BEZEL) {
				const key = [a, b, c]
					.map((i) => position.subarray(i * 3, i * 3 + 3).join())
					.sort()
					.join('/');
				if (bezelFaces.has(key)) continue;
				bezelFaces.add(key);
			}
			for (const i of [a, b, c]) {
				if (!vertices.has(i)) {
					vertices.set(i, positions.length / 3);
					// Extend the glass 0.25 mm past the opaque bezel and the
					// printed symbols 0.06 mm above the foil. Keep their side walls.
					let z = position[i * 3 + 2];
					if (swatch === LCD && depth(i) > -3.3) z += 0.00025;
					if (film && (swatch === INK || swatch === SILVER) && depth(i) > -0.21) z += 0.00006;
					positions.push(position[i * 3], position[i * 3 + 1], z);
					normals.push(normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]);
					uvs.push(uv[i * 2], uv[i * 2 + 1]);
				}
				indices.push(vertices.get(i));
			}
		}
	}
	assert.equal(discarded, 12, 'Expected one alternate LCD solid');
	assert.equal(lcdFaces, 2, 'Expected one rectangular LCD face');
	const p = model.primitive;
	p.getAttribute('POSITION').setArray(new Float32Array(positions));
	p.getAttribute('NORMAL').setArray(new Float32Array(normals));
	p.getAttribute('TEXCOORD_0').setArray(new Float32Array(uvs));
	p.getIndices().setArray(
		positions.length / 3 > 65535 ? new Uint32Array(indices) : new Uint16Array(indices)
	);
	await document.transform(
		draco({
			encodeSpeed: 5,
			decodeSpeed: 5,
			quantizePosition: 18,
			quantizeNormal: 14,
			quantizeTexcoord: 16
		})
	);
}

export async function buildHksPair(io, pair, originals) {
	const docs = {};
	for (const lod of ['low', 'high']) {
		assert.equal(hash(originals[lod]), pair[lod].revision, 'Changed HKS-G4 source: ' + lod);
		docs[lod] = await io.readBinary(originals[lod]);
	}
	const results = {};
	// Low borrows the unmodified High membrane, so it must run first.
	for (const lod of ['low', 'high']) {
		await repairHksDisplay(docs[lod], docs.high);
		const bytes = await io.writeBinary(docs[lod]);
		const decoded = await io.readBinary(bytes);
		const data = await costs(decoded, bytes);
		assert.equal(data.drawCalls, 1);
		results[lod] = { bytes, costs: data };
	}
	return results;
}
