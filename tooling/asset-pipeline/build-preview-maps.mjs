// Mips for small, interactive scene cards. Keep colour and material channels
// separate so heroes can promote each map without changing shader variants.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';

const root = new URL('../../apps/website/static/assets/', import.meta.url);
const out = new URL('showcase/hero/cards/', root);
await mkdir(out, { recursive: true });

for (const [prefix, files] of [
	['playground/hero/', ['wood', 'wood-normal', 'wood-roughness']],
	[
		'showcase/hero/',
		[
			'plywood-finish',
			'plywood-nor_gl',
			'plywood-rough',
			'oak_veneer_03-diff',
			'oak_veneer_03-nor_gl',
			'oak_veneer_03-rough',
			'assembly-floor'
		]
	]
]) {
	for (const name of files) {
		if (process.argv[2] && process.argv[2] !== name) continue;
		const detail = /normal|rough|nor_gl/.test(name);
		const path = name + '.webp';
		const { size } = await sharp(fileURLToPath(new URL(prefix + path, root)))
			.resize(detail ? 384 : 768, undefined, { withoutEnlargement: true })
			.webp({ quality: detail ? 84 : 87, effort: 6 })
			.toFile(fileURLToPath(new URL(path, out)));
		console.log(name, size);
	}
}
