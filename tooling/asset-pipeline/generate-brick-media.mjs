import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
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
for (const size of ['Micro', 'Medi', 'Maxi']) {
	const id = `brick-police-${size.toLowerCase()}`;
	const views = [
		['', 'studio', 'Studio view', 'front three-quarter studio rendering'],
		...(size === 'Micro'
			? [['_1', 'front', 'Front view', 'closer front three-quarter rendering']]
			: []),
		['_2', 'cabin', 'Cabin and cargo', 'overhead rendering showing the cabin and cargo area'],
		[
			'_3',
			'accessories',
			'Removable accessories',
			'rear rendering with the cargo box open and accessories beside the car'
		],
		...(size === 'Micro'
			? [['_Back', 'rear', 'Rear view', 'rear three-quarter studio rendering']]
			: []),
		['_cover', 'diorama', 'Diorama', 'rendering in a rocky brick-built landscape']
	];
	const images = [];
	for (const [suffix, view, label, description] of views) {
		const filename = `Police Car ${size}${suffix}.png`;
		const input = await fs.readFile(path.join(source, filename));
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
				.webp({ quality, alphaQuality: 100, effort: 6 })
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
			alt: `Police Car ${size}: ${description}.`,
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
	assets.push({ id, images });
}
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
