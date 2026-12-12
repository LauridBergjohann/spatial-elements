import { chromium } from '@playwright/test';
import { dirname } from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';

// Measure the page's actual animation clock, including route binding before playback.
const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome' });
const results = [];
try {
	const output = process.argv[2] ?? '.artifacts/hero/transition.json';
	await mkdir(dirname(output), { recursive: true });
	const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
	page.on('pageerror', (e) => console.error(e.message));
	await page.goto(
		(process.env.HERO_URL ?? 'http://127.0.0.1:4175') + '/showcase/playground/?stage-test=1'
	);
	const hero = page.locator('[data-spatial-hero][data-ready=true]');
	await hero.waitFor({ timeout: 60000 });
	await page.evaluate(() => {
		let start, samples, previous;
		let tasks = [];
		if (PerformanceObserver.supportedEntryTypes.includes('longtask'))
			new PerformanceObserver((list) => {
				for (const t of list.getEntries()) tasks.push([t.startTime, t.duration]);
			}).observe({ type: 'longtask' });
		function begin() {
			start = performance.now();
			samples = [];
			previous = undefined;
			const epoch = start;
			function sample() {
				if (epoch !== start || !samples) return;
				const at = performance.now(),
					d = document.querySelector('.stage').dataset;
				const state = window.__stageVisualTest.getSpatialCapture();
				const progress = state?.progress;
				if (previous !== undefined || d.catalogTransition) {
					samples.push([Math.round(at - start), d.catalogTransition, progress, state?.frames]);
					previous = d.catalogTransition;
					if (!previous) return;
				}
				requestAnimationFrame(sample);
			}
			requestAnimationFrame(sample);
		}
		window.addEventListener(
			'click',
			(e) => {
				if (e.target.closest('[data-hero-link]')) begin();
			},
			true
		);
		window.addEventListener('popstate', begin, true);
		window.report = () => {
			const t = window.__stageVisualTest.getNavigationTimings();
			const timing = Object.fromEntries(
				['dataReady', 'captured', 'restoring', 'bound'].map((k) => [k, Math.round(t[k] - start)])
			);
			const moving = samples.filter((s) => s[2] > 0 && s[2] < 1);
			const times = moving.map((s) => s[0]);
			const gaps = times
				.slice(1)
				.map((t, i) => t - times[i])
				.sort((a, b) => a - b);
			const result = {
				...timing,
				first: times[0],
				end: samples.at(-1)?.[0],
				frames: times.length,
				median: gaps[Math.floor(gaps.length / 2)],
				max: gaps.at(-1),
				decision: document.querySelector('.stage').dataset.catalogTransitionDecision,
				tasks: tasks
					.filter(([s]) => s >= start - 3)
					.map(([s, d]) => [Math.round(s - start), Math.round(d)]),
				samples
			};
			samples = null;
			return result;
		};
	});
	const report = async (direction) => {
		await page.waitForFunction(() => !document.querySelector('[data-catalog-transition]'));
		await page.waitForTimeout(900);
		const { samples, ...timing } = await page.evaluate(() => window.report());
		console.log(direction, JSON.stringify(timing));
		if (!timing.first || timing.decision !== 'animating')
			throw new Error('No moving model for ' + direction);
		results.push({ direction, ...timing, samples });
	};
	for (let i = 0; i < Number(process.env.ROUNDS ?? 3); i++) {
		const index = Number(process.env.CAR ?? 0);
		const box = await hero.locator('[data-hero-link="' + index + '"]').boundingBox();
		const x = box.x,
			y = box.y + [87, 116, 139][index];
		await page.mouse.move(x, y);
		await page.waitForTimeout(1100);
		await page.mouse.click(x, y);
		await page.waitForURL(/brick-police/);
		await page.waitForSelector('[data-spatial-element-root]');
		await report('forward');
		await page.waitForFunction(() => window.__stageVisualTest.getSequence()?.effective?.ready);
		await page.waitForTimeout(850);
		await page.goBack();
		await hero.waitFor();
		await report('return');
	}
	await writeFile(output, JSON.stringify(results, null, 2));
} finally {
	await browser.close();
}
