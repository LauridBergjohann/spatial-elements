import { chromium } from '@playwright/test';
import { mkdir, writeFile, readdir, stat } from 'node:fs/promises';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

// Reuses the existing profiling conventions: Chrome, CDP metrics, stage-test
// counters and real wall-clock samples. Run against a production preview for timings.
const baseURL = process.env.HERO_URL ?? 'http://127.0.0.1:4175';
const output = new URL('../.artifacts/hero/', import.meta.url);
const assets = new URL('../apps/website/static/assets/playground/hero/', import.meta.url);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome', headless: true });
const report = { url: baseURL, date: new Date().toISOString(), scenarios: [], errors: [], assets: [] };
try {
	for (const [name, viewport] of [['desktop', { width: 1440, height: 900 }], ['portrait', { width: 390, height: 844 }]]) {
		const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
		page.on('pageerror', error => report.errors.push(error.message));
		const cdp = await page.context().newCDPSession(page);
		await cdp.send('Performance.enable');
		await page.goto(`${baseURL}/showcase/playground/?stage-test=1`, { timeout: 120000, waitUntil: 'domcontentloaded' });
		await page.locator('[data-spatial-hero][data-ready=true]').waitFor({ timeout: 120000 });
		await page.waitForTimeout(1000);
		if (process.argv.includes('--posters')) {
			const hide = await page.addStyleTag({ content: '[data-spatial-hero] > :not(.scene), [data-spatial-hero] nav, [data-spatial-navigation-shell], .stage-panel-native { visibility: hidden !important; }' });
			const png = await page.locator('[data-spatial-hero] canvas').screenshot();
			await sharp(png).webp({ quality: 88 }).toFile(fileURLToPath(new URL(`${name}.webp`, assets)));
			await hide.evaluate(node => node.remove());
		}
		const initial = await page.evaluate(() => window.__stageVisualTest.getVisibilityStats());
		let interaction;
		if (name === 'desktop') {
			const anchor = await page.locator('[data-hero-link="0"]').boundingBox();
			await page.mouse.move(anchor.x, anchor.y + 87);
			await page.getByRole('tooltip', { name: 'Small Police Pickup Truck' }).waitFor();
			await page.waitForTimeout(800);
			const settled = await page.evaluate(() => window.__stageVisualTest.getVisibilityStats().hero);
			await page.waitForTimeout(1000);
			const held = await page.evaluate(() => window.__stageVisualTest.getVisibilityStats().hero);
			interaction = { settled, held };
			await page.mouse.move(10, 10);
			await page.waitForTimeout(900);
		}
		const beforeScroll = await page.evaluate(() => window.__stageVisualTest.getVisibilityStats().hero);
		const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(entry => [entry.name, entry.value]));
		const before = await metrics();
		const frames = await page.evaluate(async () => {
			const durations = []; let previous;
			for (let i = 0; i <= 60; i++) {
				const time = await new Promise(resolve => requestAnimationFrame(resolve));
				if (previous) durations.push(time - previous); previous = time;
				scrollTo(0, (innerHeight - 80) * i / 60);
			}
			return durations;
		});
		await page.waitForTimeout(400);
		const after = await metrics();
		const compact = await page.evaluate(() => window.__stageVisualTest.getVisibilityStats());
		await page.waitForTimeout(1000);
		const idle = await page.evaluate(() => window.__stageVisualTest.getVisibilityStats());
		const gpu = await page.evaluate(async () => { const adapter = await navigator.gpu?.requestAdapter(); return adapter ? { vendor: adapter.info.vendor, architecture: adapter.info.architecture, device: adapter.info.device, description: adapter.info.description } : null; });
		frames.sort((a, b) => a - b);
		report.scenarios.push({ name, viewport, gpu, initial, interaction, beforeScroll, compact, idle, frameIntervalsMs: { count: frames.length, median: frames[Math.floor(frames.length / 2)], p95: frames[Math.floor(frames.length * .95)], max: frames.at(-1) }, cdpDelta: { taskDuration: after.TaskDuration - before.TaskDuration, scriptDuration: after.ScriptDuration - before.ScriptDuration, layoutCount: after.LayoutCount - before.LayoutCount, heapBytes: after.JSHeapUsedSize }, targets: await page.evaluate(() => window.__stageVisualTest.getRenderTargetStats()) });
		await page.close();
	}
	for (const file of await readdir(assets)) report.assets.push({ file, bytes: (await stat(new URL(file, assets))).size });
	await writeFile(new URL('profile.json', output), JSON.stringify(report, null, 2));
	console.log(JSON.stringify({ errors: report.errors, scenarios: report.scenarios.map(({ name, initial, compact, idle, frameIntervalsMs }) => ({ name, initial: initial.hero, compact: compact.hero, idle: idle.hero, frameIntervalsMs })), assets: report.assets }, null, 2));
} finally { await browser.close(); }
