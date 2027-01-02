import { documents } from '../../apps/website/src/lib/catalog';
import { expect, test, type Locator, type Page } from '@playwright/test';

// Exercise the stage's visual scrolling through the same wheel input a reader uses.
// CDP's implicit scrollIntoView does not follow the enhanced document's visual offset.
async function reveal(page: Page, locator: Locator) {
	const viewport = page.viewportSize()!;
	await page.mouse.move(viewport.width / 2, viewport.height / 2);
	await expect.poll(async () => {
		const box = await locator.boundingBox();
		if (!box) return false;
		if (box.y >= 60 && box.y + box.height <= viewport.height - 40) return true;
		await page.mouse.wheel(0, Math.max(-650, Math.min(650, box.y + box.height / 2 - viewport.height / 2)));
		return false;
	}, { timeout: 20000, intervals: [200, 400, 500] }).toBe(true);
}

test('home trailer plays without WebGPU and respects motion preferences', async ({ page }) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/');
	const video = page.locator('#welcome video');
	await expect(page.getByRole('button', { name: 'Play trailer' })).toBeVisible();
	await expect(video).toHaveJSProperty('paused', true);
	await expect(video).toHaveJSProperty('muted', true);
	await expect(video).toHaveJSProperty('loop', true);
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0);
	await page.getByRole('button', { name: 'Pause trailer' }).click();
	await expect(video).toHaveJSProperty('paused', true);
	await page.getByRole('button', { name: 'Play trailer' }).click();
	await expect(video).toHaveJSProperty('paused', false);
});

test('static mobile home keeps trailer controls and scene links', async ({ browser, baseURL }) => {
	const page = await browser.newPage({ baseURL, javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
	try {
		await page.goto('/');
		await expect(page.locator('#welcome video[controls][poster]')).toBeVisible();
		const links = page.locator('#try-it-yourself').getByRole('link');
		await expect(links).toHaveCount(3);
		for (const [index, scene] of ['industrial', 'workbench', 'playground'].entries()) {
			const link = links.nth(index);
			await expect(link).toBeVisible();
			await expect(link).toHaveJSProperty('pathname', '/showcase/' + scene + '/');
		}
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
	} finally {
		await page.close();
	}
});

test('learning path introduces the foundation before page and element data', async ({ page }, info) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	const paths = ['/docs/', '/docs/getting-started/', '/docs/getting-started/diy/', '/docs/getting-started/agents/', '/docs/foundations/', '/docs/foundations/page-sections/', '/docs/foundations/first-experience/', '/docs/foundations/page-shell/', '/docs/foundations/assets/', '/docs/foundations/layout/', '/docs/sections/', '/docs/sections/hero/', '/docs/sections/composition/', '/docs/sections/card-grid/', '/docs/sections/carousel/'];
	await page.goto(paths[0]);
	for (const path of paths.slice(1)) {
		const next = page.getByRole('navigation', { name: 'Reading order' }).locator('[rel=next]');
		await expect(next).toHaveAttribute('href', path);
		await next.click();
		await expect(page).toHaveURL(new RegExp(path + '$'));
		await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
	}
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/docs/foundations/page-shell/');
	await expect(page.locator('figure img')).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	await page.screenshot({ path: info.outputPath('learning-path-mobile.png'), fullPage: true });
});

test('documentation headings match navigation and every page-menu link has a unique target', async ({ page }) => {
	test.setTimeout(150000);
	await page.setViewportSize({ width: 1920, height: 900 });
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	const standalone = new Set(['/docs/examples/media/', '/docs/examples/pane/', '/docs/examples/docking/']);
	for (const { href, title } of documents) {
		await test.step(href, async () => {
			await page.goto(href);
			await expect(page.locator('h1').first()).toHaveText(title);
			if (standalone.has(href)) return; // These examples open the actual detail viewer.
			await expect(page.locator('.ps-left-sidebar a[aria-current="page"]')).toHaveText(title);
			const menu = page.locator('.ps-content-menu-slot .desktop nav a');
			const hasTopics = href.split('/').filter(Boolean).length > 2 && !href.startsWith('/docs/examples/');
			if (hasTopics || await page.locator('.ps-content-menu-slot').count()) {
				await expect(menu.first()).toBeAttached();
				const headings = page.locator('.ps-page-content section[aria-labelledby] > .ps-section-content > .section-heading :is(h2,h3)');
				await expect(menu).toHaveCount(await headings.count());
				const mismatches = await menu.evaluateAll(links => links.flatMap(link => {
					const id = decodeURIComponent((link as HTMLAnchorElement).hash.slice(1));
					const sections = document.querySelectorAll('#' + CSS.escape(id));
					const heading = sections[0]?.querySelector('h2,h3')?.textContent?.trim();
					return sections.length === 1 && heading === link.textContent?.trim()
						? [] : [{ id, count: sections.length, heading, label: link.textContent }];
				}));
				expect(mismatches).toEqual([]);
			}
		});
	}
});

test('agent brief reflects the current project and selected task', async ({ page }) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.goto('/docs/getting-started/agents/');
	await page.getByLabel('What are you building?').selectOption('inspection');
	await page.getByLabel('Page URL').fill('/studio/bench/');
	await page.getByLabel('Files and data').fill('static/bench.glb');
	await page.getByLabel('What should a visitor be able to do?').fill('Find the side panel.');
	const brief = page.locator('#prompt pre');
	for (const text of ['SpatialInspectionSection', '/studio/bench/', 'static/bench.glb', 'Find the side panel.']) {
		await expect(brief).toContainText(text);
	}
	await expect(brief).not.toContainText('lamp');
	await expect(brief).not.toContainText('\\n');
});

test('the mobile starter is readable without scripts', async ({ browser }) => {
	const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 375, height: 812 } });
	try {
		await page.goto('/docs/getting-started/diy/');
		await expect(page.locator('#layout pre')).toContainText('BrandStageShell');
		expect(await page.locator('main pre').evaluateAll(blocks =>
			blocks.every(block => block.scrollWidth <= block.clientWidth + 1)
		)).toBe(true);
		await expect(page.locator('#troubleshooting details')).toHaveCount(3);
		await page.goto('/docs/getting-started/agents/');
		await expect(page.locator('#prompt pre')).toContainText('SpatialElementPage');
		await page.goto('/docs/foundations/layout/');
		const table = page.locator('.table-scroll[aria-label="Four container grids"]');
		await table.focus();
		await page.keyboard.press('ArrowRight');
		await expect.poll(() => table.evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
	} finally {
		await page.close();
	}
});

test('tutorial downloads, linked examples and searchable props work together', async ({ page }) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.goto('/docs/');
	await expect(page.locator('main a[download]')).toHaveCount(0);
	await page.getByRole('link', { name: 'Start the tutorial' }).click();
	await expect(page).toHaveURL(/\/docs\/getting-started\/diy\/$/);
	const assets = await page.locator('main a[download]').evaluateAll(nodes => nodes.map(el => (el as HTMLAnchorElement).href));
	expect(assets).toHaveLength(5);
	for (const file of assets) {
		const response = await page.request.get(file);
		expect(response.ok()).toBe(true);
		expect((await response.body()).length).toBeGreaterThan(1000);
	}
	await page.goto('/docs/sections/hero/');
	await expect(page.locator('main .ps-code-block')).toHaveCount(23);
	await expect(page.locator('#composition .ps-code-block').filter({ hasText: 'SpatialCompositionHero' })).toHaveCount(1);
	await expect(page.locator('main .ps-code-block').filter({ hasText: 'stackPortrait' })).toHaveCount(1);
	const surfaces = page.locator('#spatial-surfaces .ps-code-block');
	await expect(surfaces).toHaveCount(8);
	await expect(surfaces.filter({ hasText: 'use:htmlTransition' })).toHaveCount(2);
	for (const marker of ['data-portal-trigger', 'data-spatial-transition-key', 'returnToSpatial(', 'shared-image', 'data-spatial-media-id']) {
		await expect(surfaces.filter({ hasText: marker })).toHaveCount(1);
	}
	await expect(page.locator('main .ps-code-block').filter({ hasText: 'resolveHero' })).toHaveCount(2);
	await expect(page.locator('#reusable-scenes .ps-code-block').filter({ hasText: 'createHeroResolver' })).toHaveCount(1);
	await expect(page.locator('main .ps-code-block').filter({ hasText: 'preloadScenes' })).toHaveCount(1);
	await page.goto('/docs/reference/components/');
	const index = page.locator('#index');
	await index.getByRole('searchbox').fill('initialItemKey');
	await expect(index.getByRole('link', { name: 'SpatialCarouselSection' })).toBeVisible();
	await expect(index.getByRole('link', { name: 'BrandStageShell' })).toHaveCount(0);
	await index.getByRole('searchbox').clear();
	await expect(index.getByRole('link', { name: 'BrandStageShell' })).toBeVisible();
});

test('property links lead to nested fields and types are searchable', async ({ page }, info) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.goto('/docs/foundations/assets/');
	await page.locator('#required-fields').getByRole('link', { name: 'geometry', exact: true }).click();
	await expect(page).toHaveURL(/types\/#spatial-element-data-geometry$/);
	const field = page.locator('#spatial-element-data-geometry');
	await expect(field).toContainText('Required');
	await field.getByRole('link', { name: 'SpatialElementGeometry', exact: true }).click();
	await expect(page).toHaveURL(/types\/#spatial-element-geometry$/);
	await expect(page.locator('#spatial-element-geometry')).toHaveCount(1);
	await expect(page.locator('#spatial-element-geometry h2')).toHaveText('SpatialElementGeometry');
	await expect(page.locator('#spatial-element-geometry-low')).toContainText('Lightweight GLB');
	await page.locator('#spatial-element-geometry-low').scrollIntoViewIfNeeded();
	await page.screenshot({ path: info.outputPath('nested-type-reference.png') });
	await page.keyboard.press('Control+k');
	const search = page.getByRole('combobox', { name: 'Search documentation' });
	await search.fill('SpatialElementMediaItem');
	await page.getByRole('option').first().click();
	await expect(page).toHaveURL(/types\/#spatial-element-media-item$/);
	await expect(page.locator('#spatial-element-media-item-captions-src')).toContainText('string');
});

for (const enhanced of process.env.SPATIAL_GPU ? [false, true] : [false]) {
	test(`CardGrid documentation changes real cards and matching source (enhanced: ${enhanced})`, async ({ page }, info) => {
		const errors: string[] = [];
		page.on('pageerror', error => errors.push(error.message));
		if (!enhanced) await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
		await page.goto('/docs/sections/card-grid/');
		await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', enhanced ? 'enhanced' : 'fallback', { timeout: 60000 });
		await page.locator('.ps-content-menu-slot').getByRole('link', { name: 'Try it yourself', exact: true }).filter({ visible: true }).click();
		await expect(page.getByRole('combobox', { name: 'Card size', exact: true })).toBeInViewport();
		await page.getByRole('combobox', { name: 'Card size', exact: true }).selectOption('l');
		await reveal(page, page.getByLabel('Resting shadow'));
		await page.getByLabel('Resting shadow').check();
		await page.getByRole('combobox', { name: 'Media aspect', exact: true }).selectOption('3/2');
		await expect(page.locator('#live-grid [data-catalog-card]')).toHaveCount(4);
		await expect(page.locator('#live-grid [data-card-size]').first()).toHaveAttribute('data-card-size', 'l');
		await expect(page.locator('#example-code pre')).toContainText('cardSize="l"');
		await expect(page.locator('#example-code pre')).toContainText('cardShadow={true}');
		await expect(page.locator('#live-grid')).toContainText('A slender form');
		await page.getByLabel('Descriptions', { exact: true }).uncheck();
		await expect(page.locator('#live-grid')).not.toContainText('A slender form');
		const detailLink = page.locator('#live-grid').getByRole('link', { name: 'Column', exact: true });
		await reveal(page, detailLink);
		await page.screenshot({ path: info.outputPath('card-grid-live.png') });
		await detailLink.click();
		await expect(page).toHaveURL(/\/docs\/examples\/elements\/column\/$/);
		await expect(page.getByRole('heading', { name: 'Column', exact: true }).filter({ visible: true })).toBeVisible();
		expect(errors).toEqual([]);
	});
	test(`Carousel documentation supports initial selection and real interaction (enhanced: ${enhanced})`, async ({ page }, info) => {
		if (!enhanced) await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
		await page.goto('/docs/sections/carousel/');
		await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', enhanced ? 'enhanced' : 'fallback', { timeout: 60000 });
		await page.locator('.ps-content-menu-slot').getByRole('link', { name: 'Try it yourself', exact: true }).filter({ visible: true }).click();
		await expect(page.getByRole('combobox', { name: 'Start with', exact: true })).toBeInViewport();
		await page.getByRole('combobox', { name: 'Start with', exact: true }).selectOption('ring');
		await expect(page.locator('#example-code pre')).toContainText('initialItemKey="ring"');
		const controls = page.getByRole('group', { name: 'Live carousel: element selection', exact: true });
		const option = enhanced ? controls.getByRole('button').nth(1) : controls.getByRole('link').nth(1);
		await reveal(page, option);
		await option.click();
		await expect(page.locator('#try-it-yourself [aria-live]')).toContainText('Selected: orb');
		await expect(option).toHaveAttribute(enhanced ? 'aria-pressed' : 'aria-current', 'true');
		await page.screenshot({ path: info.outputPath('carousel-live.png') });
	});
}

test('old chapter bookmarks redirect to the reorganized detail guides', async ({ page }) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	for (const [before, after] of [['sections/detail-page', 'detail-pages'], ['sections/summaries', 'detail-pages/summaries'], ['interaction/media', 'detail-pages/media']]) {
		await page.goto('/docs/' + before + '/');
		await expect(page).toHaveURL(new RegExp('/docs/' + after + '/$'));
		await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
	}
});
