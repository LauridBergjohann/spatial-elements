import { readFile, mkdir } from 'node:fs/promises';
import { Matrix4 } from 'three';
import sharp from 'sharp';
import { builds, readParts } from '../brick-sources.mjs';
import { readModel } from '../brick-loader.mjs';
import { render, size } from './rasterize.mjs';
import { inspectionThumbnail } from '../../../apps/website/src/lib/showcase/inspectionThumbnail.ts';

// Use the library origin and Studio parts-tray camera. Neither the orientation
// of the first installed instance nor a dimension sort determines the pose.
const view = new Matrix4()
	.makeRotationX(Math.PI / 6)
	.multiply(new Matrix4().makeRotationY(Math.PI / 4))
	.multiply(new Matrix4().makeRotationX(Math.PI));
const base = new URL('../bricks/', import.meta.url);
const { replacements } = JSON.parse(await readFile(new URL('provenance.json', base), 'utf8'));
const done = new Set();
const root = 'apps/website/static';
await mkdir(root + '/assets/inspection/thumbnails/bricks', { recursive: true });
for (const { title, id } of builds) {
	const source = await readFile(new URL('models/' + title + '.ldr', base), 'utf8');
	const flexible = source.split(/^0 FILE /m).filter((block) => block.includes('0 FlexibleBrick: '));
	const refs = [];
	for (const { id: item } of readParts(id)) {
		if (done.has(item)) continue;
		done.add(item);
		const [name, color] = item.split(':');
		const block = flexible.find((b) => b.includes('0 FlexibleBrick: ' + name));
		const file = block ? block.split(/\r?\n/)[0] : (replacements[name] ?? name);
		refs.push({ item, line: `1 ${color} 0 0 0 1 0 0 0 1 0 0 0 1 ${file}` });
	}
	const model = await readModel(
		[
			'0 FILE tray.ldr',
			...refs.map((ref) => ref.line),
			'0 NOFILE',
			...flexible.map((block) => '0 FILE ' + block)
		].join('\n')
	);
	model.updateMatrixWorld(true);
	const parts = model.children.filter((p) => p.isGroup);
	if (parts.length !== refs.length) throw Error('Missing tray parts for ' + id);
	for (const [i, part] of parts.entries()) {
		const groups = [];
		part.traverse((mesh) => {
			if (!mesh.isMesh) return;
			const geom = mesh.geometry
				.clone()
				.applyMatrix4(new Matrix4().multiplyMatrices(view, mesh.matrixWorld));
			const pos = geom.attributes.position.array;
			const multi = Array.isArray(mesh.material);
			for (const group of multi ? geom.groups : [{ start: 0, count: pos.length / 3 }]) {
				const material = multi ? mesh.material[group.materialIndex] : mesh.material;
				const color = material.color
					.clone()
					.convertLinearToSRGB()
					.toArray()
					.map((c) => Math.max(33, c * 255));
				groups.push({
					positions: pos.subarray(3 * group.start, 3 * (group.start + group.count)),
					color
				});
			}
		});
		if (!groups.length) throw Error('Empty tray item ' + refs[i].item);
		await sharp(render(groups, true).buffer, { raw: { width: size, height: size, channels: 4 } })
			.resize(144, 144)
			.webp({ quality: 92, alphaQuality: 100 })
			.toFile(root + inspectionThumbnail(id, refs[i].item));
	}
	console.log(id, done.size);
}
