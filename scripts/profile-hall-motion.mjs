// Compare identical, evenly spaced poses independent of display refresh rate.
// The second difference highlights brightness changes that break smooth motion.
import { chromium } from 'playwright';
import sharp from 'sharp';

const browser = await chromium.launch({
	channel: process.env.SPATIAL_E2E_CHANNEL || 'chrome',
	args: ['--enable-unsafe-webgpu']
});
try {
	const page = await browser.newPage({
		viewport: { width: 1440, height: 900 },
		deviceScaleFactor: 1,
		reducedMotion: 'no-preference'
	});
	const base = process.env.SPATIAL_PREVIEW_ORIGIN || 'http://127.0.0.1:4175';
	await page.goto(base + '/showcase/?stage-test=1');
	const hall = page.locator('#areas [data-scene-preview=industrial][data-live]');
	await hall.waitFor({ timeout: 60000 });
	await page.waitForTimeout(1400);
	const rect = await hall.boundingBox();
	const card = await page
		.locator('#areas .ps-card')
		.filter({ has: page.locator('[data-scene-preview=industrial]') })
		.boundingBox();
	const clip = {
		x: Math.round(rect.x) + 15,
		y: Math.round(rect.y) + 3,
		width: Math.floor(rect.width) - 30,
		height: 72
	};
	const frames = [];
	for (let i = 0; i < 18; i++) {
		const x = card.x + card.width * (0.17 + (0.66 * i) / 17),
			y = card.y + card.height * 0.34;
		await page.mouse.move(x, y);
		const target = ((2 * (x - card.x)) / card.width - 1) * 2.25;
		await page.waitForFunction(
			(t) => {
				const scene = window.__stageVisualTest
					.getVisibilityStats()
					.scenePreviews.views.find((view) => view.occurrence.includes('industrial'));
				return Math.abs(t - scene?.motion?.[0]) < 0.002;
			},
			target,
			{ timeout: 10000 }
		);
		frames.push(
			await sharp(await page.screenshot({ clip }))
				.greyscale()
				.raw()
				.toBuffer()
		);
	}
	let delta = 0,
		large = 0,
		total = 0;
	for (let i = 1; i < frames.length - 1; i++) {
		for (let j = 0; j < frames[i].length; j++) {
			const error = Math.abs(frames[i - 1][j] + frames[i + 1][j] - 2 * frames[i][j]);
			delta += error;
			large += Number(error > 8);
			total++;
		}
	}
	console.log(
		JSON.stringify({
			meanAbsoluteSecondDifference: delta / total,
			fractionOverEight: large / total,
			samples: total
		})
	);
} finally {
	await browser.close();
}
