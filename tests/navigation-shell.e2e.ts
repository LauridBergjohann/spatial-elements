import { expect, test } from '@playwright/test';
import { resolveMenuOffset, resolveResponsiveLayout } from '../packages/core/src/spatial-element/responsiveLayout';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

for (const javaScriptEnabled of [false, true]) {
	test(`navigation owns its boxes and bounded scrolling ${javaScriptEnabled ? 'after hydration' : 'without JavaScript'}`, async ({ browser, baseURL }) => {
		const context = await browser.newContext({ baseURL, javaScriptEnabled, viewport: { width: 1700, height: 800 } });
		try {
			const page = await context.newPage();
			if (javaScriptEnabled) await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
			await page.goto('/proof/theming/layout-cards');
			const menu = page.locator('.ps-navigation .header');
			const satellite = page.locator('.ps-navigation .satellite.right');
			for (const width of [320, 600, 840, 1200, 1599, 1600, 1809, 2300]) {
				await page.setViewportSize({ width, height: 800 });
				await page.evaluate(() => window.scrollTo(0, 0));
				const scrollbarWidth = await page.evaluate(() => innerWidth - document.documentElement.clientWidth);
				const expected = resolveResponsiveLayout({ width, height: 800, scrollbarWidth });
				await expect.poll(async () => (await menu.boundingBox())!.height).toBe(expected.menu.height);
				const bounds = (await menu.boundingBox())!;
				expect(bounds.x).toBeCloseTo(expected.menu.x, 0);
				expect(bounds.width).toBeCloseTo(expected.menu.width, 0);
				expect(bounds.y).toBeCloseTo(expected.menu.y, 0);
				if (expected.satellites) {
					const box = (await satellite.boundingBox())!;
					expect(box).toMatchObject({ x: expected.satellites.right.x, y: expected.satellites.right.y,
						width: expected.satellites.right.width, height: expected.satellites.right.height });
				} else await expect(satellite).toBeHidden();
				expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
			}
			await page.setViewportSize({ width: 1700, height: 800 });
			for (const requested of [0, 48, 112, 140, 300, 140, 0]) {
				await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), requested);
				await expect.poll(() => page.evaluate(() => scrollY)).toBe(requested);
				await expect.poll(async () => (await menu.boundingBox())!.y).toBeCloseTo(16 + resolveMenuOffset(requested), 0);
				await expect.poll(async () => (await satellite.boundingBox())!.y).toBeCloseTo(28 + resolveMenuOffset(requested), 0);
			}
			await page.setViewportSize({ width: 2300, height: 800 });
			await page.goto('/proof/theming/elements/cube');
			await page.evaluate(() => window.scrollTo({ top: 300, behavior: 'instant' }));
			expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
			await expect.poll(async () => (await menu.boundingBox())!.y).toBeCloseTo(16, 0);
			await expect.poll(async () => (await satellite.boundingBox())!.y).toBeCloseTo(28, 0);
			const breadcrumb = page.getByRole('navigation', { name: 'Breadcrumb' });
			// The 3XL pane heading reserves a compact 24px breadcrumb row.
			await expect(breadcrumb).toHaveCSS('height', '24px');
			await expect(breadcrumb.locator('[aria-current="page"]')).toBeHidden();
		} finally { await context.close(); }
	});
}

test('native menu links remain reachable on small screens', async ({ browser, baseURL }) => {
	const context = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 320, height: 700 } });
	try {
		const page = await context.newPage();
		await page.goto('/demo/layout-cards');
		await page.locator('.mobile-menu > summary').click();
		await page.locator('.mobile-menu').getByRole('link', { name: 'List', exact: true }).click();
		await expect(page).toHaveURL(/\/demo\/categories\/list$/);
	} finally { await context.close(); }
});

test('appearance actions fit satellites and remain reachable inside the compact menu', async ({ page }) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.setViewportSize({ width: 1700, height: 800 });
	await page.goto('/proof/theming/layout-cards');
	await page.locator('.ps-navigation .satellite.right').getByRole('button', { name: 'Appearance', exact: true }).click();
	const popup = page.locator('[data-appearance-popover]:popover-open');
	await expect(popup.getByRole('button', { name: 'System appearance' })).toBeVisible();
	await popup.getByRole('button', { name: 'Dark mode' }).click();
	await expect(page.locator('.brand-stage-shell')).toHaveAttribute('data-color-scheme', 'dark');
	await page.setViewportSize({ width: 320, height: 700 });
	await page.locator('.settings summary').click();
	await page.locator('.settings-panel').getByRole('button', { name: 'Appearance', exact: true }).click();
	await expect(popup.getByRole('button', { name: 'System appearance' })).toBeVisible();
	await popup.getByRole('button', { name: 'Light mode' }).click();
	await expect(page.locator('.brand-stage-shell')).toHaveAttribute('data-color-scheme', 'light');
});

test('the virtual document uses one shell compensation and keeps menu content alive across navigation', async ({ page }) => {
	await page.setViewportSize({ width: 1700, height: 800 });
	await page.goto('/demo/layout-cards');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', /enhanced|fallback|unsupported/, { timeout: 45_000 });
	test.skip(!(await page.locator('.stage').evaluate(node => node.classList.contains('stage-virtual-scroll-active'))), 'WebGPU enhancement unavailable');
	await page.locator('.ps-navigation .header').evaluate(node => (node as HTMLElement).dataset.lifetimeProbe = 'persistent');
	for (const target of [0, 48, 112, 140, 300, 0]) {
		await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), target);
		await expect.poll(async () => (await page.locator('.ps-navigation .header').boundingBox())!.y).toBeCloseTo(16 + resolveMenuOffset(target), 0);
	}
	await page.locator('.ps-navigation .header').getByRole('link', { name: 'List', exact: true }).click();
	await expect(page).toHaveURL(/\/demo\/categories\/list$/);
	// Wait for the outgoing navigation projection to be released.
	await expect(page.locator('.ps-navigation .header')).toHaveCount(1);
	await expect(page.locator('.ps-navigation .header')).toHaveAttribute('data-lifetime-probe', 'persistent');
	await expect(page.locator('.ps-navigation .header')).toBeVisible();
});

for (const source of ['list', 'carousel']) {
	test(`${source} to detail keeps the top menu visible throughout the transition`, async ({ page }) => {
		await page.setViewportSize({ width: 1700, height: 1200 });
		await page.goto(`/demo/categories/${source}?stage-test=1`);
		await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', /enhanced|fallback|unsupported/, { timeout: 45_000 });
		test.skip(!(await page.locator('.stage').evaluate(node => node.classList.contains('stage-virtual-scroll-active'))), 'WebGPU enhancement unavailable');
		await expect(page.locator(source === 'list' ? '.spatial-element-card' : '.carousel-spatial-element.selected').first())
			.toHaveAttribute('data-catalog-model-ready', '');
		await page.locator('.ps-navigation .header').evaluate(node => (node as HTMLElement).dataset.lifetimeProbe = 'persistent');
		await page.evaluate(() => {
			const samples: { transitioning: boolean; opacity: number }[] = [];
			let frame = 0;
			const sample = () => {
				let opacity = 0;
				// Decorative capture copies intentionally strip author data attributes.
				for (const menu of document.querySelectorAll<HTMLElement>('.header.ps-content-width')) {
					const rect = menu.getBoundingClientRect();
					if (rect.width < 100 || rect.height < 20 || rect.top < -1 || rect.bottom > 100) continue;
					let alpha = 1;
					for (let ancestor: HTMLElement | null = menu; ancestor; ancestor = ancestor.parentElement) {
						const style = getComputedStyle(ancestor);
						if (style.visibility !== 'visible' || style.display === 'none') { alpha = 0; break; }
						alpha *= Number(style.opacity);
					}
					opacity = Math.max(opacity, alpha);
				}
				samples.push({ transitioning: Boolean(document.querySelector('.stage[data-catalog-transition]')), opacity });
				frame = requestAnimationFrame(sample);
			};
			(window as typeof window & { stopShellProbe: () => typeof samples }).stopShellProbe = () => { cancelAnimationFrame(frame); return samples; };
			sample();
		});
		const link = source === 'list' ? page.locator('.spatial-element-card').first()
			: page.locator('.carousel-spatial-element.selected .spatial-element-target').first();
		// A tall viewport keeps the complete 3D hit rectangle visible while the
		// pointer and source geometry settle before the intended top-to-top click.
		await link.hover();
		await page.evaluate(() => window.__stageVisualTest!.settle(30));
		expect(await page.evaluate(() => scrollY)).toBe(0);
		await link.click();
		await expect(page).toHaveURL(/\/demo\/elements\//);
		await expect(page.locator('.stage')).not.toHaveAttribute('data-catalog-transition', /.+/);
		const samples = await page.evaluate(() => (window as typeof window & {
			stopShellProbe: () => { transitioning: boolean; opacity: number }[]
		}).stopShellProbe());
		expect(samples.some(sample => sample.transitioning)).toBe(true);
		expect(samples.every(sample => sample.opacity >= 0.95)).toBe(true);
		await expect(page.locator('.ps-navigation .header')).toHaveAttribute('data-lifetime-probe', 'persistent');
	});
}


test('compact navigation stays above projected detail content and restores dropdowns on close', async ({ page }) => {
	await page.setViewportSize({ width: 600, height: 800 });
	await page.goto('/proof/theming/elements/cube?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced');
	await page.locator('.settings summary').click();
	await expect(page.locator('.settings-panel')).toHaveAttribute('popover', 'manual');
	await page.locator('.settings-panel').getByRole('button', { name: 'Appearance', exact: true }).click();
	await page.locator('[data-appearance-popover]:popover-open').getByRole('button', { name: 'Dark mode', exact: true }).click();
	await expect(page.locator('.brand-stage-shell')).toHaveAttribute('data-color-scheme', 'dark');
	await page.keyboard.press('Escape');
	await expect(page.locator('.settings-panel')).toBeHidden();
	await expect(page.locator('.settings-panel')).not.toHaveAttribute('popover');
	await page.locator('.mobile-menu > summary').click();
	await expect(page.locator('.mobile-panel')).toHaveAttribute('popover', 'manual');
	await page.locator('.mobile-menu').getByRole('link', { name: 'List', exact: true }).click();
	await expect(page).toHaveURL(/categories\/list$/);
	await expect(page.locator('.mobile-panel')).toBeHidden();
	await expect(page.locator('.mobile-panel')).not.toHaveAttribute('popover');
});
