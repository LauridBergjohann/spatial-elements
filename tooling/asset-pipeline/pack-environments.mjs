// Keep the full equirectangular resolution. Three stacked monochrome planes
// avoid chroma subsampling and keep bright, small reflections in the source.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { FloatType } from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const root = new URL('../../apps/website/static/assets/', import.meta.url);
for (const name of [
	'environments/studio',
	'playground/hero/room',
	'showcase/hero/hall',
	'showcase/hero/poly_haven_studio',
	'showcase/hero/small_workshop'
]) {
	const bytes = await readFile(new URL(name + '.hdr', root));
	const { data, width, height } = new HDRLoader()
		.setDataType(FloatType)
		.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
	const size = width * height,
		planes = Buffer.alloc(size * 3);
	for (let c = 0; c < 3; c++)
		for (let i = 0; i < size; i++) {
			const log = Math.log2(1 + 64 * data[4 * i + c]);
			if (log > 20) throw Error('Radiance outside packed range for ' + name);
			planes[c * size + i] = Math.round((log * 255) / 20);
		}
	const encoded = await sharp(planes, { raw: { width, height: 3 * height, channels: 1 } })
		.webp({ quality: 97, effort: 6 })
		.toBuffer();
	const pixels = await sharp(encoded).greyscale().raw().toBuffer();
	let worst = 0;
	for (let c = 0; c < 3; c++) {
		let a = 0,
			b = 0;
		for (let i = 0; i < size; i++) {
			const w = Math.sin((Math.PI * (Math.floor(i / width) + 0.5)) / height);
			a += data[4 * i + c] * w;
			b += ((2 ** ((pixels[c * size + i] * 20) / 255) - 1) / 64) * w;
		}
		worst = Math.max(worst, Math.abs(b / a - 1));
	}
	console.log(
		name,
		width,
		height,
		bytes.length,
		encoded.length,
		'max relative channel energy drift',
		worst
	);
	if (worst > 0.025) throw Error('Lighting energy mismatch');
	await writeFile(new URL(name + '.loghdr.webp', root), encoded);
}
// Use a high quality, mip-scale copy for the worktop's finer-than-screen grain.
await sharp(fileURLToPath(new URL('showcase/hero/plywood-diff.webp', root)))
	.resize({ width: 1536, withoutEnlargement: true })
	.webp({ quality: 88, effort: 6 })
	.toFile(fileURLToPath(new URL('showcase/hero/plywood-finish.webp', root)));
