import { expect, test } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

for (const width of [1440, 2456]) for (const reduced of [false, true]) {
	test(`hero scroll is bounded and reversible at ${width}px, reduced motion ${reduced}`, async ({ page }, info) => {
		test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU.');
		await page.setViewportSize({ width, height: 1000 });
		await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
		await page.goto('/demo/layout-pane?stage-test=1');
		await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
		await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(1400);
		await page.evaluate(() => window.__stageVisualTest!.settle(60));
		const read = () => page.evaluate(() => ({ pose: window.__stageVisualTest!.getDetailPose()!, rect: window.__stageVisualTest!.getModelRect()! }));
		const initial = await read();
		if (!reduced) await page.screenshot({ path: info.outputPath('hero-start.png') });
		await page.evaluate(() => scrollTo({ top: 200, behavior: 'instant' }));
		await expect.poll(async () => (await read()).pose.scrollY).toBe(200);
		await page.evaluate(() => window.__stageVisualTest!.settle(40));
		const moved = await read();
		if (!reduced) await page.screenshot({ path: info.outputPath('hero-scrolled.png') });
		const rise = initial.rect.y + initial.rect.height / 2 - moved.rect.y - moved.rect.height / 2;
		// The 3XL pane scrolls beside a fixed hero, even when motion is enabled.
		if (reduced || width === 2456) {
			expect(Math.abs(rise)).toBeLessThan(0.1);
			for (let i = 0; i < 3; i++) expect(moved.pose.position[i]).toBeCloseTo(initial.pose.position[i], 6);
		} else {
			// This fixture projects the box centre, including the authored camera pitch.
			expect(rise).toBeCloseTo(102, 0);
			expect(moved.pose.position).not.toEqual(initial.pose.position);
		}
		expect(moved.pose.target).toEqual(initial.pose.target);
		await page.evaluate(() => window.__stageVisualTest!.settle(60));
		const idle = await read();
		for (let i = 0; i < 3; i++) expect(idle.pose.position[i]).toBeCloseTo(moved.pose.position[i], 8);
		await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
		await expect.poll(async () => (await read()).pose.scrollY).toBe(0);
		const returned = await read();
		for (let i = 0; i < 3; i++) expect(returned.pose.position[i]).toBeCloseTo(initial.pose.position[i], 6);
		expect(returned.rect.y).toBeCloseTo(initial.rect.y, 1);
	});
}
