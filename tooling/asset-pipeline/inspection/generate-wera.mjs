import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createIO, hash } from '../showcase-io.mjs';
import { sourceSurfaces } from './source-surfaces.mjs';
import { writeSurfaces } from './write-surfaces.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const read = (file) => fs.readFile(path.join(root, file), 'utf8').then(JSON.parse);
const sourceArgument = process.argv.indexOf('--source');
const sourceRoot = path.resolve(
	sourceArgument >= 0 ? process.argv[sourceArgument + 1] : '../assets/products'
);
const assets = await read('apps/website/src/lib/showcase/geometry-assets.json');
const sources = (await read('tooling/asset-pipeline/showcase-products.json')).products;
const io = await createIO();
const output = path.join(root, 'apps/website/static/assets/inspection');
await fs.mkdir(output, { recursive: true });
for (const id of [
	'kraftform-xxl',
	'winkelschluessel',
	'kraftform-kompakt-20',
	'kraftform-kompakt',
	'tool-check-plus'
]) {
	const recipe = await read(`tooling/asset-pipeline/inspection/${id}.json`);
	const source = path.join(sourceRoot, recipe.source);
	assert.equal(hash(await fs.readFile(source)), recipe.sourceSha256, `Unreviewed source: ${id}`);
	const pair = assets.find((a) => a.spatialElementId === id).pair;
	assert.equal(recipe.frameRevision, pair.revision, `Unreviewed frame: ${id}`);
	const components = sourceSurfaces(
		await io.read(source),
		pair.assetToFrame,
		sources.find((s) => s.id === id).excludeNodes
	);
	const byKey = new Map(components.map((c) => [`${c.node}/${c.primitive}/${c.fingerprint}`, c]));
	const used = new Set(),
		surfaces = new Map();
	for (const target of recipe.targets) {
		const positions = [];
		for (const selector of target.components) {
			const key = `${selector.node}/${selector.primitive}/${selector.fingerprint}`;
			assert.ok(byKey.has(key), `Missing reviewed source surface: ${id} ${key}`);
			assert.ok(!used.has(key), `Surface assigned twice: ${key}`);
			used.add(key);
			for (const value of byKey.get(key).positions) positions.push(value);
		}
		surfaces.set(target.id, positions);
	}
	assert.equal(used.size, components.length, `Unassigned source surfaces: ${id}`);
	const exported = await writeSurfaces(
		path.join(output, id + '.bin'),
		`/assets/inspection/${id}.bin`,
		pair.revision,
		surfaces
	);
	const rows = recipe.rows;
	const data = {
		id,
		title: 'Set contents',
		anchor: 'set-contents',
		view: {
			azimuth: 0,
			elevation: ['kraftform-kompakt', 'tool-check-plus'].includes(id) ? 75 : 20,
			zoom: 1.05
		},
		introduction:
			recipe.introduction ??
			`Explore the ${recipe.variant.split(' — ')[0]} components. Select a row or point to a tool.`,
		rows,
		definition: {
			frameRevision: pair.revision,
			geometry: exported.resource,
			targets: exported.targets,
			items: rows.filter((r) => r.targetIds.length).map(({ id, targetIds }) => ({ id, targetIds }))
		},
		source: { url: recipe.sourceUrl, label: recipe.sourceLabel ?? 'Manufacturer set contents' },
		provenance: {
			variant: recipe.variant,
			note: recipe.note,
			...(recipe.verification ? { verification: recipe.verification } : {}),
			source: recipe.source,
			sourceSha256: recipe.sourceSha256,
			recipe: `tooling/asset-pipeline/inspection/${id}.json`,
			lowSha256: pair.low.revision,
			highSha256: pair.high.revision,
			coverage: { sourceComponents: components.length, assignedComponents: used.size },
			costs: exported.costs
		}
	};
	await fs.writeFile(path.join(output, id + '.json'), JSON.stringify(data, null, 2) + '\n');
	console.log(id, rows.length, exported.targets.length, exported.costs);
}
