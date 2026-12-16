// Capture the same camera and placement tree as the overview, with no hover or card chrome.
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const selected = process.argv.slice(2);
const output = new URL('../../apps/website/static/assets/showcase/previews/', import.meta.url);
const browser = await chromium.launch({
	channel: process.env.SPATIAL_E2E_CHANNEL || 'chrome',
	args: ['--enable-unsafe-webgpu']
});
try {
	for (const theme of ['light', 'dark']) {
		const page = await browser.newPage({
			viewport: { width: 1440, height: 2240 },
			deviceScaleFactor: 1,
			colorScheme: theme,
			reducedMotion: 'reduce'
		});
		const origin = process.env.SPATIAL_PREVIEW_ORIGIN || 'http://127.0.0.1:4175';
		await page.addInitScript((mode) => localStorage.setItem('spatial-elements-theme', mode), theme);
		await page.goto(origin + '/showcase/');
		await page.locator('[data-ps-theme="' + theme + '"] #areas').waitFor();
		// Keep the overlay's layout while hiding its text and gradient. Hide
		// the entire caption for the unshifted, below-image composition.
		for (const overlay of [true, false]) {
			const width = overlay ? 512 : 576;
			const style = await page.addStyleTag({
				content: `
		#areas .catalog { grid-template-columns: repeat(2, ${width}px) !important }
		#areas .ps-card { --ps-card-media-aspect: ${width}/384 !important }
		#areas [data-ps-card-part="copy"] { ${overlay ? 'visibility: hidden' : 'display: none'} !important }
		#areas .scene-placement { grid-column: span 1 !important }
		#areas .scene-placement * { border-radius: 0 !important; box-shadow: none !important }
		#areas .scene-placement *::after, #areas .scene-placement *::before { display: none !important }
	`
			});
			const cards = page.locator('#areas [data-scene-preview]');
			if (!(await cards.count())) throw Error('No scene cards found');
			await page.waitForFunction(
				(width) =>
					Array.from(document.querySelectorAll('#areas [data-scene-preview] canvas')).every(
						(canvas) => canvas.width === width && canvas.height === 384
					),
				width,
				{ timeout: 60000 }
			);
			const posters = new Map();
			for (const card of await cards.all()) {
				const id = await card.getAttribute('data-scene-preview');
				if (!/^[a-z0-9-]+$/.test(id) || posters.has(id)) throw Error('Invalid preview ID ' + id);
				if (selected.length && !selected.includes(id)) continue;
				const canvas = card.locator('canvas');
				await canvas.waitFor({ state: 'visible', timeout: 60000 });
				await card.locator('img').waitFor({ state: 'hidden' });
				const box = await canvas.boundingBox();
				if (!box || Math.round(box.width) !== width || Math.round(box.height) !== 384)
					throw Error('Unexpected camera aspect for ' + id + ' ' + JSON.stringify(box));
				const image = await page.screenshot({
					clip: { x: Math.round(box.x), y: Math.round(box.y), width, height: 384 }
				});
				posters.set(id, await sharp(image).webp({ quality: 90 }).toBuffer());
			}
			await mkdir(output, { recursive: true });
			for (const [id, data] of posters) {
				const name = id + (overlay ? '-overlay' : '') + (theme === 'dark' ? '-dark' : '');
				await writeFile(new URL(name + '.webp', output), data);
				console.log(name, data.length);
			}
			await style.evaluate((node) => node.remove());
		}
		await page.close();
	}
} finally {
	await browser.close();
}
