import { expect, test } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

test('geometry double-click zooms exactly once and inspection single clicks only toggle selection', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width: 1440, height: 1000 });
	await page.goto('/showcase/playground/brick-police-maxi/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	await expect.poll(() => page.evaluate(() => window.__stageVisualTest!.getSequence()?.effective?.ready)).toBe(true);
	await page.evaluate(() => window.__stageVisualTest!.settle(30));
	const focus = () => page.evaluate(() => window.__stageVisualTest!.getState().uiFocus);
	const modelPoint = () => page.evaluate(() => {
		const rect = window.__stageVisualTest!.getModelRect()!;
		return { x: rect.x + rect.width * 0.5, y: rect.y + rect.height * 0.6 };
	});
	let point = await modelPoint();
	await page.mouse.dblclick(point.x, point.y);
	await expect.poll(focus).toBeGreaterThan(0.95);
	point = await modelPoint();
	await page.mouse.dblclick(point.x, point.y);
	await expect.poll(focus).toBeLessThan(0.01);
	await page.evaluate(() => {
		const anchor = window.__stageVisualTest!.getDetailPose()!.anchors!.find(a => a.id === 'parts-list')!;
		scrollTo({ top: anchor.scrollY, behavior: 'instant' });
	});
	await expect(page.locator('#parts-list')).toHaveAttribute('data-active', 'true');
	await page.evaluate(() => window.__stageVisualTest!.settle(30));
	const inspection = () => page.evaluate(() => window.__stageVisualTest!.getInspection()!);
	await expect.poll(async () => (await inspection()).ready).toBe(true);
	const target = (await inspection()).targets.find(t => t.pickable && t.x > 40 && t.x < 900 && t.y > 170 && t.y < 950)!;
	expect(target).toBeTruthy();
	await page.mouse.click(target.x, target.y);
	await expect.poll(async () => (await inspection()).selectedItemId).toBe(target.itemId);
	expect(await focus()).toBeLessThan(0.01);
	await page.mouse.click(target.x, target.y);
	await expect.poll(async () => (await inspection()).selectedItemId).toBeUndefined();
	expect(await focus()).toBeLessThan(0.01);
	await page.mouse.dblclick(target.x, target.y);
	await expect.poll(focus).toBeGreaterThan(0.95);
	const zoomed = (await inspection()).targets.find(t => t.pickable && t.x > 40 && t.x < 1400 && t.y > 60 && t.y < 950)!;
	expect(zoomed).toBeTruthy();
	await page.mouse.dblclick(zoomed.x, zoomed.y);
	await expect.poll(focus).toBeLessThan(0.01);
	await page.locator('#parts-list h2').dblclick();
	expect(await focus()).toBeLessThan(0.01);
});
