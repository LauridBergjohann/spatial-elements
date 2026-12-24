import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

const root = new URL('./bricks/', import.meta.url);
const base = 'https://library.ldraw.org/library/official/';
import { builds, sourceFile } from './brick-sources.mjs';
// Map Studio names to licensed LDraw geometry, keeping the original inventory keys.
export const replacements = {
	'bl_98138pb182.dat': '98138p2w.dat',
	'3069bpb436.dat': '3069bp0i.dat',
	'87079pb404.dat': '87079p09.dat',
	'3069bpb856.dat': '3069bpcc.dat',
	'bl_3039pb140.dat': '3039pcl.dat',
	'bl_3039pb132.dat': '3039pcm.dat',
	'bl_15210pb085.dat': '15210pc0.dat',
	'85984pb100.dat': '85984pc1.dat',
	'39802pb01.dat': '39802p01.dat',
	'3039px14.dat': '3039p14.dat',
	'3068bptd.dat': '3068b.dat',
	'20398c01.dat': '3899.dat'
};
await fs.mkdir(new URL('models/', root), { recursive: true });
const records = new Map(),
	pending = new Map();
async function download(relative) {
	const file = new URL('library/' + relative, root);
	try {
		return await fs.readFile(file, 'utf8');
	} catch {}
	const library = process.argv.find((a) => a.startsWith('--library='))?.slice(10);
	if (library) {
		let text;
		try {
			text = await fs.readFile(path.join(library, relative), 'utf8');
		} catch {
			return;
		}
		await fs.mkdir(new URL('./', file), { recursive: true });
		await fs.writeFile(file, text);
		return text;
	}
	const response = await fetch(base + relative);
	if (response.status === 404) return;
	if (!response.ok) throw new Error(`${response.status}: ${relative}`);
	const text = await response.text();
	if (/\.(dat|ldr)$/i.test(relative) && !text.trimStart().startsWith('0 '))
		throw new Error(`Not LDraw: ${relative}`);
	await fs.mkdir(new URL('./', file), { recursive: true });
	await fs.writeFile(file, text);
	return text;
}
function references(text) {
	return text
		.split(/\r?\n/)
		.filter((l) => /^1\s/.test(l))
		.map((l) => l.trim().split(/\s+/).slice(14).join(' ').replaceAll('\\', '/').toLowerCase());
}
async function part(name) {
	name = replacements[name] ?? name;
	if (pending.has(name)) return pending.get(name);
	const task = (async () => {
		let text, relative;
		for (const folder of ['parts/', 'p/']) {
			relative = folder + name;
			text = await download(relative);
			if (text) break;
		}
		if (!text) throw new Error(`Missing official part: ${name}`);
		const lines = text.split(/\r?\n/);
		const license = lines.find((l) => l.startsWith('0 !LICENSE '));
		if (!license || !/CC BY|CCAL|CC0/.test(license)) throw new Error(`Unreviewed license: ${name}`);
		records.set(relative, {
			file: relative,
			source: base + relative,
			author: lines
				.find((l) => l.startsWith('0 Author:'))
				?.slice(10)
				.trim(),
			license: license.slice(11),
			sha256: createHash('sha256').update(text).digest('hex')
		});
		// Sequential recursion avoids a burst of hundreds of requests to the volunteer library.
		for (const ref of references(text)) await part(ref);
	})();
	pending.set(name, task);
	return task;
}
for (const { title, slug, id } of builds) {
	const name = title + '.ldr';
	const input =
		process.argv.find((a) => a.startsWith('--source='))?.slice(9) ??
		path.resolve('../assets/playground');
	const text = await fs.readFile(sourceFile(input, slug, 'ldr'), 'utf8');
	await fs.copyFile(
		sourceFile(input, slug, 'csv'),
		new URL('../../../apps/website/static/assets/assembly/' + id + '.csv', root)
	);
	await fs.writeFile(new URL('models/' + name, root), text);
	const embedded = new Set(
		text
			.split(/\r?\n/)
			.filter((l) => l.startsWith('0 FILE '))
			.map((l) => l.slice(7).toLowerCase())
	);
	for (const ref of references(text)) if (!embedded.has(ref)) await part(ref);
	console.log(`${id}: ${records.size} licensed dependencies`);
}
const configuration = await download('LDConfig.ldr');
if (!configuration) throw new Error('Missing LDConfig.ldr');
for (const name of ['CAreadme.txt', 'CAlicense.txt', 'CAlicense4.txt']) {
	if (!(await download(name))) throw new Error(`Missing license text: ${name}`);
}
await fs.writeFile(
	new URL('provenance.json', root),
	JSON.stringify(
		{
			source: base,
			replacements,
			configuration: {
				file: 'LDConfig.ldr',
				source: base + 'LDConfig.ldr',
				sha256: createHash('sha256').update(configuration).digest('hex')
			},
			files: [...records.values()].sort((a, b) => a.file.localeCompare(b.file))
		},
		null,
		2
	) + '\n'
);
