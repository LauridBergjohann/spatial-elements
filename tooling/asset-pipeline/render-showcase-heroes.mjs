import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

// Capture the live scene only. Headings, links, gradients and controls remain HTML.
const output = new URL('../../apps/website/static/assets/showcase/hero/', import.meta.url);
const base = process.env.HERO_URL ?? 'http://127.0.0.1:4175';
const selected = process.argv.slice(2);
const browser = await chromium.launch({
	channel: process.env.CI ? undefined : 'chrome',
	args: ['--enable-unsafe-webgpu']
});
try {
	const segments = selected.length ? selected : ['industrial', 'workbench', 'consumer', 'exclusive'];
	for (const {segment, dark} of segments.flatMap(segment =>
		(segment === 'industrial' ? [false, true] : [false]).map(dark => ({ segment, dark }))
	)) {
		if (!/^[a-z-]+$/.test(segment)) throw new Error('Invalid segment');
		const page = await browser.newPage({ viewport: { width: 1920, height: 900 } });
		await page.addInitScript(mode => localStorage.setItem('spatial-elements-theme', mode), dark ? 'dark' : 'light');
		await page.goto(base + '/showcase/' + segment + '/?stage-test=1');
		const hero = page.locator('[data-spatial-hero][data-ready=true]');
		await hero.waitFor({ timeout: 60000 });
		// Avoid baking the automatic outline sweep into a static fallback.
		await page.waitForFunction(() => {
			const sweep = window.__stageVisualTest.getVisibilityStats().hero?.highlight;
			return sweep && !sweep.pending && !sweep.active;
		});
		await page.addStyleTag({
			content:
				'body * { visibility: hidden !important } [data-spatial-hero] canvas { visibility: visible !important }'
		});
		for (const portrait of [false, true]) {
			if (portrait) await page.setViewportSize({ width: 430, height: 932 });
			await page.evaluate(() => window.__stageVisualTest.settle(12));
			const { width, height } = await hero.boundingBox();
			const frame = await page.screenshot({
				clip: { x: 0, y: 0, width, height: Math.floor(height) }
			});
			const file =
				segment === 'playground'
					? '../../playground/hero/' + (portrait ? 'portrait' : 'desktop') + '.webp'
					: segment + (portrait ? '-portrait' : '') + (dark ? '-dark' : '') + '.webp';
			await sharp(frame)
				.webp({ quality: 90 })
				.toFile(fileURLToPath(new URL(file, output)));
			console.log(file, width, Math.floor(height));
		}
		await page.close();
	}
} finally {
	await browser.close();
}
