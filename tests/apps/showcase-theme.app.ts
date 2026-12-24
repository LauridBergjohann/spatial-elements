import { expect, test } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

test('Page Sections palette reaches content, spatial surfaces and the footer in both modes', async ({ page }, info) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.goto('/docs/');
	for (const mode of ['Dark', 'Light']) {
		await page.getByRole('button', { name: mode, exact: true }).filter({ visible: true }).click();
		const colors = mode === 'Dark' ? {
			background: '#34373f', 'section-standard': '#1f2126',
			'section-muted': '#23272e', ink: '#e5e5e6', body: '#e6e6e6',
			accent: '#2bc093', 'on-accent': '#1c1e22', border: '#373a42',
			'footer-background': '#212126', 'footer-ink': '#aaaaaa',
			'footer-bar-background': '#262a30', 'footer-bar-ink': 'hsl(220, 5%, 65%)'
		} : {
			background: '#e7ebe9', 'section-standard': '#ffffff', 'section-muted': '#f2f2f2',
			ink: '#141414', body: '#666666', accent: '#007b5e', 'on-accent': '#ffffff', border: '#dbdbdb',
			'footer-background': '#007b5e', 'footer-ink': '#ffffff', 'footer-bar-background': '#bdbdbd', 'footer-bar-ink': '#333333'
		};
		const differences = await page.evaluate(colors => {
			const probe = document.createElement('span'); document.body.append(probe);
			const normalize = (color: string) => { probe.style.color = color; return getComputedStyle(probe).color; };
			const errors: string[] = [];
			for (const selector of ['.ps-shell', '.ps-navigation .header', '.site-footer']) {
				const style = getComputedStyle(document.querySelector(selector)!);
				for (const [name, expected] of Object.entries(colors)) {
					// The stage uses a transparent HTML background above its theme-colored canvas.
					if (name === 'background' && selector !== '.ps-shell') continue;
					const actual = normalize(style.getPropertyValue('--ps-' + name));
					if (actual !== normalize(expected)) errors.push(`${selector} ${name}: ${actual} != ${normalize(expected)}`);
				}
			}
			probe.remove(); return errors;
		}, colors);
		expect(differences).toEqual([]);
		await page.locator('.site-footer').scrollIntoViewIfNeeded();
		await page.screenshot({ path: info.outputPath(`page-sections-footer-${mode}.png`) });
		await page.evaluate(() => scrollTo(0, 0));
	}
});

test('shared floating panels inherit the spatial tint and blur in both color modes', async ({ page }) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.setViewportSize({ width: 390, height: 900 });
	await page.goto('/docs/');
	for (const mode of ['Dark', 'Light']) {
		const settings = page.locator('.settings > summary');
		await settings.click();
		await page.getByRole('button', { name: mode, exact: true }).filter({ visible: true }).click();
		await expect(page.locator('.settings[open]')).toHaveCount(0);
		await settings.click();
		const panel = page.locator('.settings > :popover-open');
		await expect(panel).toBeVisible();
		await expect.poll(() => panel.evaluate(node => {
			const style = getComputedStyle(node);
			return ['--ps-panel-background', '--ps-panel-tint-opacity', '--ps-panel-backdrop-blur']
				.map(name => style.getPropertyValue(name).trim());
		})).toEqual([mode === 'Dark' ? 'rgb(31 33 38)' : 'rgb(255 255 255)', '0.8', '16px']);
		await expect(panel).toHaveCSS('backdrop-filter', 'blur(16px)');
		await expect(panel).toHaveCSS('color-scheme', mode.toLowerCase());
		await page.keyboard.press('Escape');
	}
});

for (const enhanced of process.env.SPATIAL_GPU ? [false, true] : [false]) {
	test(`Exclusive scopes the Watches theme and preserves navigation (enhanced: ${enhanced})`, async ({ page }, info) => {
		const errors: string[] = [];
		page.on('pageerror', error => errors.push(error.message));
		if (!enhanced) await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
		await page.goto('/showcase/');
		const header = page.locator('.ps-navigation [data-spatial-shell-menu]');
		const menu = page.locator('.ps-navigation');
		for (const mode of ['Dark', 'Light']) {
			const settings = page.locator('.settings > summary');
			const compact = await settings.isVisible();
			if (compact) await settings.click();
			await page.getByRole('button', { name: mode, exact: true }).filter({ visible: true }).click();
			const collection = page.locator('#areas .copy-link[href="/showcase/exclusive/"]');
			// The second row's caption sits below the viewport. Scroll the
			// page itself before clicking inside the nested overlay region.
			await collection.evaluate(link => window.scrollBy(0, link.getBoundingClientRect().top - 360));
			await expect(collection).toBeInViewport();
			await collection.click();
			await expect(page).toHaveURL(/\/showcase\/exclusive\/$/);
			if (enhanced) {
				await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
				await expect(page.locator('[data-catalog-transition]')).toHaveCount(0, { timeout: 30000 });
			}
			await expect(header).toHaveCSS('border-radius', compact ? '0px' : '22px');
			await expect(menu.getByRole('link', { name: 'Showcase', exact: true }).filter({ visible: true })).toHaveCSS('color', 'rgb(255, 255, 255)');
			const expectedAccent = mode === 'Dark' ? '#d5b975' : '#caa75c';
			await expect.poll(() => header.evaluate(node => getComputedStyle(node).getPropertyValue('--ps-accent').trim())).toBe(expectedAccent);
			await expect(page.locator('[data-spatial-navigation-glass]')).toHaveCount(1);
			await expect(menu.getByRole('link', { name: 'Documentation', exact: true }).filter({ visible: true })).toBeVisible();
			await page.screenshot({ path: info.outputPath(`exclusive-collection-${mode}.png`) });
			const palette = mode === 'Dark'
				? ['#0a211c', '#071a16', 'rgb(22 25 32)']
				: ['#103328', '#0b2a22', 'rgb(31 31 31)'];
			const checkPalette = () => expect.poll(() => header.evaluate(node => {
				const style = getComputedStyle(node);
				return ['--ps-section-standard', '--ps-section-muted', '--ps-panel-background']
					.map(name => style.getPropertyValue(name).trim());
			})).toEqual(palette);
			await checkPalette();
			// The collection now follows both stories. Scroll the enhanced page
			// before clicking, as its cards can be far below the initial viewport.
			const watch = page.locator('#collection').getByRole('link', { name: 'Chronograph', exact: true });
			await page.mouse.move(600, 450);
			await page.mouse.wheel(0, (await watch.boundingBox())!.y - 280);
			await expect(watch).toBeInViewport();
			await watch.click();
			await expect(page).toHaveURL(/\/showcase\/exclusive\/chronograph\/$/);
			expect(await page.locator('.brand-stage-shell').evaluate(el => {
				const s = getComputedStyle(el);
				return ['tint-rgb', 'tint-opacity', 'backdrop-blur'].every(key => {
					const panel = s.getPropertyValue('--spatial-element-panel-' + key).trim();
					return panel && s.getPropertyValue('--spatial-element-docked-panel-' + key).trim() === panel;
				});
			})).toBe(true);
			if (enhanced) {
				await expect(page.locator('.stage')).toHaveAttribute('data-stage-page-ready', '', { timeout: 60000 });
				await expect(page.locator('[data-catalog-transition]')).toHaveCount(0, { timeout: 30000 });
				await expect(page.locator('[data-stage-panel-bound][data-stage-panel-surface="glass"]').first()).toBeAttached();
			}
			await expect(header).toHaveCSS('border-radius', compact ? '0px' : '22px');
			await checkPalette();
			await expect(page.getByRole('navigation', { name: 'Breadcrumb', exact: true }).filter({ visible: true }).first().getByRole('link', { name: 'Beyond the Ordinary', exact: true })).toHaveAttribute('href', '/showcase/exclusive/');
			await page.screenshot({ path: info.outputPath(`exclusive-${mode}.png`) });
			await menu.getByRole('link', { name: 'Showcase', exact: true }).filter({ visible: true }).click();
			await expect(page).toHaveURL(/\/showcase\/$/);
			if (enhanced) await expect(page.locator('[data-catalog-transition]')).toHaveCount(0, { timeout: 30000 });
			await expect(header).toHaveCSS('border-radius', compact ? '0px' : '12px');
			await expect(page.locator('[data-spatial-navigation-glass]')).toHaveCount(0);
			await expect.poll(() => header.evaluate(node => getComputedStyle(node).getPropertyValue('--ps-accent').trim())).toBe(mode === 'Dark' ? '#2bc093' : '#007b5e');
		}
		expect(errors).toEqual([]);
	});
}

if (process.env.SPATIAL_GPU) test('Exclusive header glass and satellites follow every zoom frame', async ({ page }, info) => {
	await page.goto('/showcase/exclusive/chronograph/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-page-ready', '', { timeout: 60000 });
	await expect.poll(() => page.evaluate(() => Boolean(window.__stageVisualTest))).toBe(true);
	const error = await page.evaluate(async () => {
		const api = window.__stageVisualTest!;
		const panels = [...document.querySelectorAll<HTMLElement>('[data-spatial-shell-menu], [data-spatial-shell-right]')];
		if (panels.length !== 2) throw new Error('Expected header and satellite');
		let maxError = 0;
		for (const step of [...Array.from({ length: 21 }, (_, i) => i), ...Array.from({ length: 21 }, (_, i) => 20 - i)]) {
			await api.setView({ zoom: step / 20 }, 1);
			for (const panel of panels) {
				const gpu = api.getPanelRect(panel), dom = panel.getBoundingClientRect();
				if (!gpu) {
					if (getComputedStyle(panel).visibility !== 'hidden') throw new Error(`Visible shell has no surface at zoom ${step / 20}`);
					continue;
				}
				for (const key of ['x', 'y', 'width', 'height'] as const) maxError = Math.max(maxError, Math.abs(dom[key] - gpu[key]));
			}
		}
		return maxError;
	});
	expect(error).toBeLessThan(0.6);
	await page.evaluate(() => window.__stageVisualTest!.setView({ zoom: 0.45 }));
	await page.screenshot({ path: info.outputPath('exclusive-header-zoom.png') });
});

test('appearance follows the system until a choice is made for this tab', async ({ page, context }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.goto('/showcase/consumer/');
	const shell = page.locator('.brand-stage-shell');
	await expect(shell).toHaveAttribute('data-color-scheme', 'dark');
	await page.emulateMedia({ colorScheme: 'light' });
	await expect(shell).toHaveAttribute('data-color-scheme', 'light');
	await page.locator('summary[aria-label="Settings"], summary[title="Settings"]').filter({ visible: true }).click();
	await page.getByRole('button', { name: 'Dark', exact: true }).filter({ visible: true }).click();
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.emulateMedia({ colorScheme: 'light' });
	await page.reload();
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'fallback');
	await expect(shell).toHaveAttribute('data-color-scheme', 'dark');
	const fresh = await context.newPage();
	await fresh.emulateMedia({ colorScheme: 'light' });
	await fresh.goto('/about/');
	await expect(fresh.locator('.brand-stage-shell')).toHaveAttribute('data-color-scheme', 'light');
	await fresh.close();
});
