// Frame pacing during continuous input, separately from startup and navigation.
// Run against the same production preview as profile-scene-previews.mjs.
import { chromium } from 'playwright';

const browser = await chromium.launch({
	channel: process.env.SPATIAL_E2E_CHANNEL || 'chrome',
	args: ['--enable-unsafe-webgpu']
});
try {
	for (const mobile of [false, true]) {
		const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 };
		const page = await browser.newPage({
			viewport,
			hasTouch: mobile,
			isMobile: mobile,
			deviceScaleFactor: 1
		});
		const origin = process.env.SPATIAL_PREVIEW_ORIGIN || 'http://127.0.0.1:4175';
		await page.goto(origin + '/showcase/?stage-test=1');
		await page.waitForFunction(
			(n) => document.querySelectorAll('#areas [data-scene-preview][data-live]').length >= n,
			mobile ? 2 : 5,
			{ timeout: 60000 }
		);
		await page.waitForTimeout(1400);
		const results = await page.evaluate(async (mobile) => {
			const counts = () =>
				window.__stageVisualTest
					.getVisibilityStats()
					.scenePreviews.views.map((v) => v.renderPasses || 0);
			const rect = document.querySelector('[data-scene-preview=consumer]').getBoundingClientRect();
			let submissions = 0;
			const submit = GPUQueue.prototype.submit;
			GPUQueue.prototype.submit = function (...args) {
				submissions++;
				return submit.apply(this, args);
			};
			async function sample(input, length = 90, warmup = 26) {
				const ticks = [];
				let before;
				for (let i = -warmup; i < length; i++) {
					if (i === 0) {
						before = counts();
						submissions = 0;
					}
					input(i);
					await new Promise(requestAnimationFrame);
					if (i >= 0) ticks.push(performance.now());
				}
				const gaps = ticks
					.slice(1)
					.map((t, i) => t - ticks[i])
					.sort((a, b) => a - b);
				return {
					fps: Number(((1000 * gaps.length) / (ticks.at(-1) - ticks[0])).toFixed(1)),
					p95Ms: Math.round(gaps[Math.floor(0.95 * gaps.length)]),
					maxMs: Math.round(gaps.at(-1)),
					submitsPerFrame: Number((submissions / length).toFixed(1)),
					sceneDraws: counts().map((n, i) => n - before[i])
				};
			}
			const result = {};
			try {
				if (!mobile) {
					result.pointer = await sample((i) => {
						const clientX = rect.x + rect.width * (0.5 + 0.32 * Math.sin(i / 15));
						const clientY = rect.y + 105;
						document
							.elementFromPoint(clientX, clientY)
							.dispatchEvent(
								new PointerEvent('pointermove', {
									pointerType: 'mouse',
									clientX,
									clientY,
									bubbles: true
								})
							);
					});
					window.dispatchEvent(new Event('pointerleave'));
					await new Promise((resolve) => setTimeout(resolve, 680));
				}
				result.tilt = await sample((i) =>
					dispatchEvent(
						new DeviceOrientationEvent('deviceorientation', {
							alpha: 0,
							beta: 40,
							// Ease in during warmup to avoid triggering abrupt-grip recalibration.
							gamma: 15 * Math.sin(i / 13) * Math.max(0, Math.min(1, (i + 16) / 12))
						})
					)
				);
				if (!result.tilt.sceneDraws.some((n) => n > 0)) throw new Error('No sensor-driven frames');
				if (mobile) {
					await new Promise((resolve) => setTimeout(resolve, 550));
					const bottom = document.documentElement.scrollHeight - innerHeight;
					result.scroll = await sample(
						(i) =>
							scrollTo({
								top: (bottom * (1 - Math.cos((i * Math.PI) / 70))) / 2,
								behavior: 'instant'
							}),
						141,
						0
					);
				}
				return result;
			} finally {
				GPUQueue.prototype.submit = submit;
			}
		}, mobile);
		console.log(JSON.stringify({ version: browser.version(), viewport, ...results }));
		await page.close();
	}
} finally {
	await browser.close();
}
