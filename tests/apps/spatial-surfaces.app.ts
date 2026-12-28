import { expect, test } from '@playwright/test';

test('monitor controls stay hidden on the desk poster', async ({ page }) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/showcase/consumer/');
	await expect(page.locator('[data-spatial-hero] picture img')).toBeVisible();
	await expect(page.locator('[data-spatial-surface]')).toBeHidden();
	await expect(page.getByRole('button', { name: 'Next desk product' })).toHaveCount(0);
	await expect(page.locator('#collection a').first()).toBeVisible();
});

test('the desk switches products, projects on orbit and releases its links', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires a WebGPU browser');
	const errors: string[] = [];
	page.on('pageerror', error => errors.push(error.message));
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/showcase/consumer/?stage-test=1');
	const display = page.locator('[data-spatial-surface="desk-products"]');
	await expect(display).toBeVisible({ timeout: 60000 });
	const link = display.locator('a');
	const first = await link.getAttribute('href');
	const next = display.getByRole('button');
	const content = display.locator(':scope > div');
	// Inspect local transforms: the parent's projection moves with the pointer.
	const pose = () => content.evaluate(el => {
		const { transform, scale, translate } = getComputedStyle(el);
		return [transform, scale, translate];
	});
	const rest = await pose();
	await next.hover();
	await expect(content).toHaveCSS('outline-style', 'solid');
	const stroke = await content.evaluate(el => {
		const css = getComputedStyle(el);
		return parseFloat(css.outlineWidth) * el.getBoundingClientRect().width / el.offsetWidth;
	});
	expect(stroke).toBeGreaterThan(2.4);
	expect(stroke).toBeLessThan(3.6);
	expect(await pose()).toEqual(rest);
	await next.click();
	const href = await link.getAttribute('href');
	expect(href).not.toBe(first);
	await expect(display.locator('img')).toHaveJSProperty('complete', true);
	expect(await display.locator('img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
	const transform = await display.evaluate(el => el.style.transform);
	await page.evaluate(() => window.__stageVisualTest!.setHeroOrbit(0.08, -0.02, 0.9, 0, 0));
	await expect.poll(() => display.evaluate(el => el.style.transform)).not.toBe(transform);
	await next.focus();
	await page.keyboard.press('Shift+Tab');
	await expect(link).toBeFocused();
	await expect(content).toHaveCSS('outline-style', 'solid');
	expect(await pose()).toEqual(rest);
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(href!);
	await expect(display).toHaveCount(0);
	await page.goBack();
	await expect(display).toBeVisible({ timeout: 45000 });
	await expect(display).toHaveCount(1);
	await page.evaluate(() => window.scrollTo(0, 520));
	await expect(next).toBeHidden();
	await page.evaluate(() => window.scrollTo(0, 0));
	await expect(next).toBeVisible();
	expect(errors).toEqual([]);
});
