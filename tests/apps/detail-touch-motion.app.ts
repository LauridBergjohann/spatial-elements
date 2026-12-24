import { expect, test } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

test.use({ viewport: { width: 393, height: 854 }, hasTouch: true, isMobile: true });

test('tilt from a previous detail never reappears when the next card lands', async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU.');
	test.slow();
	await page.addInitScript(() => {
		Object.defineProperty(DeviceOrientationEvent, 'requestPermission', {
			configurable: true, value: async () => 'granted'
		});
	});
	await page.goto('/showcase/industrial/?stage-test=1');
	const stage = page.locator('.stage');
	await expect(stage).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	const tilt = (from: number, to: number) => page.evaluate(async ({ from, to }) => {
		for (let i = 0; i < 40; i++) {
			const beta = from + (to - from) * Math.max(0, Math.min(1, (i - 10) / 22));
			window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta, gamma: 0 }));
			await new Promise(resolve => setTimeout(resolve, 25));
		}
	}, { from, to });

	for (const id of ['wurm-asv101', 'wurm-hks-g4']) {
		const card = page.locator('#wurm-products [data-catalog-card][data-spatial-element-id="' + id + '"]');
		await page.mouse.wheel(0, (await card.boundingBox())!.y - 340);
		await expect(card).toBeInViewport({ ratio: 0.99 });
		await expect(card).toHaveAttribute('data-catalog-model-ready', '', { timeout: 60000 });
		await tilt(35, 55);
		await expect.poll(() => page.evaluate(id => window.__stageVisualTest!.getCarouselStats()!.actors.some(
			actor => actor.spatialElementId === id && Math.abs(actor.deviceTilt.pitch) > 2
		), id)).toBe(true);
		// Hold the phone steady. Sample the actual model-to-screen transform on
		// both sides of the handoff, including the first released frame.
		await page.evaluate(() => {
			const state = window as Window & { landing?: { target?: number[]; drift: number[] } };
			const landing: NonNullable<typeof state.landing> = { drift: [] };
			state.landing = landing;
			const end = performance.now() + 30000;
			function measure() {
				const api = window.__stageVisualTest!;
				const model = api.getCatalogPresentation()?.model;
				const clip = api.getDetailProjection('hero');
				if (model?.ready && clip) {
					if (model.handoff) landing.target = clip;
					else if (landing.target) landing.drift.push(Math.max(...clip.map((value, i) => Math.abs(value - landing.target![i]))));
				}
				if (landing.drift.length < 20 && performance.now() < end) requestAnimationFrame(measure);
			}
			measure();
		});
		await card.locator('a.primary-link').tap();
		await page.waitForURL('**/' + id + '/');
		await expect(stage).toHaveAttribute('data-stage-page-ready', '', { timeout: 60000 });
		await expect(stage).not.toHaveAttribute('data-catalog-transition');
		const samples = () => page.evaluate(() => (window as Window & { landing?: { drift: number[] } }).landing!.drift);
		await expect.poll(async () => (await samples()).length).toBe(20);
		const drift = await samples();
		await info.attach(id + '-motion.json', { body: JSON.stringify(drift), contentType: 'application/json' });
		expect(Math.max(...drift)).toBeLessThan(0.00001);
		const before = await page.evaluate(() => window.__stageVisualTest!.getDetailProjection('hero')!);
		await tilt(55, 35);
		const after = await page.evaluate(() => window.__stageVisualTest!.getDetailProjection('hero')!);
		expect(Math.max(...after.map((value, i) => Math.abs(value - before[i])))).toBeGreaterThan(0.01);
		if (id === 'wurm-asv101') {
			await page.goBack();
			await expect(page).toHaveURL(/industrial\/\?stage-test=1$/);
			await expect(stage).not.toHaveAttribute('data-catalog-transition');
		}
	}
});
