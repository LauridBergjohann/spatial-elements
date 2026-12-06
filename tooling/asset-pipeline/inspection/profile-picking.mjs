/** CPU-only probe against the real High meshes and committed inspection payloads. Run after npm run build. */
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { createIO } from '../showcase-io.mjs';
import { DetailInspection } from '../../../packages/core/dist/stage/DetailInspection.js';
import { SpatialInspectionSession } from '../../../packages/core/dist/spatial-element/spatialInspection.js';
import {
	BufferGeometry,
	BufferAttribute,
	Group,
	Mesh,
	MeshBasicMaterial,
	Matrix4,
	PerspectiveCamera,
	Vector3,
	Box3
} from 'three/webgpu';
const root = new URL('../../../', import.meta.url),
	read = (file) => fs.readFile(new URL(file, root), 'utf8').then(JSON.parse);
const inventory = await read('tooling/asset-pipeline/inspection/inventory.json'),
	io = await createIO(),
	report = [];
const originalFetch = globalThis.fetch;
try {
	globalThis.fetch = async (url) =>
		new Response(await fs.readFile(new URL('apps/website/static' + url, root)));
	for (const id of ['brick-police-maxi', 'kraftform-kompakt', 'kraftform-xxl']) {
		const config = await read('apps/website/static/assets/inspection/' + id + '.json'),
			pair = inventory.find((x) => x.id === id).frame;
		const doc = await io.read(fileURLToPath(new URL('apps/website/static' + pair.high.url, root)));
		const model = new Group(),
			roots = [];
		for (const node of doc.getRoot().listNodes())
			for (const p of node.getMesh()?.listPrimitives() ?? []) {
				const geometry = new BufferGeometry();
				geometry.setAttribute(
					'position',
					new BufferAttribute(new Float32Array(p.getAttribute('POSITION').getArray()), 3)
				);
				if (p.getIndices())
					geometry.setIndex(new BufferAttribute(new Uint32Array(p.getIndices().getArray()), 1));
				const mesh = new Mesh(geometry, new MeshBasicMaterial());
				mesh.applyMatrix4(
					new Matrix4()
						.fromArray(pair.assetToFrame ?? new Matrix4().elements)
						.multiply(new Matrix4().fromArray(node.getWorldMatrix()))
				);
				model.add(mesh);
				roots.push(mesh);
			}
		const session = new SpatialInspectionSession(config.definition),
			inspector = new DetailInspection(() => {});
		inspector.update(session, model, roots, pair.revision, new Matrix4());
		for (let n = 0; !session.state.ready && n < 200; n++) {
			await new Promise((r) => setTimeout(r, 20));
			inspector.update(session, model, roots, pair.revision, new Matrix4());
		}
		if (!session.state.ready) throw Error('Unavailable ' + id);
		const bounds = new Box3().setFromObject(model),
			size = bounds.getSize(new Vector3()).length();
		const camera = new PerspectiveCamera(35, 1, 0.0001, 100);
		camera.position.set(size * 0.2, size * 0.8, size * 0.9);
		camera.lookAt(bounds.getCenter(new Vector3()));
		camera.updateMatrixWorld();
		const samples = [];
		let hits = 0;
		for (let repeat = 0; repeat < 3; repeat++)
			for (let y = 250; y <= 750; y += 50)
				for (let x = 250; x <= 750; x += 50) {
					const start = performance.now();
					const hit = inspector.pick(x, y, camera, 1000, 1000);
					if (repeat) samples.push(performance.now() - start);
					if (hit) hits++;
				}
		samples.sort((a, b) => a - b);
		report.push({
			id,
			rays: samples.length,
			hitCount: hits,
			p50Ms: samples[Math.floor(samples.length * 0.5)],
			p95Ms: samples[Math.floor(samples.length * 0.95)],
			maxMs: samples.at(-1),
			idleDrawCalls: 0,
			maxSelectionDrawCalls: Math.max(...config.rows.map((r) => r.targetIds.length))
		});
		inspector.dispose();
		for (const mesh of roots) {
			mesh.geometry.dispose();
			mesh.material.dispose();
		}
	}
} finally {
	globalThis.fetch = originalFetch;
}
const output = {
	kind: 'CPU-only raycast probe, not GPU frame timing',
	node: process.version,
	cpu: os.cpus()[0].model,
	measurements: report
};
await fs.writeFile(
	new URL('tooling/asset-pipeline/inspection/picking-costs.json', root),
	JSON.stringify(output, null, 2) + '\n'
);
console.log(output);
