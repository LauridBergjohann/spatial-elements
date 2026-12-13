import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const output = '.artifacts/hero-highlight/';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome' });
const segments = process.argv.slice(2);
try {
	for (const segment of segments.length
		? segments
		: ['playground', 'industrial', 'consumer', 'workbench', 'exclusive']) {
		const page = await browser.newPage({ viewport: { width: 1700, height: 900 } });
		page.on('console', (m) => {
			if (m.type() === 'error') console.error(m.text().slice(0, 320));
		});
		page.on('pageerror', (e) => console.error(e.message.slice(0, 300)));
		const hero = page.locator('[data-spatial-hero]');
		const stats = () => page.evaluate(() => window.__stageVisualTest.getVisibilityStats().hero);
		const shot = async (label) => {
			const file = output + segment + '-' + label;
			const data = await page.screenshot({ path: file + '.png' });
			await sharp(data)
				.resize({ width: 840, withoutEnlargement: true })
				.toFile(file + '-small.png');
		};
		await page.goto(
			(process.env.HERO_URL ?? 'http://127.0.0.1:4175') + '/showcase/' + segment + '/?stage-test=1'
		);
		await page.locator('[data-spatial-hero][data-ready=true]').waitFor({ timeout: 60000 });
		await page.waitForFunction(
			() => {
				const hint = window.__stageVisualTest.getVisibilityStats().hero?.highlight;
				return hint?.starts === 1 && !hint.active;
			},
			undefined,
			{ timeout: 15000 }
		);
		const idle = await stats();
		await page.waitForTimeout(400);
		console.log(
			segment,
			JSON.stringify(idle),
			'idle passes',
			(await stats()).renderPasses - idle.renderPasses
		);
		await shot('idle');
		const scan = hero.locator('.scan');
		// Freeze only the animation timestamp in this test page. Stage frames still use real RAF.
		await scan.evaluate((button) => {
			window.time = performance.now();
			performance.now = () => window.time;
			button.click();
		});
		for (const [name, ms] of [
			['start', 318],
			['middle', 550],
			['end', 779],
			['done', 1600]
		]) {
			await page.evaluate(
				(t) => {
					return new Promise((resolve) => {
						const stop = window.time + t;
						function advance() {
							window.time = Math.min(stop, window.time + 40);
							if (window.time < stop) requestAnimationFrame(advance);
							else resolve();
						}
						requestAnimationFrame(advance);
					});
				},
				ms - { start: 0, middle: 318, end: 550, done: 779 }[name]
			);
			await page.waitForTimeout(420);
			await shot(name);
			console.log(segment, name, JSON.stringify((await stats()).outline));
		}
		await page.evaluate(() => {
			delete performance.now;
			window.scrollTo(0, 1200);
		});
		await page.waitForTimeout(450);
		await shot('compact');
		for (const [name, width, height] of [
			['portrait', 390, 844],
			['landscape', 844, 390]
		]) {
			await page.evaluate(() => scrollTo(0, 0));
			await page.setViewportSize({ width, height });
			await page.waitForTimeout(600);
			await shot(name);
			const pos = await scan.boundingBox();
			console.log(segment, name, pos, await hero.locator('.scroll').boundingBox());
		}
		if (segment === 'industrial') {
			// Start at portrait size with a real clock and a fresh sensor baseline.
			await page.setViewportSize({ width: 390, height: 844 });
			// A laptop's live sensor can interleave with synthetic samples and trigger
			// the abrupt-motion filter. Keep only the test stream on this page.
			await page.addInitScript(() => {
				window.addEventListener(
					'deviceorientation',
					(event) => {
						if (event.isTrusted) event.stopImmediatePropagation();
					},
					true
				);
			});
			await page.reload();
			await page.locator('[data-spatial-hero][data-ready=true]').waitFor({ timeout: 60000 });
			await page.waitForFunction(() => {
				const hint = window.__stageVisualTest.getVisibilityStats().hero?.highlight;
				return hint?.starts === 1 && !hint.active;
			});
			await page.waitForTimeout(500);
			for (const side of [1, -1]) {
				await page.evaluate(async (sign) => {
					for (let i = 0; i < 16; i++) {
						window.dispatchEvent(
							new DeviceOrientationEvent('deviceorientation', {
								alpha: 0,
								beta: 40 + i * 0.4 * sign,
								gamma: i * sign
							})
						);
						await new Promise((resolve) => setTimeout(resolve, 42));
					}
				}, side);
				await page.waitForFunction(
					(sign) => window.__stageVisualTest.getVisibilityStats().hero.motion[0] * sign > 0.7,
					side,
					{ timeout: 5000 }
				);
				await page.waitForTimeout(480);
				await shot('tilt' + side);
				console.log('sensor', side, (await stats()).motion);
			}
		}
		await page.close();
	}
} finally {
	await browser.close();
}
