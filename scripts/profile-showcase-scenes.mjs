import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

// Run against a production preview with Chrome WebGPU enabled. Each route starts cold.
const baseURL = process.env.HERO_URL ?? 'http://127.0.0.1:4175';
const out = fileURLToPath(new URL('../.artifacts/showcase-heroes/', import.meta.url));
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome' });
const report = {};
const segments = process.argv.slice(2);
try {
	for (const segment of segments.length
		? segments
		: ['industrial', 'workbench', 'consumer', 'exclusive']) {
		const page = await browser.newPage({ viewport: { width: 1920, height: 900 } });
		const errors = [];
		page.on('pageerror', (e) => errors.push(e.message));
		page.on('console', (m) => {
			if (m.type() === 'error') errors.push(m.text().slice(0, 200));
		});
		await page.addInitScript(() => performance.setResourceTimingBufferSize(4000));
		await page.goto(baseURL + '/showcase/' + segment + '/?stage-test=1');
		const hero = page.locator('[data-spatial-hero]');
		const ready = async () => {
			await page.locator('[data-spatial-hero][data-ready=true]').waitFor({ timeout: 60000 });
			await page.locator('[data-catalog-transition]').waitFor({ state: 'detached' });
			await page.waitForTimeout(800);
		};
		const sample = () =>
			page.evaluate(() => {
				const api = window.__stageVisualTest,
					t = api.getRenderTargetStats(),
					a = api.getRenderActivity();
				const h = api.getVisibilityStats().hero;
				return {
					passes: h?.renderPasses,
					instances: h?.instances,
					active: a?.preparation.activeInstances,
					targets: t.liveTargets,
					environment: t.targets
						.filter((x) => x.owner === 'environment')
						.map((x) => [x.width, x.height]),
					motion: h?.motion
				};
			});
		const shot = async (label) => {
			const img = await page.screenshot({ path: out + segment + '-' + label + '.png' });
			await sharp(img)
				.resize({ width: 900, withoutEnlargement: true })
				.png()
				.toFile(out + segment + '-' + label + '-small.png');
		};
		await ready();
		const data = (report[segment] = { errors });
		data.assets = await page.evaluate(() => {
			const ids = Array.from(document.querySelectorAll('[data-hero-link]'), (n) =>
				n.pathname.split('/').at(-2)
			);
			return performance
				.getEntriesByType('resource')
				.filter(
					(e) =>
						e.name.includes('/assets/showcase/hero/') ||
						ids.some((id) => e.name.endsWith('/' + id + '-high.glb'))
				)
				.map((e) => ({ file: e.name.split('/').at(-1), bytes: e.encodedBodySize }));
		});
		data.initial = await sample();
		await page.waitForTimeout(800);
		data.idle = await sample();
		await shot('desktop');
		const height = (await hero.boundingBox()).height,
			range = height - 80;
		if (segment === 'industrial') {
			for (const [label, x] of [
				['left', 12],
				['right', 1908],
				['centre', 960]
			]) {
				await page.mouse.move(x, 300);
				await page.waitForTimeout(850);
				await shot(label);
			}
			await page.evaluate(() => scrollTo(0, 260));
			await page.waitForTimeout(600);
			await shot('half');
		}
		await page.evaluate((y) => scrollTo(0, y), range + 120);
		await page.waitForTimeout(700);
		await shot('compact');
		await page.evaluate(() => scrollTo(0, 0));
		await page.waitForTimeout(550);
		await page.setViewportSize({ width: 1366, height: 768 });
		await page.waitForTimeout(650);
		await shot('laptop');
		await page.setViewportSize({ width: 2560, height: 900 });
		await page.waitForTimeout(650);
		await shot('wide');
		await page.setViewportSize({ width: 390, height: 844 });
		await page.emulateMedia({ colorScheme: 'dark' });
		await page.evaluate(() => sessionStorage.setItem('spatial-elements-theme', 'dark'));
		await page.reload();
		await ready();
		await shot('mobile');
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.waitForTimeout(700);
		data.returns = [await sample()];
		for (let i = 0; i < 2; i++) {
			const first = hero.locator('[data-hero-link]').first();
			const dest = await first.getAttribute('href');
			await first.evaluate((n) => n.click());
			await page.waitForURL((u) => u.pathname === dest);
			await page.locator('[data-catalog-transition]').waitFor({ state: 'detached' });
			await page.waitForTimeout(550);
			await page.goBack();
			await ready();
			data.returns.push(await sample());
		}
		console.log(segment, JSON.stringify(data));
		await writeFile(out + segment + '.json', JSON.stringify(data, null, 2) + '\n');
		await page.close();
	}
} finally {
	await browser.close();
}
