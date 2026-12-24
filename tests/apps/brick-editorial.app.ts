import { expect, test } from '@playwright/test';

const models = [
	['police-micro', 'Louis', 114, 22, 4, 2, [1, 1, 1, 1, 1]],
	['police-medi', 'Louis', 164, 38, 5, 2, [1, 1, 1, 1, 1, 2, 1]],
	['police-maxi', 'Laurid', 254, 45, 6, 2, [1, 2, 1, 1, 1, 2, 1]],
	['volcano-atv', 'Laurid', 74, 16, 4, 0, [1, 1, 1]],
	['volcano-truck', 'Laurid', 1493, 244, 8, 6, [1, 1, 1, 1, 3, 3, null]],
	['firestation', 'Laurid', 1087, 117, 6, 4, [1]]
] as const;

test.beforeEach(async ({ page }) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
});

for (const [model, author, bricks, steps, age, features, amounts] of models) {
	test('brick story, navigation and inventory for ' + model, async ({ page }) => {
		const id = 'brick-' + model;
		const data = await (await page.request.get('/api/bricks/' + id + '.json')).json();
		expect(data).toMatchObject({ designer: author + ' Bergjohann', bricks, steps, age });
		await page.goto('/showcase/playground/' + id + '/#description');
		await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'fallback');
		await expect(page.locator('h1')).toHaveCount(1);
		const tabs = page.locator('[data-spatial-element-tab-list]');
		await expect(tabs.locator('a')).toHaveCount(6);
		for (const section of [
			'description',
			'included',
			'assembly-instructions',
			'parts-list',
			'related'
		]) {
			await expect(tabs.locator('a[href="#' + section + '"]')).toHaveCount(1);
			await expect(page.locator('#' + section)).toHaveCount(1);
		}
		await expect(page.locator('#description h2')).toHaveText(data.editorial.headline);
		await expect(page.locator('#description h3')).toHaveCount(features);
		await expect(page.locator('#included h2')).toHaveText('What’s included');
		const images = page.locator('.brick-editorial img');
		await expect
			.poll(() =>
				images.evaluateAll((nodes) =>
					nodes.every((node) => {
						const image = node as HTMLImageElement;
						const frame = image.getBoundingClientRect();
						const ratio =
							Number(image.getAttribute('height')) / Number(image.getAttribute('width'));
						return frame.width > 0 && Math.abs(frame.height - frame.width * ratio) < 1;
					})
				)
			)
			.toBe(true);
		const rows = page.locator('#included .ps-item-list li');
		await expect(rows).toHaveCount(amounts.length);
		expect(
			await rows.evaluateAll((items) =>
				items.map((item) =>
					Array.from(item.querySelectorAll('.quantity'), (span) => span.textContent)
				)
			)
		).toEqual(amounts.map((number) => (number === null ? [] : [number + '×'])));
		const list = page.locator('#included');
		if (model === 'police-micro') await expect(list).not.toContainText(/spare wheel|key/i);
		if (model === 'police-medi') await expect(list).toContainText('silver key');
		if (model === 'police-maxi') await expect(list).toContainText('golden key');
		if (model === 'volcano-truck') await expect(rows.last()).toContainText('hand tools');
		if (model === 'firestation') {
			await expect(rows.first()).toContainText('Fire station with rooftop landing pad');
			await expect(list).toContainText(
				'Vehicles, helicopter and figures are separate builds or accessories.'
			);
		}
		await expect(page.locator('#credits summary')).toContainText('LDraw.org Parts Library');
		await expect(page.locator('#credits a, a[href="#credits"]')).toHaveCount(0);
		const link = tabs.locator('a[href="#included"]');
		await link.focus();
		await page.keyboard.press('Enter');
		await expect(link).toHaveAttribute('aria-current', 'location');
		await expect(list).toBeInViewport();
	});
}

test('the Related builds surface follows the nominal width across live resizes', async ({
	page
}) => {
	await page.goto('/showcase/playground/brick-volcano-atv/');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'fallback');
	for (const [width, height] of [
		[390, 844],
		[768, 980],
		[1440, 900],
		[1920, 1080],
		[2299, 1100],
		[2300, 1100],
		[2299, 1100],
		[2560, 1440],
		[2560, 360]
	]) {
		await page.setViewportSize({ width, height });
		const size = width < 2300 ? 'full' : 'standard';
		const related = page.locator('#related');
		await expect(related).toHaveAttribute('data-section-background-size', size);
		await expect(related).toHaveAttribute('data-background-size', size);
		await expect
			.poll(() =>
				related.evaluate((node, full) => {
					const root = document.documentElement;
					const band = node.querySelector(':scope > .ps-section-surface')!.getBoundingClientRect();
					const panel = node.getBoundingClientRect();
					return Math.max(
						root.scrollWidth - root.clientWidth,
						Math.abs(band.left - (full ? 0 : panel.left)),
						Math.abs(band.right - (full ? root.clientWidth : panel.right))
					);
				}, size === 'full')
			)
			.toBeLessThan(1.1);
		const story = await page.locator('#description > .ps-section-surface').boundingBox();
		expect(story!.width).toBeLessThanOrEqual(1536);
		if (width === 1920) expect(story!.width).toBeCloseTo(1536, 0);
	}
});

test('Back from a brick card restores the Playground without reading the outgoing gallery', async ({ page }) => {
	await page.goto('/showcase/playground/');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'fallback');
	const link = page.locator('#brick-builds a[href$="/brick-police-micro/"]').first();
	await link.focus();
	await page.keyboard.press('Enter');
	await expect(page.locator('#description h2')).toHaveText('A narrow trail to follow');
	await page.goBack();
	await expect(link).toBeVisible();
	await expect(page.locator('#description')).toHaveCount(0);
});

test.describe('static brick pages', () => {
	test.use({ javaScriptEnabled: false });
	test('full surfaces meet the footer, and 3XL uses one continuous pane', async ({ page }) => {
		await page.goto('/showcase/playground/brick-volcano-atv/');
		for (const width of [390, 1920, 2456]) {
			await page.setViewportSize({ width, height: 1000 });
			const band = await page.locator('#related > .ps-section-surface').boundingBox();
			const viewport = await page.evaluate(() => document.documentElement.clientWidth);
			expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport);
			if (width < 2300) {
				expect(band!.x).toBeCloseTo(0, 0);
				expect(band!.width).toBeCloseTo(viewport, 0);
				const end = await page.locator('#credits > .ps-section-surface').boundingBox();
				const footer = await page.locator('.ps-footer-main').boundingBox();
				const fill = await page.locator('#credits > .ps-section-surface').evaluate(node => {
					const css = getComputedStyle(node, '::after');
					return { height: parseFloat(css.height), matches: css.boxShadow.includes(getComputedStyle(node).backgroundColor) };
				});
				expect(fill.matches).toBe(true);
				expect(end!.y + end!.height + fill.height).toBeGreaterThanOrEqual(footer!.y);
			} else {
				const pane = await page.locator('[data-spatial-detail-pane-body]').boundingBox();
				expect(band!.width).toBeCloseTo(pane!.width, 0);
				await expect(page.locator('#assembly-instructions .spatial-split-model')).toBeHidden();
				const included = await page.locator('#included').boundingBox();
				const assembly = await page.locator('#assembly-instructions').boundingBox();
				expect(assembly!.y).toBeCloseTo(included!.y + included!.height, 0);
				expect(assembly!.width).toBeCloseTo(pane!.width, 0);
				const tab = await page.locator('[data-spatial-element-tab-id="related"]').boundingBox();
				const tabs = await page.locator('[data-spatial-element-tab-list]').boundingBox();
				expect(tab!.x + tab!.width).toBeLessThanOrEqual(tabs!.x + tabs!.width + 1);
				await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
				const credits = await page.locator('#credits summary').boundingBox();
				const menu = await page.locator('[data-spatial-element-tab-list]').boundingBox();
				expect(credits!.y + credits!.height).toBeLessThanOrEqual(menu!.y);
			}
		}
	});
});

test('description and included text receive the pointer and can be selected', async ({ page }) => {
	await page.goto('/showcase/playground/brick-volcano-atv/');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'fallback');
	for (const id of ['description', 'included']) {
		const heading = page.locator('#' + id + ' h2');
		await heading.scrollIntoViewIfNeeded();
		const box = (await heading.boundingBox())!;
		await page.mouse.dblclick(box.x + 14, box.y + box.height / 2);
		expect(await heading.evaluate(node => {
			const selection = getSelection();
			return !!selection?.toString().trim() && node.contains(selection.anchorNode);
		})).toBe(true);
	}
});
