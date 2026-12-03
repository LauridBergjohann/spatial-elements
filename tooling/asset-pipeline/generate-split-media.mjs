import { readdir, readFile, mkdir, writeFile, copyFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';

// AVIF sequences need a browser decoder on Windows. Keep the supplied animations
// unchanged and capture a still for prefers-reduced-motion, without shipping a decoder.
const source = resolve(
	process.argv.find((arg) => arg.startsWith('--source='))?.slice(9) ?? '../assets/split-section'
);
const destination = resolve('apps/website/static/assets/showcase/zyklop-speed/features');
await mkdir(destination, { recursive: true });
const browser = await chromium.launch({ channel: process.env.SPATIAL_E2E_CHANNEL });
const page = await browser.newPage({ viewport: { width: 832, height: 832 }, deviceScaleFactor: 1 });
const report = [];
try {
	for (const name of (await readdir(source))
		.filter((name) => /^zyklop_.*\.(avif|webp)$/.test(name))
		.sort()) {
		const bytes = await readFile(resolve(source, name));
		await copyFile(resolve(source, name), resolve(destination, name));
		let still;
		if (name.endsWith('.avif')) {
			await page.setContent(
				'<style>body{margin:0}img{display:block;width:832px;height:832px}</style><img alt="">'
			);
			await page.locator('img').evaluate(
				async (img, url) => {
					img.src = url;
					await img.decode();
				},
				`data:image/avif;base64,${bytes.toString('base64')}`
			);
			still = name.replace('.avif', '-still.webp');
			await sharp(await page.locator('img').screenshot())
				.webp({ quality: 90 })
				.toFile(resolve(destination, still));
		}
		report.push({ file: name, sha256: createHash('sha256').update(bytes).digest('hex'), still });
	}
} finally {
	await browser.close();
}
await writeFile(
	resolve(destination, 'sources.json'),
	JSON.stringify(
		{
			source:
				'User-supplied Wera feature media in assets/split-section; original files retained unchanged.',
			files: report
		},
		null,
		2
	) + '\n'
);
