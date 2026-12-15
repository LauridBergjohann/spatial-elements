// The overview never separates assembly steps. Batch their surfaces by
// material for this camera only, retaining the original frame and glass.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, prune, weld, simplify, draco } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { createIO, costs } from './showcase-io.mjs';

const io = await createIO();
const base = new URL('../../apps/website/', import.meta.url);
const data = new URL('src/lib/showcase/', base);
const models = JSON.parse(await readFile(new URL('brick-assets.json', data), 'utf8'));
const previews = {};
await MeshoptSimplifier.ready;
for (const { id, geometry } of models) {
	const document = await io.read(fileURLToPath(new URL('static' + geometry.low.url, base)));
	await document.transform(
		join({ keepNamed: false }),
		weld(),
		simplify({ simplifier: MeshoptSimplifier, ratio: 0.32, error: 0.002 }),
		prune(),
		draco({ quantizePosition: 14 })
	);
	const bytes = await io.writeBinary(document);
	const stats = await costs(document, bytes);
	const url = '/assets/playground/' + id + '-scene.glb';
	await writeFile(new URL('static' + url, base), bytes);
	previews[id] = { url, revision: stats.sha256 };
	console.log(id, stats.drawCalls, stats.triangleCount, bytes.byteLength);
}
await writeFile(new URL('brick-previews.json', data), JSON.stringify(previews, null, '\t') + '\n');
