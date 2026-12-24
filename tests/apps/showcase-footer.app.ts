import { expect, test } from '@playwright/test';

for (const enhanced of process.env.SPATIAL_GPU ? [false, true] : [false]) {
	test(`3XL pane moves with the footer while the model remains fixed (enhanced: ${enhanced})`, async ({ page }, info) => {
		if (!enhanced) await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
		await page.setViewportSize({ width: 2456, height: 1000 });
		await page.goto('/showcase/consumer/logitech-z407/');
		await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', enhanced ? 'enhanced' : 'fallback', { timeout: 60000 });
		const fixed = page.locator('.ps-navigation .header, .spatial-element-hero');
		const submenu = page.locator('[data-spatial-detail-pane-submenu-shell]');
		const submenuTop = (await submenu.boundingBox())!.y;
		const expectSubmenuAtContentEnd = async () => {
			await expect.poll(() => page.evaluate(() => {
				const menu = document.querySelector('[data-spatial-detail-pane-submenu-shell]')!.getBoundingClientRect();
				const content = document.querySelector('.spatial-element-section-list')!.getBoundingClientRect();
				const surface = document.querySelector('[data-spatial-detail-pane-surface]')!.getBoundingClientRect();
				const header = document.querySelector('[data-spatial-detail-pane-header]')!.getBoundingClientRect();
				return Math.max(Math.abs(menu.top + menu.height / 2 - content.bottom),
					Math.abs(surface.bottom - content.bottom), Math.abs(surface.top - header.top));
			})).toBeLessThan(1);
		};
		const initial = await fixed.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().top));
		const paneTop = (await page.locator('[data-spatial-detail-pane-header]').boundingBox())!.y;
		const end = await page.locator('.stage').evaluate(node => node.getBoundingClientRect().bottom + scrollY - innerHeight);
		const scroll = async (y: number) => {
			await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), y);
			await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(y, 0);
		};
		await scroll(Math.min(500, end));
		await expect.poll(async () => fixed.evaluateAll(nodes => nodes.map(node => Math.round(node.getBoundingClientRect().top)))).toEqual(initial.map(Math.round));
		await expect.poll(async () => (await submenu.boundingBox())!.y).toBeCloseTo(submenuTop, 0);
		await scroll(end + 160);
		await expect.poll(async () => fixed.evaluateAll(nodes => nodes.map(node => Math.round(node.getBoundingClientRect().top)))).toEqual(initial.map(Math.round));
		await expectSubmenuAtContentEnd();
		expect((await submenu.boundingBox())!.y).toBeLessThan(submenuTop - 150);
		// Wheel smoothing must keep the submenu with the content, too.
		const contentBox = (await page.locator('.spatial-element-section-list').boundingBox())!;
		await page.mouse.move(contentBox.x + 100, 400);
		await page.mouse.wheel(0, 80);
		await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(end + 180);
		await expectSubmenuAtContentEnd();
		const footer = page.locator('.ps-footer-main');
		await expect(footer).toBeInViewport();
		const box = (await footer.boundingBox())!;
		expect(Math.abs(box.x + box.width / 2 - 2456 / 2)).toBeLessThan(1);
		if (enhanced) await expect(page.locator('.stage-webgpu-foreground')).toHaveCSS('translate', 'none');
		await expect(page.locator('.spatial-footer')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
		await expect(page.locator('.stage')).toHaveCSS('--stage-exit-y', '');
		// The footer owns its hit area even above the fixed native/GPU pane.
		expect(await footer.evaluate(node => {
			const r = node.getBoundingClientRect();
			return node.contains(document.elementFromPoint(r.x + r.width / 2, r.y + 20));
		})).toBe(true);
		await page.screenshot({ path: info.outputPath('detail-footer.png') });
		await scroll(0);
		await expect.poll(async () => fixed.evaluateAll(nodes => nodes.map(node => Math.round(node.getBoundingClientRect().top)))).toEqual(initial.map(Math.round));
		await expect.poll(async () => (await submenu.boundingBox())!.y).toBeCloseTo(submenuTop, 0);
		// The pane still follows the footer after a theme change and a resize.
		await page.getByRole('button', { name: 'Dark', exact: true }).filter({ visible: true }).click();
		await scroll(end + 160);
		await page.setViewportSize({ width: 2600, height: 1000 });
		await expect.poll(async () => page.locator('[data-spatial-detail-pane-header]').evaluate(node => {
			return Math.round(node.getBoundingClientRect().top);
		})).toBeLessThan(Math.round(paneTop));
		await expectSubmenuAtContentEnd();
		await page.setViewportSize({ width: 1440, height: 900 });
		await expect(page.locator('.stage')).toHaveCSS('--stage-exit-y', '');
		await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
		await page.getByRole('navigation', { name: 'Important links' }).getByRole('link', { name: 'Imprint' }).click();
		await expect(page).toHaveURL(/\/about\/#impressum$/);
		await expect(page.locator('#impressum')).toBeInViewport();
		await expect(page.locator('.stage')).toHaveCSS('--stage-exit-y', '');
	});
}

for (const width of [390, 1440, 2456]) {
	test(`shared footer and navigation icons at ${width}px`, async ({ page }) => {
		await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
		await page.setViewportSize({ width, height: 900 });
		for (const route of ['/', '/showcase/', '/features/', '/docs/', '/about/']) {
			await page.goto(route);
			await expect(page.locator('footer.ps-footer')).toHaveCount(1);
			await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
			await expect(page.getByRole('navigation', { name: 'Important links' })).toBeInViewport();
			await expect(page.locator('.ps-footer-social a[target="_blank"]')).toHaveCount(6);
			for (const [label, href] of [
				['GitHub', 'https://github.com/LauridBergjohann/spatial-elements'],
				['NPM', 'https://www.npmjs.com/package/@spatial-elements/sveltekit'],
				['Vercel', 'https://vercel.com/'], ['Bergjohann', 'https://bergjohann.com/'],
				['LinkedIn', 'https://www.linkedin.com/in/laurid-bergjohann'], ['Svelte', 'https://svelte.dev/']
			]) {
				const social = page.locator('.ps-footer-social').getByRole('link', { name: label, exact: true });
				await expect(social).toHaveAttribute('href', href);
				await expect(social.locator('svg')).toHaveCount(1);
			}
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
		}
		await page.evaluate(() => scrollTo(0, 0));
		const menu = page.locator('.ps-navigation').first();
		await expect(menu.locator('a[href="/getting-started/"]')).toHaveCount(0);
		await expect(menu.locator('a[href="/features/"] svg.lucide-party-popper').first()).toBeAttached();
		await expect(menu.locator('a[href="/docs/"] svg.lucide-book-text').first()).toBeAttached();
		const links = await menu.locator('a').evaluateAll(nodes => nodes.map(a => a.getAttribute('href')).filter(href => href && /^\/(showcase|features|docs|about)\/$/.test(href)));
		expect([...new Set(links)]).toEqual(['/showcase/', '/features/', '/docs/', '/about/']);
		for (const href of ['/showcase/', '/showcase/consumer/', '/showcase/workbench/', '/showcase/industrial/', '/showcase/exclusive/', '/features/', '/docs/', '/about/']) {
			const links = page.locator(`.ps-navigation a[href="${href}"]`);
			expect(await links.count()).toBeGreaterThan(0);
			for (const link of await links.all()) await expect(link.locator('svg')).toHaveCount(1);
		}
	});
}

if (process.env.SPATIAL_GPU) {
	test('full detail background stays joined to the footer between native and virtual scroll frames', async ({ page }) => {
		await page.setViewportSize({ width: 1914, height: 906 });
		await page.emulateMedia({ colorScheme: 'dark' });
		await page.goto('/showcase/playground/brick-volcano-atv/');
		await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
		const footer = page.locator('.spatial-footer');
		const bottom = () => page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
		for (const width of [1914, 390]) {
			await page.setViewportSize({ width, height: 906 });
			await bottom();
			await expect(footer).toBeInViewport();
			await expect.poll(() => footer.evaluate(node => Math.abs(node.getBoundingClientRect().bottom - innerHeight))).toBeLessThan(2);
			// A browser can move the native scroll layer before delivering the next
			// scroll event. Sample that interval as well as both sides of each paint.
			const result = await page.evaluate(async () => {
				const end = document.querySelector('#credits > .ps-section-surface')!;
				const bar = document.querySelector('.ps-footer')!;
				const overlap = parseFloat(getComputedStyle(end, '::after').height);
				const maxY = document.documentElement.scrollHeight - innerHeight;
				const gaps: number[] = [];
				const sample = () => gaps.push(bar.getBoundingClientRect().top + 40 - end.getBoundingClientRect().bottom - overlap);
				for (const retreat of [0, 130, 270, 80, 205, 0]) {
					window.scrollTo({ top: maxY - retreat, behavior: 'instant' });
					sample();
					await new Promise(requestAnimationFrame);
					sample();
					await new Promise(requestAnimationFrame);
					sample();
				}
				return { max: Math.max(...gaps), min: Math.min(...gaps) };
			});
			expect(result.max).toBeLessThan(1);
			expect(result.min).toBeGreaterThan(-2);
		}
		await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
		await expect(footer).not.toBeInViewport();
		const imprint = footer.getByRole('link', { name: 'Imprint' });
		await imprint.focus();
		await expect(imprint).toBeInViewport();
	});
}
