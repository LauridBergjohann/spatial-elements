import { test, expect, type Page } from '@playwright/test';
import type {} from '../../packages/core/src/stage/stageVisualTest.js';

const read = (page: Page) => page.evaluate(() => window.__stageVisualTest!.getSequence()!);
async function open(page: Page) {
	await page.goto('/showcase/playground/brick-police-maxi/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	await expect.poll(async () => (await read(page))?.effective?.ready).toBe(true);
}
async function scroll(page: Page, y: number) {
	await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y);
	await expect.poll(() => page.evaluate(() => window.__stageVisualTest!.getDetailPose()!.scrollY)).toBeCloseTo(y, 0);
	await page.evaluate(() => window.__stageVisualTest!.settle(10));
}
async function enter(page: Page, id: string) {
	const y = await page.locator('#' + id).evaluate(node => window.__stageVisualTest!.getDetailPose()!.scrollY + node.getBoundingClientRect().top - 120);
	await scroll(page, y);
}
for (const width of [1440, 2754]) test(`cold scroll preserves size on first hover and highlights each owner at ${width}`, async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width, height: 1000 }); await open(page);
	const distance = () => page.evaluate(() => { const p = window.__stageVisualTest!.getDetailPose()!; return Math.hypot(...p.position.map((v,i) => v - p.target![i])); });
	const hero = await distance();
	await enter(page, 'assembly-instructions');
	await expect(page.locator('#assembly-instructions')).toHaveAttribute('data-active', 'true');
	const before = await distance();
	expect(before / hero).toBeCloseTo(1, 2);
	const rect = await page.evaluate(() => window.__stageVisualTest!.getModelRect()!);
	await page.mouse.move(rect.x + rect.width * 0.6, rect.y + rect.height * 0.55);
	await page.evaluate(() => window.__stageVisualTest!.settle(60));
	expect(await distance()).toBeCloseTo(before, 5);
	await page.screenshot({ path: info.outputPath('assembly-first-hover.png') });
	await enter(page, 'parts-list');
	await expect(page.locator('#parts-list')).toHaveAttribute('data-active', 'true');
	await expect(page.locator('[data-spatial-split-section][data-active]')).toHaveCount(1);
	const styles = await page.locator('#parts-list').evaluate(node => {
		const css = getComputedStyle(node.querySelector('.spatial-split-content')!, '::after');
		const edge = getComputedStyle(node, '::after');
		return { height: node.getBoundingClientRect().height, opacity: css.opacity, edge: edge.borderLeftWidth, outline: css.borderLeftWidth };
	});
	expect(styles.height).toBeGreaterThan(700);
	if (width > 2400) expect(styles.edge).toBe('3px'); else expect(styles.outline).toBe('2px');
});

test('zoom resolves both sides of an assembly wipe to one endpoint', async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width: 1440, height: 1000 }); await open(page);
	await enter(page, 'assembly-instructions');
	await page.locator('#assembly-instructions-step').evaluate(node => { (node as HTMLInputElement).value = '3'; node.dispatchEvent(new Event('input', { bubbles: true })); });
	const centre = await page.evaluate(() => window.__stageVisualTest!.getDetailPose()!.scrollY);
	for (const target of [0.25, 0.75]) {
		await page.evaluate(() => window.__stageVisualTest!.setSpaceMouseZoom(0));
		let low = 0, high = centre;
		for (let i=0; i<12; i++) {
			const y = Math.round((low+high)/2); await scroll(page,y);
			const progress = (await read(page)).presentation?.progress ?? 0;
			if (Math.abs(progress-target) < 0.04) break;
			if (progress < target) low = y; else high = y;
		}
		expect(Math.abs((await read(page)).presentation!.progress-target)).toBeLessThan(0.04);
		await page.evaluate(() => window.__stageVisualTest!.setSpaceMouseZoom(1));
		await expect.poll(async () => (await read(page)).minimapFocus).toBe(1);
		const state = await read(page), expected = target > 0.5 ? 3 : state.effective!.steps;
		expect(state.low.steps.at(-1)).toBe(expected);
		expect(state.high.steps.at(-1)).toBe(expected);
		for (const preview of state.previews) expect(preview.sharp.steps.at(-1)).toBe(expected);
		await page.screenshot({ path: info.outputPath('zoom-endpoint-' + target + '.png') });
	}
});

test('inspection expands on a 3D selection, toggles repeated picks and reuses a bounded mask between sections', async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width: 1440, height: 1000 }); await open(page); await enter(page,'parts-list');
	const inspection = () => page.evaluate(() => window.__stageVisualTest!.getInspection()!);
	await expect.poll(async () => (await inspection()).ready).toBe(true);
	const collapsed = await page.locator('[data-inspection-item]').count();
	expect(collapsed).toBeGreaterThan(0);
	expect((await inspection()).outlinePass).toBeUndefined();
	const firstIds = await page.locator('[data-inspection-item]').evaluateAll(nodes => nodes.map(n => (n as HTMLElement).dataset.inspectionItem));
	const target = (await inspection()).targets.find(t => t.pickable && !firstIds.includes(t.itemId) && t.x > 40 && t.x < 900 && t.y > 170 && t.y < 950)!;
	expect(target).toBeTruthy();
	await page.mouse.move(target.x,target.y);
	await expect.poll(async () => (await inspection()).hoveredItemId).toBe(target.itemId);
	await expect.poll(() => page.evaluate(({ x, y }) => (document.elementFromPoint(x, y) as HTMLElement)?.style.cursor, target)).toBe('pointer');
	await expect(page.locator('[data-pointer-hint="rotate"]')).toHaveCount(0);
	await expect(page.locator('[data-inspection-item]')).toHaveCount(collapsed); // hover doesn't unfold or scroll
	await page.mouse.click(target.x,target.y);
	await expect(page.getByRole('button',{name:'Show less',exact:true})).toBeVisible();
	const row = page.locator(`[data-inspection-item="${target.itemId}"]`);
	const visible = () => row.evaluate(node => { const r=node.getBoundingClientRect(), table=node.closest('.inspection-table')!; return r.top >= table.querySelector('thead')!.getBoundingClientRect().bottom && r.bottom <= table.querySelector('.actions')!.getBoundingClientRect().top; });
	await expect.poll(visible).toBe(true);
	await page.mouse.click(target.x,target.y);
	await expect.poll(async () => (await inspection()).selectedItemId).toBeUndefined();
	await page.mouse.click(target.x,target.y); await expect.poll(visible).toBe(true);
	await page.screenshot({ path: info.outputPath('inspection-outlines.png') });
	await row.getByRole('button').click(); await page.mouse.move(10,200);
	await expect.poll(async () => (await inspection()).targets.some(t => t.outline)).toBe(false);
	const idle = (await inspection()).outlinePass!.captures;
	await page.evaluate(() => window.__stageVisualTest!.settle(10));
	expect((await inspection()).outlinePass!.captures).toBe(idle);
	await enter(page,'assembly-instructions');
	expect(await page.evaluate(() => window.__stageVisualTest!.getRenderTargetStats().targets.filter(t => t.owner === 'inspection').length)).toBeLessThanOrEqual(1);
	expect((await inspection()).visible).toBe(false);
});
