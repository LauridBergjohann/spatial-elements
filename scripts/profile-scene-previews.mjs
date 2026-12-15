// Run against a built local website. Measures browser frame intervals, not GPU completion.
import { chromium } from 'playwright';
const browser = await chromium.launch({
	channel: process.env.SPATIAL_E2E_CHANNEL || 'chrome',
	args: ['--enable-unsafe-webgpu']
});
try {
	const page = await browser.newPage({
		viewport: { width: 1440, height: 900 },
		deviceScaleFactor: 1
	});
	const origin = process.env.SPATIAL_PREVIEW_ORIGIN || 'http://127.0.0.1:4175';
	// Count first submissions independently of the polling interval and the
	// extra second allowed for the idle snapshot. This is DOM readiness, not
	// a GPU fence. Use a fresh browser context for each cold comparison.
	await page.addInitScript(() => {
		const ready = (window.cardReady = []);
		const longTasks = (window.cardLoadTasks = []);
		new PerformanceObserver((list) => longTasks.push(...list.getEntries())).observe({
			type: 'longtask',
			buffered: true
		});
		const observer = new MutationObserver(() => {
			const count = document.querySelectorAll('#areas [data-scene-preview][data-live]').length;
			while (ready.length < count) ready.push(Math.round(performance.now()));
			if (count === 5) observer.disconnect();
		});
		observer.observe(document, { subtree: true, attributeFilter: ['data-live'] });
	});
	await page.goto(origin + '/showcase/?stage-test=1');
	const ready = async () => {
		await page.waitForFunction(
			() => document.querySelectorAll('#areas [data-scene-preview][data-live]').length === 5,
			undefined,
			{ timeout: 60000 }
		);
		await page.waitForTimeout(1000);
	};
	const snapshot = () =>
		page.evaluate(() => {
			const api = window.__stageVisualTest;
			const { loadTimings, ...assets } = api.getCatalogStats();
			const views = api.getVisibilityStats().scenePreviews.views;
			return {
				resident: views.filter((v) => v.ready).length,
				active: views.filter((v) => v.visible).length,
				passes: views.map((v) => v.renderPasses),
				motion: views.map((v) => v.motion?.map((n) => Number(n.toFixed(2)))),
				buffers: views.map((v) => [v.bufferWidth, v.bufferHeight]),
				stageTargets: api.getRenderTargetStats().liveTargets,
				canvases: document.querySelectorAll('canvas').length,
				pending: api.getRenderActivity().pendingRenderFrame,
				assets
			};
		});
	const start = (navigation) =>
		page.evaluate((navigation) => {
			window.sceneNavigationTime = null;
			if (navigation)
				window.addEventListener(
					navigation,
					() => {
						window.sceneNavigationTime = performance.now();
					},
					{ once: true, capture: true }
				);
			const frames = (window.sceneSamples = []);
			const record = () => {
				if (window.sceneSamples !== frames) return;
				frames.push([performance.now(), !!document.querySelector('[data-scene-entrance]')]);
				requestAnimationFrame(record);
			};
			record();
		}, navigation);
	const stop = () =>
		page.evaluate(() => {
			const all = window.sceneSamples;
			window.sceneSamples = null;
			const flight = all.filter((f) => f[1]);
			const data = flight.length ? flight : all;
			const gaps = data
				.slice(1)
				.map((f, i) => f[0] - data[i][0])
				.sort((a, b) => a - b);
			const timing = {};
			if (flight.length && window.sceneNavigationTime != null) {
				const { dataReady, captured } = window.__stageVisualTest.getNavigationTimings();
				timing.route = Math.round(dataReady - window.sceneNavigationTime);
				timing.capture = Math.round(captured - dataReady);
				timing.commitToFrame = Math.round(data[0][0] - captured);
			}
			return {
				...timing,
				frames: data.length,
				flight: !!flight.length,
				start: Math.round(data[0][0] - (window.sceneNavigationTime ?? all[0][0])),
				duration: Math.round(data.at(-1)[0] - data[0][0]),
				median: Math.round(gaps[Math.floor(gaps.length / 2)]),
				p95: Math.round(gaps[Math.floor(gaps.length * 0.95)]),
				max: Math.round(gaps.at(-1))
			};
		});
	await ready();
	const system = await page.evaluate(async () => {
		const adapter = await navigator.gpu.requestAdapter();
		return {
			vendor: adapter.info.vendor,
			architecture: adapter.info.architecture,
			dpr: devicePixelRatio,
			width: innerWidth,
			height: innerHeight,
			readyMs: window.cardReady,
			blockingMs: Math.round(
				window.cardLoadTasks
					.filter((entry) => entry.startTime < window.cardReady.at(-1))
					.reduce((sum, entry) => sum + Math.max(0, entry.duration - 50), 0)
			),
			encodedBytes: performance
				.getEntriesByType('resource')
				.reduce((n, r) => n + r.encodedBodySize, 0),
			transfer: performance.getEntriesByType('resource').reduce((n, r) => n + r.transferSize, 0)
		};
	});
	console.log(JSON.stringify({ version: browser.version(), system, idle: await snapshot() }));
	await page.waitForTimeout(1500);
	console.log(JSON.stringify({ rest: await snapshot() }));
	const media = page.locator('[data-scene-preview=consumer]');
	const rect = await media.boundingBox();
	await start();
	await page.mouse.move(rect.x + rect.width * 0.12, rect.y + rect.height * 0.42);
	await page.waitForTimeout(200);
	await page.mouse.move(rect.x + rect.width * 0.9, rect.y + rect.height * 0.22, { steps: 30 });
	await page.waitForTimeout(600);
	console.log(JSON.stringify({ hover: await stop(), end: await snapshot() }));
	await page.mouse.move(8, 270);
	await page.waitForTimeout(600);
	console.log(JSON.stringify({ beforeSensor: await snapshot() }));
	await start();
	await page.evaluate(async () => {
		const send = (gamma) =>
			dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 40, gamma }));
		for (let i = 0; i < 36; i++) {
			send(i < 6 ? 0 : i - 6);
			await new Promise(requestAnimationFrame);
		}
	});
	await page.waitForTimeout(650);
	console.log(JSON.stringify({ sensor: await stop(), end: await snapshot() }));
	for (let round = 1; round <= 3; round++) {
		await page.mouse.move(rect.x + rect.width * 0.65, rect.y + rect.height * 0.37);
		await page.waitForTimeout(500);
		await start('click');
		await page.mouse.down();
		await page.mouse.up();
		await page.locator('[data-spatial-hero][data-ready=true]').waitFor();
		const capture = await stop();
		await page.waitForTimeout(1300);
		console.log(JSON.stringify({ round, capture, hero: await snapshot() }));
		await start('popstate');
		await page.goBack();
		await page.mouse.move(8, 270);
		await ready();
		console.log(JSON.stringify({ round, returning: await stop(), back: await snapshot() }));
	}
} finally {
	await browser.close();
}
