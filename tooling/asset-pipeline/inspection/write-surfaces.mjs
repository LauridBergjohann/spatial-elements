import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { gzipSync, gunzipSync } from 'node:zlib';
import { Document } from '@gltf-transform/core';
import { weld, dedup, draco } from '@gltf-transform/functions';
import { createIO, hash } from '../showcase-io.mjs';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

/** Independent exact-instance export: weld/compress/decode with IDs on nodes, never triangle ranges. */
export async function writeSurfaces(file, url, frameRevision, surfaces) {
	const doc = new Document(),
		buffer = doc.createBuffer(),
		scene = doc.createScene();
	for (const [id, positions] of surfaces) {
		assert.ok(positions.length && positions.length % 9 === 0, id);
		const primitive = doc
			.createPrimitive()
			.setAttribute(
				'POSITION',
				doc.createAccessor().setType('VEC3').setArray(new Float32Array(positions)).setBuffer(buffer)
			);
		scene.addChild(
			doc
				.createNode(id)
				.setExtras({ inspectionInstance: id })
				.setMesh(doc.createMesh().addPrimitive(primitive))
		);
	}
	await doc.transform(
		dedup(),
		weld(),
		draco({ quantizePosition: 18, quantizationVolume: 'scene' })
	);
	const io = await createIO(),
		encoded = await io.writeBinary(doc),
		decoded = await io.readBinary(encoded);
	const targets = decoded
		.getRoot()
		.listNodes()
		.map((node) => {
			const primitive = node.getMesh().listPrimitives()[0];
			return {
				id: node.getExtras().inspectionInstance,
				positions: Array.from(primitive.getAttribute('POSITION').getArray()),
				indices: Array.from(primitive.getIndices().getArray())
			};
		});
	assert.deepEqual(new Set(targets.map((t) => t.id)), new Set(surfaces.keys()));
	await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
	const streams = [],
		entries = [];
	for (const target of targets) {
		const positions = new Float32Array(target.positions),
			indices = new Uint32Array(target.indices);
		const vertexStream = MeshoptEncoder.encodeVertexBuffer(
			new Uint8Array(positions.buffer),
			positions.length / 3,
			12
		);
		const indexStream = MeshoptEncoder.encodeIndexBuffer(
			new Uint8Array(indices.buffer),
			indices.length,
			4
		);
		const decodedVertices = new Uint8Array(positions.byteLength),
			decodedIndices = new Uint8Array(indices.byteLength);
		MeshoptDecoder.decodeVertexBuffer(decodedVertices, positions.length / 3, 12, vertexStream);
		MeshoptDecoder.decodeIndexBuffer(decodedIndices, indices.length, 4, indexStream);
		assert.deepEqual(decodedVertices, new Uint8Array(positions.buffer));
		// Index encoding may rotate triangle vertices but never moves them between instances.
		const roundtrip = new Uint32Array(decodedIndices.buffer);
		for (let i = 0; i < indices.length; i += 3) {
			const original = Array.from(indices.subarray(i, i + 3));
			const actual = Array.from(roundtrip.subarray(i, i + 3));
			assert.ok(
				[0, 1, 2].some((rotation) =>
					actual.every((value, j) => value === original[(j + rotation) % 3])
				),
				'Triangle changed during index encoding'
			);
		}
		entries.push({
			id: target.id,
			vertices: positions.length / 3,
			indices: indices.length,
			vertexBytes: vertexStream.length,
			indexBytes: indexStream.length
		});
		streams.push(vertexStream, indexStream);
	}
	const header = Buffer.from(JSON.stringify({ version: 1, frameRevision, targets: entries }));
	const length = Buffer.alloc(4);
	length.writeUInt32LE(header.length);
	const bytes = gzipSync(Buffer.concat([length, header, ...streams]), { level: 9 });
	assert.equal(
		JSON.parse(gunzipSync(bytes).subarray(4, 4 + header.length)).targets.length,
		surfaces.size
	);
	await fs.writeFile(file, bytes);
	return {
		resource: { url, sha256: hash(bytes) },
		costs: {
			transferBytes: bytes.length,
			vertices: targets.reduce((n, t) => n + t.positions.length / 3, 0),
			triangles: targets.reduce((n, t) => n + t.indices.length / 3, 0),
			decodedBytes: targets.reduce((n, t) => n + (t.positions.length + t.indices.length) * 4, 0),
			idleDrawCalls: 0
		},
		targets: targets.map((t) => ({ id: t.id, surface: true }))
	};
}
