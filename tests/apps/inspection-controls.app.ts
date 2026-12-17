import { test, expect, type Page } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

async function open(page: Page, width: number, path = 'playground/brick-police-maxi') {
	await page.setViewportSize({ width, height: width < 840 ? 844 : 1000 });
	await page.goto('/showcase/' + path + '/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	await page.evaluate(() => window.__stageVisualTest!.settle(30));
}
async function enter(page: Page, id: string) {
	await page.evaluate((id) => {
		const anchor = window.__stageVisualTest!.getDetailPose()!.anchors!.find((a) => a.id === id)!;
		scrollTo({ top: anchor.scrollY, behavior: 'instant' });
	}, id);
	await page.evaluate(() => window.__stageVisualTest!.settle(45));
}

test.beforeEach(() => test.skip(!process.env.SPATIAL_GPU));

test('inspection fullscreen keeps a filtered tool selection through native exit', async ({ page }) => {
	await open(page, 1440, 'workbench/kraftform-kompakt');
	await enter(page, 'set-contents');
	const section = page.locator('#set-contents');
	await section.getByRole('searchbox').fill('Zyklop Speed ratchet');
	await page.locator('[data-spatial-inspection-controls]').getByRole('button', { name: 'Fullscreen' }).click();
	const panel = page.locator('[data-inspection-fullscreen-panel]');
	await expect(panel.getByRole('searchbox')).toHaveValue('Zyklop Speed ratchet');
	await panel.locator('[data-inspection-item] button').click();
	await expect(panel.locator('[data-inspection-item] button')).toHaveAttribute('aria-pressed', 'true');
	await page.evaluate(async () => {
		if (document.fullscreenElement) await document.exitFullscreen();
		else window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
	});
	await expect(panel).toHaveCount(0);
	await expect(section.getByRole('searchbox')).toHaveValue('Zyklop Speed ratchet');
	await expect(section.locator('[data-inspection-item] button')).toHaveAttribute('aria-pressed', 'true');
});

test('3XL hides the rail for assembly and inspection, zoom restores the minimap alone', async ({
	page
}) => {
	await open(page, 2754);
	const rail = page.locator('[data-spatial-element-media-rail]');
	const maps = () =>
		page.evaluate(() => window.__stageVisualTest!.getVisibilityStats().visibleMinimaps);
	await expect.poll(maps).toBe(1);
	await enter(page, 'assembly-instructions');
	await expect(rail).toHaveAttribute('inert', '');
	await expect.poll(maps).toBe(0);
	const row = page.locator('[data-inspection-item]').first();
	await expect(row).toBeInViewport();
	await expect(page.locator('#parts-list')).not.toHaveAttribute('data-active', 'true');
	// Hit the quantity, beyond the title button's original bounds.
	const quantity = (await row.locator('td').last().boundingBox())!;
	await page.mouse.click(quantity.x + 10, quantity.y + quantity.height / 2);
	await expect(page.locator('#parts-list')).toHaveAttribute('data-active', 'true');
	await expect(row.getByRole('button')).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('[data-spatial-element-root]')).not.toHaveAttribute(
		'data-spatial-element-tab-navigation-active',
		''
	);
	await expect.poll(maps).toBe(0);
	await expect(rail.locator('img:not(.minimap-poster)').first()).toBeHidden();
	const selected = () =>
		page.evaluate(() => window.__stageVisualTest!.getInspection()!.selectedItemId);
	await expect.poll(selected).toBe(await row.getAttribute('data-inspection-item'));
	const middle = (await row.locator('td').first().boundingBox())!;
	await page.mouse.click(middle.x + 5, middle.y + middle.height / 2);
	await expect.poll(selected).toBeUndefined();
	const point = await page.evaluate(() =>
		window
			.__stageVisualTest!.getInspection()!
			.targets.find((t) => t.pickable && t.x > 180 && t.x < 1350 && t.y > 100 && t.y < 900)!
	);
	await page.mouse.dblclick(point.x, point.y);
	await expect.poll(maps).toBe(1);
	await expect(rail.locator('img:not(.minimap-poster)').first()).toBeHidden();
	await page.evaluate(() => window.__stageVisualTest!.setSpaceMouseZoom(0));
	await expect.poll(maps).toBe(0);
	await enter(page, 'overview');
	await expect.poll(maps).toBe(1);
	await expect(rail.locator('img:not(.minimap-poster)').first()).toBeVisible();
});

test('phone preview passes touch scrolling to the page and the full inventory sorts without losing selection', async ({
	page
}) => {
	await open(page, 390);
	await enter(page, 'parts-list');
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getInspection()?.ready))
		.toBe(true);
	const list = page.locator('.table-space');
	const box = (await list.boundingBox())!;
	const before = await page.evaluate(() => scrollY);
	const cdp = await page.context().newCDPSession(page);
	for (let i = 0; i < 6; i++)
		await cdp.send('Input.dispatchTouchEvent', {
			type: i === 0 ? 'touchStart' : 'touchMove',
			touchPoints: [{ id: 1, x: box.x + 100, y: box.y + box.height - 12 - 24 * i }]
		});
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before + 20);
	await page.evaluate(() => window.__stageVisualTest!.settle(45));
	await enter(page, 'parts-list');
	await page.getByRole('button', { name: 'Show all' }).click();
	const rows = page.locator('[data-inspection-item]');
	const ids = () =>
		rows.evaluateAll((els) => els.map((el) => el.getAttribute('data-inspection-item')));
	const initial = await ids();
	const first = rows.first();
	await first.getByRole('button').click();
	const qty = page.getByRole('columnheader', { name: 'Quantity' });
	for (const direction of ['ascending', 'descending', 'none']) {
		await qty.click();
		if (direction === 'none') {
			await expect(qty).not.toHaveAttribute('aria-sort');
			expect(await ids()).toEqual(initial);
		} else {
			await expect(qty).toHaveAttribute('aria-sort', direction);
			const values = await rows.locator('td:last-child').allTextContents();
			const amounts = values.map(Number);
			expect(amounts).toEqual(
				[...amounts].sort((a, b) => (direction === 'ascending' ? a - b : b - a))
			);
		}
		await expect(page.locator('[data-inspection-item].selected')).toHaveAttribute(
			'data-inspection-item',
			initial[0]!
		);
	}
});

test('only XS hides function and only XS/S put search in the title area', async ({ page }) => {
	await open(page, 390, 'workbench/kraftform-kompakt');
	for (const width of [390, 700, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await page.evaluate(() => window.__stageVisualTest!.settle(20));
		await enter(page, 'set-contents');
		const section = page.locator('#set-contents');
		const field = section.getByRole('searchbox');
		await expect(section.locator('thead th').nth(1)).toBeVisible({ visible: width >= 600 });
		await expect(field).toBeVisible({ visible: width >= 840 });
		if (width < 840) {
			const heading = section.getByRole('heading');
			const y = (await heading.boundingBox())!.y;
			await section.getByRole('button', { name: 'Search entries' }).click();
			await expect(field).toBeFocused();
			expect(Math.abs((await field.boundingBox())!.y - y)).toBeLessThan(12);
			await field.fill('Zyklop Speed ratchet');
			await expect(section.locator('tbody tr')).toHaveCount(1);
			await section.getByRole('button', { name: 'Close search' }).click();
			await expect(heading).toBeVisible();
			await expect(section.locator('tbody tr').nth(1)).toBeVisible();
		}
	}
});
