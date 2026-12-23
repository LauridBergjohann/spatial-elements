// The overview never separates assembly steps. Batch their surfaces by
// material for this camera only, retaining the original frame and glass.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, prune, weld, simplifyPrimitive, draco } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { createIO, costs } from './showcase-io.mjs';

// Bricks have hard creases and per-vertex contact lighting. Weight both
// attributes when reducing the mesh so a wall cannot inherit the normals
// or the ambient occlusion of an adjacent edge.
function reduceOverview(document, large, maxError) {
	for (const mesh of document.getRoot().listMeshes()) {
		for (const primitive of mesh.listPrimitives()) {
			const normal = primitive.getAttribute('NORMAL');
			const uv = primitive.getAttribute('TEXCOORD_0');
			const attributes = new Float32Array(normal.getCount() * 4);
			const direction = [],
				coord = [];
			for (let i = 0; i < normal.getCount(); i++) {
				attributes.set(normal.getElement(i, direction), i * 4);
				attributes[i * 4 + 3] = uv ? uv.getElement(i, coord)[0] : 1;
			}
			const simplifier = {
				...MeshoptSimplifier,
				simplify(indices, positions, stride, count, error) {
					return MeshoptSimplifier.simplifyWithAttributes(
						indices,
						positions,
						stride,
						attributes,
						4,
						[0.5, 0.5, 0.5, 0.4],
						null,
						count,
						error,
						['Permissive', 'Prune']
					);
				}
			};
			simplifyPrimitive(primitive, { simplifier, ratio: large ? 0.08 : 0.2, error: maxError });
		}
	}
}

const io = await createIO();
const base = new URL('../../apps/website/', import.meta.url);
const data = new URL('src/lib/showcase/', base);
const models = JSON.parse(await readFile(new URL('brick-assets.json', data), 'utf8'));
const previews = {};
await MeshoptSimplifier.ready;
for (const { id, geometry } of models) {
	const large = geometry.low.costs.triangleCount > 500000;
	// The long trailer needs a tighter relative tolerance for its window pillars.
	const maxError = id === 'brick-volcano-truck' ? 0.0028 : large ? 0.004 : 0.01;
	const document = await io.read(fileURLToPath(new URL('static' + geometry.low.url, base)));
	await document.transform(
		join({ keepNamed: false }),
		weld(),
		(document) => reduceOverview(document, large, maxError),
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
