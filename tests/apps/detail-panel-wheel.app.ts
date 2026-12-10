import { expect, test, type Page, type Locator } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

const nativeY = (page: Page) => page.evaluate(() => window.scrollY);
async function open(page: Page, path = '/showcase/playground/brick-police-maxi/') {
	await page.goto(path + '?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	await page.evaluate(() => window.__stageVisualTest!.settle(30));
}
async function enter(page: Page, id: string) {
	const y = await page.evaluate(id => window.__stageVisualTest!.getDetailPose()!.anchors!.find(a => a.id === id)!.scrollY, id);
	await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), y);
	await expect.poll(() => page.evaluate(() => window.__stageVisualTest!.getDetailPose()!.story?.ownerId)).toBe(id);
	await expect.poll(async () => Math.abs(await nativeY(page) - y)).toBeLessThan(1);
	await page.evaluate(() => window.__stageVisualTest!.settle(30));
}
async function wheelOver(page: Page, node: Locator, delta = 180) {
	const box = await node.boundingBox();
	expect(box).toBeTruthy();
	await page.mouse.move(box!.x + box!.width / 2, box!.y + Math.min(box!.height / 2, 60));
	await page.mouse.wheel(0, delta);
}

for (const width of [1440, 2754]) test(`wheel scrolls the expanded inventory natively and panel headings scroll the document at ${width}`, async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width, height: 1000 }); await open(page); await enter(page, 'parts-list');
	await page.getByRole('button', { name: 'Show all', exact: true }).click();
	const list = page.locator('#parts-list .table-space');
	await expect.poll(() => list.evaluate(node => node.scrollHeight - node.clientHeight)).toBeGreaterThan(100);
	const before = await nativeY(page);
	await wheelOver(page, list, 240);
	await expect.poll(() => list.evaluate(node => node.scrollTop)).toBeGreaterThan(100);
	expect(await nativeY(page)).toBeCloseTo(before, 1);
	await wheelOver(page, list, -120);
	await expect.poll(() => list.evaluate(node => node.scrollTop)).toBeLessThan(180);
	expect(await nativeY(page)).toBeCloseTo(before, 1);
	// This heading is outside the nested list. Its wheel must reach the document.
	await wheelOver(page, page.locator('#parts-list h2'), -180);
	await expect.poll(() => nativeY(page)).toBeLessThan(before - 80);
	await enter(page, 'assembly-instructions');
	const body = page.locator('#assembly-instructions .spatial-split-panel-body');
	expect(await body.evaluate(node => node.scrollHeight - node.clientHeight)).toBeLessThan(2);
	const assemblyY = await nativeY(page);
	await wheelOver(page, body, 180);
	await expect.poll(() => nativeY(page)).toBeGreaterThan(assemblyY + 80);
});

test('a short-screen Assembly panel scrolls its overflowing copy before chaining to the page', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width: 390, height: 568 }); await open(page); await enter(page, 'assembly-instructions');
	const body = page.locator('#assembly-instructions .spatial-split-panel-body');
	await expect.poll(() => body.evaluate(node => node.scrollHeight - node.clientHeight)).toBeGreaterThan(50);
	const before = await nativeY(page);
	await wheelOver(page, body, 100);
	await expect.poll(() => body.evaluate(node => node.scrollTop)).toBeGreaterThan(40);
	expect(await nativeY(page)).toBeCloseTo(before, 1);
	// Reach the native boundary using wheel input, then allow its scroll chain.
	await wheelOver(page, body, 2000);
	await expect.poll(() => body.evaluate(node => node.scrollHeight - node.clientHeight - node.scrollTop)).toBeLessThan(2);
	await wheelOver(page, body, 180);
	await expect.poll(() => nativeY(page)).toBeGreaterThan(before + 60);
});

test('wheel over a Feature panel advances the page without an inner scroll trap', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width: 1440, height: 1000 });
	await open(page, '/showcase/workbench/zyklop-speed/'); await enter(page, 'zyklop-kugelarretierung');
	const body = page.locator('#zyklop-kugelarretierung .spatial-split-panel-body');
	expect(await body.evaluate(node => node.scrollHeight - node.clientHeight)).toBeLessThan(2);
	const before = await nativeY(page);
	await wheelOver(page, body, 180);
	await expect.poll(() => nativeY(page)).toBeGreaterThan(before + 80);
	const after = await nativeY(page);
	await page.keyboard.down('Control');
	try { await wheelOver(page, body, -240); } finally { await page.keyboard.up('Control'); }
	await expect.poll(() => page.evaluate(() => window.__stageVisualTest!.getState().uiFocus)).toBeGreaterThan(0);
	expect(await nativeY(page)).toBeCloseTo(after, 1);
});
