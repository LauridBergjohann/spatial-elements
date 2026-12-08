import { expect, test, type Page } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

const pose = (page: Page) => page.evaluate(() => window.__stageVisualTest!.getDetailPose()!);
async function enter(page: Page, selector: string, top = 140) {
	await page.locator(selector).evaluate((node, top) => scrollTo({ top: window.__stageVisualTest!.getDetailPose()!.scrollY + node.getBoundingClientRect().top - top, behavior: 'instant' }), top);
	await page.evaluate(() => window.__stageVisualTest!.settle(45));
	await expect.poll(async () => (await pose(page)).story?.position).toBe((await pose(page)).anchors!.findIndex(a => '#' + a.id === selector));
}
async function open(page: Page, id = 'maxi') {
	await page.goto(`/showcase/playground/brick-police-${id}/?stage-test=1`);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
}
for (const width of [390, 1440, 2754]) test(`expanded inventory stays in document flow with stable pose and sticky chrome at ${width}`, async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width, height: 1000 }); await open(page);
	await enter(page, '#parts-list');
	await expect(page.locator('#parts-list')).toHaveAttribute('data-active', 'true');
	const before = await pose(page);
	const height = await page.locator('#parts-list').evaluate(node => node.getBoundingClientRect().height);
	await page.getByRole('button', { name: 'Show all', exact: true }).click();
	await expect(page.locator('[data-inspection-item]')).not.toHaveCount(6);
	await page.evaluate(() => window.__stageVisualTest!.settle(45));
	const after = await pose(page);
	for (let i=0; i<3; i++) {
		expect(after.position[i]).toBeCloseTo(before.position[i], 4);
		expect(after.target![i]).toBeCloseTo(before.target![i], 4);
	}
	expect(await page.locator('#parts-list').evaluate(node => node.getBoundingClientRect().height)).toBeGreaterThan(height + 500);
	expect(await page.locator('.table-space').evaluate(node => ({ overflow: getComputedStyle(node).overflowY, top: node.scrollTop }))).toEqual({ overflow: 'visible', top: 0 });
	await page.locator('[data-inspection-item]').nth(16).evaluate(node => scrollTo({ top: window.__stageVisualTest!.getDetailPose()!.scrollY + node.getBoundingClientRect().top - 250, behavior: 'instant' }));
	await page.evaluate(() => window.__stageVisualTest!.settle(30));
	await expect(page.locator('#parts-list')).toHaveAttribute('data-active', 'true');
	const header = await page.locator('.inspection-table thead').boundingBox();
	const actions = await page.locator('.inspection-table .actions').boundingBox();
	expect(header!.y).toBeGreaterThan(50); expect(header!.y + header!.height).toBeLessThan(350);
	expect(actions!.y).toBeGreaterThan(700); expect(actions!.y + actions!.height).toBeLessThanOrEqual(1000);
	if (width === 2754) {
		const submenu = await page.locator('[data-spatial-detail-pane-submenu-shell]').boundingBox();
		expect(actions!.y + actions!.height).toBeLessThan(submenu!.y);
	}
	await page.screenshot({ path: info.outputPath('expanded-sticky-inventory.png') });
	await page.getByRole('button', { name: 'Show less', exact: true }).click();
	await expect(page.locator('[data-inspection-item]')).toHaveCount(6);
	await page.evaluate(() => window.__stageVisualTest!.settle(45));
	await expect(page.locator('#parts-list')).toHaveAttribute('data-active', 'true');
	await expect(page.getByRole('button', { name: 'Show all', exact: true })).toBeVisible();
	const collapsed = await pose(page);
	for (let i=0; i<3; i++) expect(collapsed.position[i]).toBeCloseTo(before.position[i], 4);
});

for (const id of ['micro', 'medi', 'maxi']) test(`playground ${id} places assembly copy left of the model and controls`, async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU);
	await page.setViewportSize({ width: 1440, height: 1000 }); await open(page, id);
	await enter(page, '#assembly-instructions');
	const panel = await page.locator('#assembly-instructions [data-spatial-split-content]').boundingBox();
	const model = await page.evaluate(() => window.__stageVisualTest!.getModelRect()!);
	const controls = await page.locator('[data-spatial-assembly-controls]').boundingBox();
	expect(panel!.x + panel!.width).toBeLessThan(model.x + model.width / 2);
	expect(controls!.x).toBeGreaterThan(panel!.x + panel!.width);
	await page.screenshot({ path: info.outputPath('assembly-left.png') });
});

test('discrete entry, exit and reversal render intermediate assembly wipes after scrolling stops', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width: 1440, height: 1000 }); await open(page);
	await enter(page, '#assembly-instructions');
	await page.locator('#assembly-instructions-step').evaluate(node => { (node as HTMLInputElement).value = '3'; node.dispatchEvent(new Event('input', { bubbles: true })); });
	const assemblyY = (await pose(page)).scrollY;
	const inspectionY = await page.locator('#parts-list').evaluate(node => window.__stageVisualTest!.getDetailPose()!.scrollY + node.getBoundingClientRect().top - 140);
	await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
	await expect.poll(() => page.evaluate(() => window.__stageVisualTest!.getSequence()!.displayedPresentation?.progress ?? 0)).toBe(0);
	for (const destination of [assemblyY, inspectionY, assemblyY, 0]) {
		const samples = await page.evaluate(async y => {
			const values: number[] = [];
			scrollTo({ top: y, behavior: 'instant' });
			for (let i = 0; i < 28; i++) {
				await new Promise(requestAnimationFrame);
				values.push(window.__stageVisualTest!.getSequence()!.displayedPresentation?.progress ?? 0);
			}
			return values;
		}, destination);
		expect(samples.some(v => v > 0.02 && v < 0.98)).toBe(true);
		await expect.poll(() => page.evaluate(() => window.__stageVisualTest!.getSequence()!.displayedPresentation?.progress ?? 0)).toBe(destination === assemblyY ? 1 : 0);
	}
});
