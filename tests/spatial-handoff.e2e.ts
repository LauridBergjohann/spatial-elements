import { expect, test } from '@playwright/test';

test('a late decode and parent-only props cannot replace the last complete page', async ({ page }) => {
	await page.goto('/proof/spatial-handoff');
	const backdrop = page.locator('[data-spatial-backdrop="lake"]');
	const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
	await expect(backdrop).toHaveAttribute('data-portal-ready', 'false');
	await click('Change model');
	await expect(page.getByRole('heading')).toHaveText('Workshop');
	await click('Parent only');
	await click('Dark');
	await expect(backdrop).toHaveAttribute('data-aborted', 'light');
	await click('Late light');
	await expect(backdrop).toHaveAttribute('data-portal-ready', 'false');
	await click('Finish dark');
	await expect(backdrop).toHaveAttribute('data-portal-ready', 'true');
	await click('Failed decode');
	await expect(backdrop).toHaveAttribute('data-aborted', 'dark');
	await expect(backdrop).toHaveAttribute('data-portal-ready', 'true');
	await expect(page.getByRole('heading')).toHaveText('Workshop');
});
