import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const dir = '.artifacts/environment/' + (process.argv[2] ?? 'after');
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome' });
const results = [];
try {
	for (const [segment, id, n] of [
		['playground', 'brick-police-maxi', 2],
		['workbench', 'zyklop-speed', 1],
		['workbench', 'kraftform-kompakt', 0],
		['workbench', 'joker', 3],
		['industrial', 'item-shelving', 0]
	]) {
		if (process.env.ONLY && !process.env.ONLY.includes(id)) continue;
		for (let cold = 0; cold < (id === 'brick-police-maxi' ? 2 : 1); cold++) {
			const page = await browser.newPage({
				viewport: { width: 1440, height: 900 },
				deviceScaleFactor: 1
			});
			page.on('pageerror', (e) => console.error(e.message.slice(0, 200)));
			await page.addInitScript(() =>
				window.addEventListener('deviceorientation', (e) => e.stopImmediatePropagation(), true)
			);
			const cdp = await page.context().newCDPSession(page);
			const root = (process.env.HERO_URL ?? 'http://127.0.0.1:4175') + '/showcase/' + segment + '/';
			await page.goto(root + '?stage-test=1');
			const hero = page.locator('[data-spatial-hero][data-ready=true]');
			const ready = async () => {
				await hero.waitFor({ timeout: 60000 });
				await page.waitForFunction(() => !document.querySelector('[data-catalog-transition]'));
				await page.waitForTimeout(1700);
			};
			await ready();
			const snap = (label) => page.screenshot({ path: dir + '/' + id + '-' + label + '.png' });
			if (!cold) await snap('start');
			const begin = () =>
				page.evaluate(() => {
					const api = window.__stageVisualTest;
					window.measurement = {
						t: performance.now(),
						frames: [],
						stats: api.getVisibilityStats()
					};
					const m = window.measurement;
					function loop() {
						if (m !== window.measurement) return;
						const c = api.getSpatialCapture();
						if (c?.live) m.lastWorld = c.environment;
						const d = document.querySelector('[data-catalog-transition]');
						const now = performance.now() - m.t;
						m.frames.push([now, c?.progress, c?.frames, !!d, c?.live]);
						if (!m.first && (c?.frames || c?.live)) m.first = now;
						if (d) m.seen = true;
						if (m.seen && !d && !m.end) {
							m.end = now;
							return;
						}
						requestAnimationFrame(loop);
					}
					requestAnimationFrame(loop);
				});
			const collect = async (kind, i) => {
				const r = await page.evaluate(() => {
					const m = window.measurement;
					window.measurement = null;
					const api = window.__stageVisualTest,
						stats = api.getVisibilityStats();
					const frames = m.frames.filter(([at]) => !m.end || at <= m.end);
					const gaps = frames
						.slice(1)
						.map(([v], i) => v - frames[i][0])
						.sort((a, b) => a - b);
					const targets = api.getRenderTargetStats();
					return {
						flight: m.lastWorld,
						worldPasses: stats.environment
							? stats.environment.passes - (m.stats.environment?.passes ?? 0)
							: undefined,
						shadowUpdates: stats.environment
							? stats.environment.shadows - (m.stats.environment?.shadows ?? 0)
							: undefined,
						first: m.first,
						end: m.end,
						median: gaps[Math.floor(gaps.length / 2)],
						p95: gaps[Math.floor(0.95 * gaps.length)],
						live: frames.filter((f) => f[4]).length,
						frames,
						passes: stats.stageModelRenderPasses - m.stats.stageModelRenderPasses,
						stats,
						assets: api.getCatalogStats(),
						targets,
						bytes: performance.getEntriesByType('resource').reduce((n, r) => n + r.transferSize, 0)
					};
				});
				const { jsEventListeners } = await cdp.send('Memory.getDOMCounters');
				// Keep forced GC outside the primary series. A second run can remove
				// detached listeners awaiting collection from the raw CDP counters.
				if (process.env.PROFILE_GC && kind === 'back') {
					await cdp.send('HeapProfiler.collectGarbage');
					const counters = await cdp.send('Memory.getDOMCounters');
					r.afterGc = counters.jsEventListeners;
					r.nodesAfterGc = counters.nodes;
					console.log('After GC', id, i, counters);
				}

				results.push({ id, kind, cold, i, jsEventListeners, ...r });
				console.log(id, kind, cold, i, r.first, r.end, r.median, r.p95, r.live, r.passes);
				await writeFile(
					dir + '/data.json',
					JSON.stringify({ browser: browser.version(), results })
				);
			};
			const cycles = cold ? 1 : Number(process.env.ROUNDS ?? (id === 'brick-police-maxi' ? 10 : 1));
			for (let i = 0; i < cycles; i++) {
				await begin();
				await hero.locator('[data-hero-link="' + n + '"]').evaluate((a) => a.click());
				await page.waitForURL((u) => u.pathname.includes('/' + id + '/'), { timeout: 30000 });
				await page.waitForFunction(() => !document.querySelector('[data-catalog-transition]'));
				await page.waitForTimeout(850);
				await collect('enter', i);
				if (!cold && (!i || process.env.PROFILE_ORBIT)) {
					if (!i) await snap('detail');
					await begin();
					await page.waitForTimeout(500);
					await collect('idle', i);
					await begin();
					await page.mouse.move(300, 400);
					await page.mouse.down();
					await page.mouse.move(525, 470, { steps: 20 });
					await page.mouse.up();
					await page.waitForTimeout(250);
					await collect('orbit', i);
					await begin();
					await page.mouse.wheel(0, 580);
					await page.waitForTimeout(700);
					await collect('scroll', i);
					await page.evaluate(() => scrollTo(0, 0));
					await page.waitForTimeout(750);
				}
				await begin();
				await page.goBack();
				await ready();
				await collect('back', i);
			}
			if (process.env.PROFILE_GC && cycles >= 4) {
				const returns = results.filter(
					(r) => r.id === id && r.kind === 'back' && r.cold === cold && r.i > 0
				);
				for (const metric of [
					(r) => r.afterGc,
					(r) => r.nodesAfterGc,
					(r) => r.targets.liveTargets,
					(r) => r.assets.activeLeases,
					(r) => r.assets.activeInstances
				]) {
					const series = returns.map(metric);
					if (series.every((v, i) => !i || v > series[i - 1])) {
						throw Error('Continuous growth after warm-up ' + metric + ' ' + series.join(', '));
					}
				}
			}
			await page.close();
		}
	}
} finally {
	await browser.close();
}
