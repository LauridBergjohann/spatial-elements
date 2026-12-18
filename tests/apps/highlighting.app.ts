import { test, expect, type Page } from '@playwright/test';
import type { StageVisualTestController } from '../../packages/core/src/stage/stageVisualTest.js';

declare global {
	interface Window {
		__stageVisualTest?: StageVisualTestController;
	}
}

const slider = (page: Page) => page.locator('#assembly-instructions-step');
const view = (page: Page) => page.evaluate(() => window.__stageVisualTest!.getInspection()!);
async function open(page: Page) {
	await page.goto('/showcase/playground/brick-police-maxi/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	await page
		.locator('a[href="#assembly-instructions"]')
		.last()
		.evaluate((n) => (n as HTMLElement).click());
	await expect(slider(page)).toBeEnabled();
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getSequence()?.assembly?.id))
		.toBe('assembly-instructions');
	await slider(page).fill('22');
	await expect.poll(async () => (await view(page))?.ready).toBe(true);
	return page.locator('[data-build-part]').filter({ hasText: '2×' }).first();
}
test('step focus preserves the current pair, keyboard activation and replacement clear only on step change', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU);
	const pair = await open(page);
	const mode = page.locator('.focus-mode');
	await expect(mode).toHaveAttribute('aria-pressed', 'true');
	await page.keyboard.press('Tab');
	await pair.focus();
	await expect
		.poll(async () => (await view(page)).targets.filter((t) => t.outline === 1.5).length)
		.toBe(2);
	await pair.press('Enter');
	await expect(pair).toHaveAttribute('aria-pressed', 'true');
	await expect.poll(async () => (await view(page)).targets.filter((t) => t.tinted).length).toBe(2);
	await pair.press('Space');
	await expect(pair).toHaveAttribute('aria-pressed', 'false');
	await pair.press('Space');
	await mode.click();
	await expect(mode).toHaveAttribute('aria-pressed', 'false');
	await expect(pair).toHaveAttribute('aria-pressed', 'true');
	await page.keyboard.press('Escape');
	await expect(pair).toHaveAttribute('aria-pressed', 'false');
	await pair.click();
	const other = page.locator('[data-build-part][aria-pressed=false]').first();
	await other.click();
	await expect(pair).toHaveAttribute('aria-pressed', 'false');
	await expect(page.locator('[data-build-part][aria-pressed=true]')).toHaveCount(1);
	await slider(page).fill('6');
	await expect.poll(async () => (await view(page)).targets.some((t) => t.outline)).toBe(false);
	await expect(mode).toHaveAttribute('aria-pressed', 'false');
	const t = (await view(page)).targets.find((t) => t.pickable)!;
	expect(t).toBeDefined();
	await page.mouse.click(t.x, t.y);
	await expect(page.locator('[data-build-part][aria-pressed=true]')).toHaveAttribute(
		'data-build-part',
		t.itemId!
	);
	await page.mouse.click(page.viewportSize()!.width - 65, t.y);
	await expect(page.locator('[data-build-part][aria-pressed=true]')).toHaveCount(0);
	await slider(page).fill('45');
	await expect(mode).toHaveCount(0);
});
test.describe('assembly on touch', () => {
	test.use({
		viewport: { width: 390, height: 844 },
		deviceScaleFactor: 2,
		isMobile: true,
		hasTouch: true
	});
	test('tap toggles current group, drag and pinch do not', async ({ page }) => {
		test.skip(!process.env.SPATIAL_GPU);
		const pair = await open(page);
		await pair.tap();
		await expect(pair).toHaveAttribute('aria-pressed', 'true');
		await expect.poll(async () => (await view(page)).hoveredItemId).toBeFalsy();
		await pair.tap();
		await expect(pair).toHaveAttribute('aria-pressed', 'false');
		await slider(page).fill('6');
		await expect.poll(async () => (await view(page)).targets.some((t) => t.pickable)).toBe(true);
		const target = (await view(page)).targets.find((t) => t.pickable)!;
		const { x, y, itemId } = target;
		await page.touchscreen.tap(x, y);
		await expect.poll(async () => (await view(page)).selectedItemId).toBe(itemId);
		const cdp = await page.context().newCDPSession(page);
		const send = (type: string, points: number[][]) =>
			cdp.send('Input.dispatchTouchEvent', {
				type,
				touchPoints: points.map(([id, x, y]) => ({ id, x, y }))
			});
		await send('touchStart', [[1, x, y]]);
		await send('touchMove', [[1, x + 25, y]]);
		await send('touchEnd', []);
		expect((await view(page)).selectedItemId).toBe(itemId);
		await send('touchStart', [
			[1, x, y],
			[2, x + 35, y]
		]);
		await send('touchMove', [
			[1, x - 10, y],
			[2, x + 45, y]
		]);
		await send('touchEnd', []);
		expect((await view(page)).selectedItemId).toBe(itemId);
	});
});

test('part selection follows appearance and viewport changes, but ends on page release', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU);
	await page.setViewportSize({ width: 1440, height: 940 });
	await page.emulateMedia({ colorScheme: 'light' });
	await page.goto('/showcase/industrial/item-workstation/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	await page
		.locator('a[href="#components"]')
		.last()
		.evaluate((n) => (n as HTMLElement).click());
	await expect.poll(async () => (await view(page))?.ready).toBe(true);
	await page.getByRole('button', { name: 'Show all' }).first().click();
	const button = page.locator('[data-inspection-item="rails"] button').first();
	await button.click();
	await expect(button).toHaveAttribute('aria-pressed', 'true');
	// The scrolling product header covers the site controls at this width.
	// Change appearance through the actual site switch without leaving the section.
	await page
		.getByRole('button', { name: 'Dark', exact: true, includeHidden: true })
		.first()
		.evaluate((node) => (node as HTMLButtonElement).click());
	await expect(page.locator('[data-ps-theme]').first()).toHaveAttribute('data-ps-theme', 'dark');
	await page.setViewportSize({ width: 1550, height: 955 });
	await page.evaluate(() => window.__stageVisualTest!.settle(16));
	await expect(button).toHaveAttribute('aria-pressed', 'true');
	await expect.poll(async () => (await view(page))?.selectedItemId).toBe('rails');
	await page.reload();
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	await expect.poll(async () => (await view(page))?.ready).toBe(true);
	expect((await view(page)).selectedItemId).toBeUndefined();
});
