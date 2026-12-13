import { expect, test, type Page } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

const pose = (page: Page) => page.evaluate(() => window.__stageVisualTest!.getDetailPose()!);
async function open(page: Page, product = 'brick-police-maxi') {
	await page.goto('/showcase/playground/' + product + '/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	await expect.poll(() => page.evaluate(() => window.__stageVisualTest!.getSequence()?.effective?.ready)).toBe(true);
	await page.evaluate(() => window.__stageVisualTest!.settle(30));
}
async function atAnchor(page: Page, id: string) {
	const anchor = (await pose(page)).anchors!.find(a => a.id === id)!;
	await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), anchor.scrollY);
	await expect.poll(async () => (await pose(page)).story?.ownerId).toBe(id);
	await expect.poll(async () => Math.abs((await pose(page)).scrollY - anchor.scrollY)).toBeLessThan(1);
	await page.evaluate(() => window.__stageVisualTest!.settle(30));
}
const dimensions = (page: Page, id = 'parts-list') => page.locator('#' + id).evaluate(node => {
	const slot = node.querySelector('.spatial-split-model')!.getBoundingClientRect();
	const panel = node.querySelector<HTMLElement>('[data-spatial-split-content]')!;
	const content = panel.getBoundingClientRect();
	return {
		slot: { x: slot.x, y: slot.y, width: slot.width, height: slot.height },
		panel: { x: content.x, y: content.y, width: content.width, height: content.height },
		cap: Number.parseFloat(getComputedStyle(panel).maxHeight),
		document: document.documentElement.scrollHeight, section: node.getBoundingClientRect().height,
		scroll: window.__stageVisualTest!.getDetailPose()!.scrollY,
		model: window.__stageVisualTest!.getModelRect()!, frame: window.__stageVisualTest!.getDetailPose()!.modelFrame!
	};
});

for (const [width, height] of [[390, 844], [768, 1024]]) test(`compact Feature panels use natural content height at ${width}x${height}`, async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width, height });
	await page.goto('/showcase/workbench/zyklop-speed/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	const panels = page.locator('[data-spatial-feature-section] [data-spatial-split-content]');
	await expect(panels).toHaveCount(6);
	const layouts = await panels.evaluateAll(nodes => nodes.map(node => {
		const body = node.querySelector<HTMLElement>('.spatial-split-panel-body')!;
		return { panelCap: getComputedStyle(node).maxHeight, bodyCap: getComputedStyle(body).maxHeight,
			overflow: getComputedStyle(body).overflowY, inner: body.clientHeight, total: body.scrollHeight };
	}));
	for (const layout of layouts) {
		expect(layout.panelCap).toBe('none');
		expect(layout.bodyCap).toBe('none');
		expect(layout.overflow).toBe('visible');
		expect(layout.total - layout.inner).toBeLessThan(2);
	}
	await atAnchor(page, 'zyklop-schraubendreher');
	await expect(page.locator('#zyklop-schraubendreher h3')).toBeInViewport();
	await page.screenshot({ path: info.outputPath('feature-natural-height.png') });
});

for (const [width, height] of [[390, 844], [768, 1024]]) test(`compact split keeps model and bounded panel together at ${width}x${height}`, async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width, height }); await open(page);
	for (const id of ['assembly-instructions', 'parts-list']) {
		await atAnchor(page, id);
		const layout = await dimensions(page, id);
		expect(Math.abs(layout.frame.top - layout.slot.y)).toBeLessThan(2);
		expect(layout.frame.height).toBeLessThanOrEqual(300);
		expect(layout.panel.y).toBeGreaterThanOrEqual(layout.slot.y + layout.slot.height);
		expect(layout.panel.height).toBeLessThanOrEqual(layout.cap + 2);
		expect(layout.panel.y + layout.panel.height).toBeLessThanOrEqual(height + 2);
		const centre = layout.model.y + layout.model.height / 2;
		expect(centre).toBeGreaterThan(layout.slot.y);
		expect(centre).toBeLessThan(layout.slot.y + layout.slot.height);
		const overlap = Math.max(0, Math.min(layout.model.y + layout.model.height, layout.slot.y + layout.slot.height) - Math.max(layout.model.y, layout.slot.y));
		expect(overlap / layout.model.height).toBeGreaterThan(0.7);
		await page.screenshot({ path: info.outputPath(id + '-compact.png') });
	}
	const before = await dimensions(page);
	await page.getByRole('button', { name: 'Show all', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Show less', exact: true })).toBeVisible();
	const expanded = await dimensions(page);
	for (const key of ['document', 'section', 'scroll'] as const) expect(Math.abs(expanded[key] - before[key])).toBeLessThan(2);
	expect(expanded.frame).toEqual(before.frame);
	const rows = page.locator('[data-inspection-item] button');
	await rows.first().click(); await expect(rows.first()).toHaveAttribute('aria-pressed', 'true');
	await rows.first().click(); await expect(rows.first()).toHaveAttribute('aria-pressed', 'false');
	expect((await dimensions(page)).frame).toEqual(before.frame);
	// The viewport projection follows the same document slot after a direct model gesture.
	const target = await page.evaluate(() => window.__stageVisualTest!.getInspection()!.targets.find(t => t.pickable && t.y > 80 && t.y < innerHeight * 0.6)!);
	expect(target).toBeTruthy();
	await page.mouse.move(target.x, target.y); await page.mouse.down();
	await page.mouse.move(target.x + 20, target.y + 6, { steps: 4 }); await page.mouse.up();
	await page.evaluate(() => window.__stageVisualTest!.settle(90));
	const manual = await dimensions(page);
	await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), manual.scroll + 32);
	await expect.poll(async () => Math.abs((await dimensions(page)).scroll - manual.scroll - 32)).toBeLessThan(1);
	const moved = await dimensions(page);
	expect(Math.abs(moved.frame.top - moved.slot.y)).toBeLessThan(2);
	// Zoom remains a user mode; a later page scroll exits it and does not restore it on reversal.
	await page.evaluate(() => window.__stageVisualTest!.setSpaceMouseZoom(1));
	await expect.poll(() => page.evaluate(() => window.__stageVisualTest!.getState().uiFocus)).toBeGreaterThan(0.95);
	// The zoom return uses a viewport of scroll distance; the short document
	// tail below this last split cannot provide that distance on every screen.
	await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), Math.max(0, moved.scroll - height - 32));
	await expect.poll(() => page.evaluate(() => window.__stageVisualTest!.getState().uiFocus)).toBeLessThan(0.01);
	await atAnchor(page, 'parts-list');
	expect(await page.evaluate(() => window.__stageVisualTest!.getState().uiFocus)).toBeLessThan(0.01);
	await page.screenshot({ path: info.outputPath('compact-model-and-list.png') });
});

test('compact assembly tracks a drag across an Android address bar resize', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU);
	// Isolate browser-bar movement from hardware tilt and wait for the assembly pose.
	await page.addInitScript(() => window.addEventListener('deviceorientation', event => event.stopImmediatePropagation(), true));
	await page.setViewportSize({ width: 390, height: 780 });
	await open(page, 'brick-police-medi');
	const id = 'assembly-instructions';
	const anchor = (await pose(page)).anchors!.find(a => a.id === id)!;
	const y = Math.round(anchor.scrollY - 125);
	await page.evaluate(top => scrollTo(0, top), y);
	await expect.poll(async () => Math.abs((await pose(page)).scrollY - y)).toBeLessThan(1);
	await page.evaluate(() => window.__stageVisualTest!.settle(30));
	const start = await dimensions(page, id);
	const touch = await page.context().newCDPSession(page);
	await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 22, y: 580 }] });
	for (let i = 1; i <= 8; i++) {
		await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 22, y: 580 - i * 9 }] });
		await page.waitForTimeout(70);
	}
	await expect.poll(async () => (await pose(page)).scrollY - y).toBeGreaterThan(30);
	await page.evaluate(() => window.__stageVisualTest!.settle(30));
	const before = await dimensions(page, id);
	expect(before.model.y).toBeLessThan(start.model.y - 20);
	expect(Math.abs(before.frame.top - before.slot.y)).toBeLessThan(2);
	// The browser chrome changes innerHeight while the small CSS viewport stays put.
	for (const height of [840, 780]) {
		await page.evaluate(value => {
			Object.defineProperty(window, 'innerHeight', { configurable: true, value });
			window.visualViewport?.dispatchEvent(new Event('resize'));
			window.dispatchEvent(new Event('resize'));
		}, height);
		await page.evaluate(() => window.__stageVisualTest!.settle(12));
		const after = await dimensions(page, id);
		expect(after.slot.height).toBeCloseTo(before.slot.height, 1);
		expect(after.frame.top).toBeCloseTo(before.frame.top, 1);
		expect(Math.abs(after.model.y - before.model.y)).toBeLessThan(1);
		expect(Math.abs(after.model.height - before.model.height)).toBeLessThan(1);
	}
	await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	await page.evaluate(() => window.__stageVisualTest!.settle(30));
	const released = await dimensions(page, id);
	expect(Math.abs(released.model.y - before.model.y)).toBeLessThan(1);
});

test('3XL keeps one fixed stage and no hero drift before the first section', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width: 2754, height: 1000 }); await open(page);
	const initial = await pose(page), frame = initial.modelFrame!;
	for (const anchor of initial.anchors!) expect(anchor.modelFrame).toEqual(frame);
	const hold = initial.anchors![1].transitionStart!;
	expect(hold).toBeGreaterThan(0);
	const projection = await page.evaluate(() => window.__stageVisualTest!.getDetailProjection('hero')!);
	const top = Math.min(24, hold / 2);
	await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), top);
	await expect.poll(async () => Math.abs((await pose(page)).scrollY - top)).toBeLessThan(1);
	await page.evaluate(() => window.__stageVisualTest!.settle(30));
	expect((await pose(page)).story!.position).toBe(0);
	expect((await pose(page)).modelFrame).toEqual(frame);
	const after = await page.evaluate(() => window.__stageVisualTest!.getDetailProjection('hero')!);
	after.forEach((value, index) => expect(value).toBeCloseTo(projection[index], 5));
});
