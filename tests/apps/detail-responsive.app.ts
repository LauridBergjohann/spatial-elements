import { expect, test } from '@playwright/test';

const product = '/showcase/playground/brick-volcano-atv/';

for (const gpu of process.env.SPATIAL_GPU ? [false, true] : [false]) {
	for (const width of [390, 720]) test(`mobile section menu fits and docks at ${width} (WebGPU: ${gpu})`, async ({ page }) => {
		await page.setViewportSize({ width, height: 900 });
		if (!gpu) await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
		await page.goto(product);
		await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', gpu ? 'enhanced' : 'fallback', { timeout: 60000 });
		const menu = page.locator('[data-spatial-element-tab-list]');
		const section = page.locator('#description');
		const panel = page.locator('[data-spatial-summary-aside] .spatial-element-panel');
		const anchor = page.locator('[data-spatial-element-tabs-panel-anchor]');
		await expect(menu).toBeVisible();
		await expect.poll(async () => {
			const [a, b, c] = await Promise.all([panel.boundingBox(), anchor.boundingBox(), section.boundingBox()]);
			return [b!.x, b!.width, b!.height, Math.round(b!.y - a!.y - a!.height), Math.round(c!.y - b!.y - b!.height)];
		}).toEqual([0, width, 44, 8, 0]);
		const corners = await panel.evaluate(node => {
			const css = getComputedStyle(node);
			return [css.borderTopLeftRadius, css.borderBottomLeftRadius];
		});
		expect(corners[0]).toBe(corners[1]);
		expect(corners[0]).not.toBe('0px');
		await page.evaluate(() => scrollTo({ top: document.querySelector('#description')!.getBoundingClientRect().top - 300, behavior: 'instant' }));
		const link = menu.locator('[href="#description"]');
		await expect(link).toBeInViewport();
		await link.focus();
		await page.keyboard.press('Enter');
		await expect(link).toHaveAttribute('aria-current', 'location');
		const dock = page.locator('[data-spatial-element-sticky-tabs][data-active]');
		await expect(dock).toBeVisible();
		await expect.poll(async () => (await dock.boundingBox())).toEqual({ x: 0, y: 76, width, height: 44 });
		await expect(dock).toHaveCSS('border-radius', '0px');
		await expect.poll(async () => (await section.boundingBox())!.y).toBeCloseTo(120, 0);
		await menu.locator('[href="#overview"]').click();
		await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
	});

	test(`3XL rail stays hidden past the first split and nested surfaces stay transparent (WebGPU: ${gpu})`, async ({ page }) => {
		await page.setViewportSize({ width: 2400, height: 1134 });
		if (!gpu) await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
		await page.goto(product);
		const ready = () => expect(page.locator('.stage')).toHaveAttribute('data-stage-state', gpu ? 'enhanced' : 'fallback', { timeout: 60000 });
		await ready();
		const rail = page.locator('[data-spatial-element-media-rail]');
		await expect(rail).toHaveJSProperty('inert', false);
		await expect(page.locator('#more-designs > .ps-section-surface')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
		const go = async (id: string) => {
			await page.locator('[data-spatial-element-tab-list] a[href="#' + id + '"]').click();
			await expect(page.locator('[data-spatial-element-tab-navigation-active]')).toHaveCount(0);
			await expect(page.locator('[data-spatial-element-tab-list] [aria-current]')).toHaveAttribute('href', '#' + id);
		};
		await go('assembly-instructions');
		await expect(rail).toHaveJSProperty('inert', true);
		await go('parts-list');
		await expect(rail).toHaveJSProperty('inert', true);
		await go('related');
		await expect(rail).toHaveJSProperty('inert', true);
		await expect(page.locator('[data-overflow-controls="sections"] button:visible')).toHaveCount(0);
		await go('overview');
		await expect(rail).toHaveJSProperty('inert', false);
		await page.goto('/showcase/consumer/logitech-brio-500/');
		await ready();
		await expect(page.locator('[data-spatial-split-section]')).toHaveCount(0);
		await page.locator('[data-spatial-element-tab-list] a').last().click();
		await expect(page.locator('[data-spatial-element-tab-navigation-active]')).toHaveCount(0);
		await expect(rail).toHaveJSProperty('inert', false);
	});
}
