import { expect, test, type Page } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

const pose = (page: Page) => page.evaluate(() => window.__stageVisualTest!.getDetailPose()!);
async function enter(page: Page, selector: string) {
	const anchor = (await pose(page)).anchors!.find(a => '#' + a.id === selector)!;
	await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), anchor.scrollY);
	await page.evaluate(() => window.__stageVisualTest!.settle(45));
	await expect.poll(async () => (await pose(page)).story?.position).toBe((await pose(page)).anchors!.findIndex(a => '#' + a.id === selector));
}
async function open(page: Page, id = 'maxi') {
	await page.goto(`/showcase/playground/brick-police-${id}/?stage-test=1`);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
}
for (const width of [390, 1440, 2754]) test(`inventory expands inside its bounded panel with stable document and pose at ${width}`, async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width, height: 1000 }); await open(page);
	await enter(page, '#parts-list');
	await expect(page.locator('#parts-list')).toHaveAttribute('data-active', 'true');
	if (width === 2754) {
		const heading = await page.locator('#parts-list h2').boundingBox();
		const header = await page.locator('[data-spatial-detail-pane-header]').boundingBox();
		expect(heading!.y).toBeGreaterThanOrEqual(header!.y + header!.height - 1);
	}
	const before = await pose(page);
	const previewCount = await page.locator('[data-inspection-item]').count();
	expect(previewCount).toBeGreaterThan(0);
	expect(previewCount).toBeLessThanOrEqual(width === 390 ? 3 : width === 2754 ? 20 : 12);
	const dimensions = () => page.evaluate(() => ({
		document: document.documentElement.scrollHeight,
		section: document.querySelector('#parts-list')!.getBoundingClientRect().height,
		list: document.querySelector('.table-space')!.getBoundingClientRect().height,
		scroll: window.__stageVisualTest!.getDetailPose()!.scrollY
	}));
	const beforeSize = await dimensions();
	const allButton = page.getByRole('button', { name: 'Show all', exact: true });
	const buttonBox = await allButton.boundingBox();
	const tableBox = await page.locator('.table-space').boundingBox();
	expect(Math.abs(buttonBox!.x + buttonBox!.width / 2 - tableBox!.x - tableBox!.width / 2)).toBeLessThan(2);
	expect(await page.locator('.table-space').evaluate(node => getComputedStyle(node).maskImage)).toContain('linear-gradient');
	await page.getByRole('button', { name: 'Show all', exact: true }).click();
	await expect.poll(() => page.locator('[data-inspection-item]').count()).toBeGreaterThan(previewCount);
	await page.evaluate(() => window.__stageVisualTest!.settle(45));
	const after = await pose(page);
	for (let i=0; i<3; i++) {
		expect(after.position[i]).toBeCloseTo(before.position[i], 4);
		expect(after.target![i]).toBeCloseTo(before.target![i], 4);
	}
	const afterSize = await dimensions();
	for (const key of ['document', 'section', 'list', 'scroll'] as const) expect(Math.abs(afterSize[key] - beforeSize[key])).toBeLessThan(2);
	expect(await page.locator('.table-space').evaluate(node => ({ overflow: getComputedStyle(node).overflowY, overflows: node.scrollHeight > node.clientHeight }))).toEqual({ overflow: 'auto', overflows: true });
	await page.locator('.table-space').evaluate(node => { node.scrollTop = node.scrollHeight / 2; });
	await page.evaluate(() => window.__stageVisualTest!.settle(30));
	await expect(page.locator('#parts-list')).toHaveAttribute('data-active', 'true');
	const header = await page.locator('.inspection-table thead').boundingBox();
	const actions = await page.locator('.inspection-table .actions').boundingBox();
	const scroller = await page.locator('.table-space').boundingBox();
	expect(Math.abs(header!.y - scroller!.y)).toBeLessThan(2);
	expect(actions!.y).toBeGreaterThanOrEqual(scroller!.y + scroller!.height - 1);
	expect(actions!.y + actions!.height).toBeLessThanOrEqual(1000);
	expect((await dimensions()).scroll).toBeCloseTo(beforeSize.scroll, 1);
	if (width === 2754) {
		const submenu = await page.locator('[data-spatial-detail-pane-submenu-shell]').boundingBox();
		expect(actions!.y + actions!.height).toBeLessThan(submenu!.y);
	}
	await page.screenshot({ path: info.outputPath('expanded-bounded-inventory.png') });
	await page.getByRole('button', { name: 'Show less', exact: true }).click();
	await expect(page.locator('[data-inspection-item]')).toHaveCount(previewCount);
	expect(await page.locator('.table-space').evaluate(node => node.scrollTop)).toBe(0);
	await page.evaluate(() => window.__stageVisualTest!.settle(45));
	await expect(page.locator('#parts-list')).toHaveAttribute('data-active', 'true');
	await expect(page.getByRole('button', { name: 'Show all', exact: true })).toBeVisible();
	const collapsed = await pose(page);
	for (let i=0; i<3; i++) expect(collapsed.position[i]).toBeCloseTo(before.position[i], 4);
	const firstRow = page.locator('[data-inspection-item] button').first();
	await firstRow.click(); await expect(firstRow).toHaveAttribute('aria-pressed', 'true');
	await firstRow.click(); await expect(firstRow).toHaveAttribute('aria-pressed', 'false');
	await expect(page.getByRole('button', { name: 'Clear selection', exact: true })).toHaveCount(0);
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
