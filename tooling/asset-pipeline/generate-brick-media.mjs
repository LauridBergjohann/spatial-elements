import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { builds, sourceFile, readParts } from './brick-sources.mjs';
import sharp from 'sharp';

const root = fileURLToPath(new URL('../../', import.meta.url));
const source = path.resolve(
	process.argv.find((arg) => arg.startsWith('--source='))?.slice(9) ??
		path.join(root, '../assets/playground')
);
const destination = path.join(root, 'apps/website/static/assets/playground');
const assets = [],
	report = [];
await fs.mkdir(destination, { recursive: true });
const labels = {
	studio: 'Studio view',
	front: 'Front view',
	side: 'Side view',
	utensils: 'Equipment and accessories',
	street: 'On the street',
	driving: 'On patrol',
	mountains: 'In the mountains',
	'open-gates': 'Garage doors open',
	'open-slide': 'Fire pole and hinged wall',
	heliport: 'Rooftop heliport',
	'command-center': 'Command centre',
	desk: 'Dispatch desk',
	truck: 'Tractor unit',
	cockpit: 'Cab interior',
	trailer: 'Three-axle trailer',
	container1: 'Inside the mobile laboratory',
	container2: 'Research module',
	beds: 'Sleeping quarters',
	garage: 'Rear garage',
	car: 'Tipper vehicle'
};
const assembly = path.resolve(destination, '../assembly');
for (const { id, title, slug } of builds) {
	const document = id.replace('brick-police-', 'police-car-');
	await fs.copyFile(sourceFile(source, slug, 'pdf'), path.join(assembly, document + '.pdf'));
	const xml = sourceFile(source, slug, 'xml');
	const wanted = path.join(assembly, id + '.xml');
	if (xml) await fs.copyFile(xml, wanted);
	else
		await fs.writeFile(
			wanted,
			'<INVENTORY>\n' +
				readParts(id)
					.map(
						({ number, color, count }) =>
							`  <ITEM><ITEMTYPE>P</ITEMTYPE><ITEMID>${number}</ITEMID><COLOR>${color}</COLOR><MINQTY>${count}</MINQTY></ITEM>`
					)
					.join('\n') +
				'\n</INVENTORY>\n'
		);
	const files = await fs.readdir(path.join(source, slug));
	const images = [];
	for (const [view, label] of Object.entries(labels)) {
		const filename = files.find((file) =>
			view === 'studio'
				? file === slug.replace('firestation', 'fire-station') + '.png'
				: file.endsWith('-' + view + '.png') || file.endsWith('_' + view + '.png')
		);
		if (!filename || (view === 'truck' && slug !== 'volcano-explorer-truck')) continue;
		const input = await fs.readFile(path.join(source, slug, filename));
		const variants = {};
		for (const [variant, limit, quality, ending] of [
			['full', 1920, 88, ''],
			['thumbnail', 320, 80, '-thumb']
		]) {
			const name = `${id}-photo-${view}${ending}.webp`;
			// Preserve the authored composition, background and aspect ratio.
			const output = await sharp(input)
				.rotate()
				.resize({ width: limit, height: limit, fit: 'inside', withoutEnlargement: true })
				.webp({ quality, alphaQuality: 100, effort: 3 })
				.toBuffer({ resolveWithObject: true });
			await fs.writeFile(path.join(destination, name), output.data);
			variants[variant] = {
				src: `/assets/playground/${name}`,
				width: output.info.width,
				height: output.info.height,
				bytes: output.data.length
			};
		}
		images.push({
			id: `${id}-${view}`,
			label,
			alt: title + ' – ' + label,
			view,
			fit: /_(street|driving|mountains)\.png$/.test(filename) ? 'cover' : 'contain',
			...variants.full,
			thumbnail: variants.thumbnail
		});
		report.push({
			id,
			source: filename,
			sourceBytes: input.length,
			sourceSha256: createHash('sha256').update(input).digest('hex'),
			...variants
		});
	}
	if (images.length !== files.filter((f) => f.endsWith('.png')).length) throw Error(slug);
	assets.push({ id, images });
}
const refs = path.join(source, 'references');
const catalog = (await fs.readFile(path.join(refs, 'references.txt'), 'utf8')).replaceAll('\r', '');
const references = {};
await fs.mkdir(path.join(destination, 'references'), { recursive: true });
for (const [, id, title, href] of catalog.matchAll(
	/^(\w+)\nEN(?:\/DE)?: (.+)\nDE: .+\n(https:\/\/www\.bricklink\.com\/\S+)/gm
)) {
	const src = '/assets/playground/references/' + id + '.webp';
	const file = path.join(root, 'apps/website/static', src);
	if ((await fs.readdir(refs)).includes(id + '.webp'))
		await fs.copyFile(path.join(refs, id + '.webp'), file);
	else
		await sharp(path.join(refs, id + '.png'))
			.resize({ width: 960, withoutEnlargement: true })
			.webp({ quality: 90, alphaQuality: 100 })
			.toFile(file);
	references[id] = { id, title: title.trim(), href: href.replace(/&$/, ''), src };
}
await fs.writeFile(
	path.join(root, 'apps/website/src/lib/showcase/brick-references.json'),
	JSON.stringify(references, null, 2) + '\n'
);
await fs.writeFile(
	path.join(root, 'apps/website/src/lib/showcase/brick-photo-assets.json'),
	JSON.stringify(assets, null, 2) + '\n'
);
await fs.writeFile(
	new URL('./bricks/photo-report.json', import.meta.url),
	JSON.stringify(
		{ recipe: 'webp-1920-q88-thumbnail-320-q80', sharp: sharp.versions.sharp, images: report },
		null,
		2
	) + '\n'
);
console.log(
	`Converted ${report.length} images: ${report.reduce((s, i) => s + i.sourceBytes, 0)} PNG bytes -> ${report.reduce((s, i) => s + i.full.bytes, 0)} WebP bytes + ${report.reduce((s, i) => s + i.thumbnail.bytes, 0)} thumbnail bytes.`
);
