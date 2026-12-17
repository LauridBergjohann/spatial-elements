// Compare slow parallax against the same Consumer framing on each revision.
// The second difference suppresses uniform motion. This measures luminance
// instability in two crops, not the fraction of perceptible flicker.
import { chromium } from 'playwright';
import sharp from 'sharp';

const width = 1901;
const clip = { x: 385, y: 88, width: 1150, height: 265 };
function measure(frames, x, y, w, h) {
	let squares = 0, peak = 0;
	for (let i = 1; i < frames.length - 1; i++) {
		for (let row = y; row < y + h; row++) {
			for (let col = x; col < x + w; col++) {
				const k = row * clip.width + col;
				const d = frames[i - 1][k] - 2 * frames[i][k] + frames[i + 1][k];
				squares += d * d;
				peak = Math.max(peak, Math.abs(d));
			}
		}
	}
	return { rms: Math.sqrt(squares / ((frames.length - 2) * w * h)), peak };
}

const browser = await chromium.launch({
	channel: process.env.SPATIAL_E2E_CHANNEL || 'chrome',
	args: ['--enable-unsafe-webgpu']
});
try {
	const page = await browser.newPage({
		viewport: { width, height: 762 }, deviceScaleFactor: 1,
		colorScheme: 'light', reducedMotion: 'no-preference'
	});
	const base = process.env.SPATIAL_PREVIEW_ORIGIN || 'http://127.0.0.1:4175';
	await page.goto(base + '/showcase/consumer/?stage-test=1');
	const hero = page.locator('[data-spatial-hero][data-ready=true]').first();
	await hero.waitFor({ timeout: 60000 });
	if (Math.round((await hero.boundingBox()).width) !== width)
		throw new Error('The measured crops require a 1901px wide hero.');
	const frames = [];
	for (let i = 0; i < 19; i++) {
		const x = 690 + 10 * i;
		await page.mouse.move(x, 201);
		await page.waitForFunction(
			(target) => {
				const { motion } = window.__stageVisualTest.getVisibilityStats().hero;
				return Math.abs(motion[0] - target) < 0.0001;
			},
			(2 * x / width - 1) * 2.1,
			{ timeout: 10000 }
		);
		// Allow the last settled pose to reach the compositor before sampling.
		await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
		frames.push(await sharp(await page.screenshot({ clip })).greyscale().raw().toBuffer());
	}
	console.log(JSON.stringify({
		stem: measure(frames, 218, 155, 100, 77),
		shelf: measure(frames, 769, 1, 190, 154)
	}, null, 2));
} finally {
	await browser.close();
}
