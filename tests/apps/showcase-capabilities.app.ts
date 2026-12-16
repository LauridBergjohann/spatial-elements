import { expect, test } from '@playwright/test';

test('the website only announces fallback after initialization and a delay', async ({ page }) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.goto('/showcase/', { waitUntil: 'domcontentloaded' });
	const notice = page.locator('.webgpu-notice');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'fallback');
	await expect(notice).toBeHidden();
	await expect(notice).toBeVisible({ timeout: 5000 });
	await expect(notice).toHaveText(
		'WebGPU is unavailable on your machine. Some interactive features of Spatial Elements are therefore not available.'
	);
	await expect(page.locator('.capability-notice:visible')).toHaveCount(1);
});

test('the static website explains the lack of JavaScript without hydration', async ({
	browser
}) => {
	const page = await browser.newPage({ javaScriptEnabled: false });
	try {
		await page.goto('/showcase/');
		await expect(page.locator('.capability-notice:visible')).toHaveText(/JavaScript is disabled/);
		await expect(page.locator('.webgpu-notice')).toBeHidden();
	} finally {
		await page.close();
	}
});
