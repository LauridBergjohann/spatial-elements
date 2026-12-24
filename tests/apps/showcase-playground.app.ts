import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import models from '../../apps/website/src/lib/showcase/brick-assets.json' with { type: 'json' };

test('Brick studio and transmission survive media selection, mobile layout and collection navigation', async ({
	page
}, info) => {
	// Six cold detail pipelines, return captures and one mobile resize in one flow.
	test.setTimeout(480_000);
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	const errors: string[] = [],
		external: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	page.on('request', (request) => {
		if (/^https?:/.test(request.url()) && new URL(request.url()).hostname !== '127.0.0.1')
			external.push(request.url());
	});
	await page.goto('/showcase/playground/');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60_000
	});
	const openAssembly = async () => {
		await expect(page.locator('[data-catalog-transition]')).toHaveCount(0);
		await page.getByRole('button', { name: 'Build now', exact: true }).click();
		await page.getByRole('button', { name: 'Go to building instructions' }).click();
		const slider = page.getByRole('slider', { name: 'Building step', exact: true });
		await expect(slider).toBeEnabled({ timeout: 60_000 });
		await expect(page.locator('[data-spatial-assembly-controls]')).toHaveAttribute(
			'data-presentation-opacity',
			/^1(\.0+)?$/
		);
		return slider;
	};
	const overview = async () => {
		await page.locator('a[href="#overview"]:visible').first().click();
		await expect(page.getByRole('button', { name: 'Studio view', exact: true })).toBeVisible();
	};
	for (const model of models) {
		const card = page.locator('[data-catalog-card][data-spatial-element-id="' + model.id + '"]');
		await card.evaluate((node) => scrollBy(0, node.getBoundingClientRect().top - 120));
		await expect(card).toHaveAttribute('data-catalog-model-ready', '');
		await card.getByRole('link', { name: model.title, exact: true }).click();
		await expect(page).toHaveURL(new RegExp('/' + model.id + '/'));
		const slider = await openAssembly();
		await slider.fill('5');
		await expect(slider).toHaveValue('5');
		await overview();
		await page.getByRole('button', { name: 'Studio view', exact: true }).click();
		await expect(page.locator('[data-spatial-native-media="image"] img')).toBeVisible();
		await page.getByRole('button', { name: 'Interactive 3D view', exact: true }).click();
		await expect(page.locator('[data-spatial-native-media="image"]')).toHaveCount(0);
		await openAssembly();
		await expect(slider).toHaveValue('5');
		await slider.press('End');
		await expect(slider).toHaveValue(String(model.steps + 1));
		await overview();
		await page
			.getByRole('navigation', { name: 'Breadcrumb', exact: true })
			.filter({ visible: true })
			.first()
			.getByRole('link', { name: 'Playground', exact: true })
			.click();
		await expect(page.locator('#brick-builds [data-catalog-card]')).toHaveCount(models.length);
		await expect(page.locator('[data-catalog-transition]')).toHaveCount(0);
	}
	await page.screenshot({ path: info.outputPath('studio-collection.png') });
	await page.setViewportSize({ width: 390, height: 844 });
	// The native link belongs to a projected card. Scroll the document as a
	// visitor would; DOM scrollIntoView cannot position that projection for us.
	const maxi = page.locator('[data-catalog-card][data-spatial-element-id="brick-police-maxi"]');
	await maxi.evaluate((node) => scrollBy(0, node.getBoundingClientRect().top - 120));
	await expect(maxi).toHaveAttribute('data-catalog-model-ready', '');
	await expect(
		maxi.getByRole('link', { name: 'Big Police Pickup Truck', exact: true })
	).toBeInViewport();
	await maxi.getByRole('link', { name: 'Big Police Pickup Truck', exact: true }).click();
	await expect(page).toHaveURL(/brick-police-maxi/);
	await openAssembly();
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	await page.screenshot({ path: info.outputPath('studio-mobile.png') });
	expect(errors).toEqual([]);
	expect(external).toEqual([]);
});

test('Brick Playground has six local models, detail metadata and an accessible poster fallback', async ({
	page
}) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.goto('/showcase/playground/');
	await expect(page.locator('#brick-builds [data-catalog-card]')).toHaveCount(6);
	await expect(page.getByRole('link', { name: 'Asset credits and licenses' })).toHaveAttribute(
		'href',
		'/assets/playground/credits.txt'
	);
	for (const model of models) {
		await page
			.locator('#brick-builds')
			.getByRole('link', { name: model.title, exact: true })
			.click();
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(model.title);
		const slider = page.locator('#assembly-instructions-step');
		await expect(slider).toBeDisabled();
		await expect(slider).toHaveValue(String(model.steps + 1));
		await expect(slider).toHaveAttribute('aria-valuetext', 'Assembly overview');
		const guide = page.locator('#assembly-instructions');
		await expect(guide).toContainText(`Build the model in ${model.steps} interactive steps`);
		await expect(guide.getByRole('button', { name: 'Start interactive build' })).toBeDisabled();
		const related = page.locator('#related');
		await expect(related.locator('#more-designs .catalog')).toHaveAttribute('data-card-size', 'm');
		const headings = related.locator('.ps-heading').filter({ has: page.locator('h3') });
		expect(await headings.count()).toBeGreaterThan(1);
		for (const heading of await headings.all()) {
			await expect(heading.locator('.introduction')).toHaveText(/\S/);
		}
		if (model.id.startsWith('brick-volcano-')) {
			await expect(related.locator('#collection-1')).toContainText('collect them. (available on bricklink.com)');
			await expect(related.locator('#collection-1 [data-ps-card-size="s"] .reference')).toHaveCount(6);
			await expect(related.locator('#collection-1 .reference').first()).toContainText('cty0693');
		}
		const download = guide.getByRole('link', { name: 'Download PDF' });
		await expect(download).toBeVisible();
		await expect(download).toHaveAttribute(
			'href',
			`/assets/assembly/${model.id.replace('brick-police-', 'police-car-')}.pdf`
		);
		await expect(page.locator('.feature-list')).toContainText(
			`${model.bricks.toLocaleString('en-US')} bricks`
		);
		const poster = page.locator('.stage-viewport-fallback-image');
		await expect(poster).toHaveAttribute('src', `/assets/playground/${model.id}-poster.webp`);
		await expect(poster).toBeVisible();
		await page
			.getByRole('navigation', { name: 'Breadcrumb', exact: true })
			.filter({ visible: true })
			.first()
			.getByRole('link', { name: 'Playground', exact: true })
			.click();
	}
	expect((await page.request.get('/showcase/playground/missing/')).status()).toBe(404);
});

for (const viewport of [
	{ width: 390, height: 844 },
	{ width: 1700, height: 950 }
]) {
	test(`Brick detail layout and keyboard controls at ${viewport.width}px`, async ({
		page
	}, info) => {
		test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
		await page.setViewportSize(viewport);
		await page.goto('/showcase/playground/brick-police-maxi/');
		await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
		await expect(page.getByRole('heading', { level: 1, name: 'Big Police Pickup Truck' })).toBeVisible();
		await page.getByRole('link', { name: /building steps$/ }).click();
		const slider = page.locator('#assembly-instructions-step');
		await expect(slider).toBeEnabled({ timeout: 60_000 });
		await expect(page.locator('[data-spatial-element-root]')).not.toHaveAttribute('data-spatial-element-tab-navigation-active', '');
		await expect(page.locator('#assembly-instructions')).toHaveAttribute('data-active', 'true');
		await slider.focus();
		await slider.press('Home');
		await expect(slider).toHaveValue('1');
		await slider.press('ArrowRight');
		await expect(slider).toHaveValue('2');
		await slider.press('End');
		await expect(slider).toHaveValue('46');
		await expect(page.getByRole('button', { name: 'Next building step' })).toBeDisabled();
		await page.getByRole('button', { name: 'Previous building step' }).click();
		await expect(slider).toHaveValue('45');
		await expect(page.getByRole('heading', { name: 'Step 45/45' })).toBeVisible();
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
			true
		);
		await page.screenshot({ path: info.outputPath('brick-controls.png') });
	});
}

test('building steps change the main view and minimap and reset on catalog navigation', async ({
	page
}, info) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	await page.setViewportSize({ width: 1700, height: 950 });
	const external: string[] = [],
		errors: string[] = [];
	page.on('request', (request) => {
		if (/^https?:/.test(request.url()) && new URL(request.url()).hostname !== '127.0.0.1')
			external.push(request.url());
	});
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/showcase/playground/brick-police-micro/?stage-test=1');
	await page.getByRole('link', { name: /building steps$/ }).click();
	const slider = page.locator('#assembly-instructions-step');
	await expect(slider).toBeEnabled({ timeout: 60_000 });
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest?.getMinimapRect()))
		.toBeTruthy();
	// Let native panel promotion and the initial LOD refinement finish using real frames.
	await page.waitForTimeout(1500);
	const minimap = await page.evaluate(() => window.__stageVisualTest!.getMinimapRect()!);
	const clips = [{ x: 300, y: 240, width: 850, height: 550 }, minimap];
	const before = await Promise.all(clips.map((clip) => page.screenshot({ clip })));
	await slider.fill('1');
	await expect(slider).toHaveValue('1');
	await page.waitForTimeout(500);
	for (const [index, clip] of clips.entries()) {
		const a = await sharp(before[index]).removeAlpha().raw().toBuffer();
		const b = await sharp(await page.screenshot({ clip }))
			.removeAlpha()
			.raw()
			.toBuffer();
		let changed = 0;
		for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 15) changed++;
		expect(
			changed / a.length,
			index === 0 ? 'main model pixels' : 'minimap pixels'
		).toBeGreaterThan(0.01);
	}
	await page.screenshot({ path: info.outputPath('first-step.png') });
	await page
		.getByRole('navigation', { name: 'Breadcrumb', exact: true })
		.filter({ visible: true })
		.first()
		.getByRole('link', { name: 'Playground', exact: true })
		.click();
	await expect(page.locator('#brick-builds [data-catalog-card]')).toHaveCount(models.length);
	await page
		.locator('#brick-builds')
		.getByRole('link', { name: 'Police Pickup Truck', exact: true })
		.click();
	await page.getByRole('link', { name: /building steps$/ }).click();
	await expect(slider).toBeEnabled({ timeout: 60_000 });
	await expect(slider).toHaveValue('39');
	expect(external).toEqual([]);
	expect(errors).toEqual([]);
});

test('a late detail LOD preserves the selected building step', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	let release!: () => void;
	const held = new Promise<void>((resolve) => {
		release = resolve;
	});
	await page.route('**/brick-police-micro-high.glb', async (route) => {
		await held;
		await route.continue();
	});
	try {
		await page.goto('/showcase/playground/brick-police-micro/');
		await page.getByRole('link', { name: /building steps$/ }).click();
		const slider = page.locator('#assembly-instructions-step');
		await expect(slider).toBeEnabled({ timeout: 60_000 });
		await slider.fill('3');
		const loaded = page.waitForResponse('**/brick-police-micro-high.glb');
		release();
		await loaded;
		await page.waitForTimeout(1500);
		await expect(slider).toHaveValue('3');
		await expect(slider).toHaveAttribute('aria-valuetext', 'Step 3 of 22');
		await slider.press('End');
		await expect(slider).toHaveValue('23');
	} finally {
		release();
	}
});

test('overview arrows follow the media rail and leave dialog controls alone', async ({ page }) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.goto('/showcase/playground/brick-police-maxi/');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'fallback');
	const active = page.locator('button.thumb[aria-pressed=true]');
	for (const [key, label] of [
		['ArrowRight', 'Studio view'],
		['ArrowDown', 'Front view'],
		['ArrowLeft', 'Studio view'],
		['ArrowUp', 'Interactive 3D view']
	]) {
		await page.keyboard.press(key);
		await expect(active).toHaveAccessibleName(label);
	}
	await active.focus();
	await page.keyboard.press('ArrowDown');
	await expect(active).toHaveAccessibleName('Studio view');
	await expect(active).toBeFocused();
	await page.getByRole('button', { name: 'Build now', exact: true }).click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.keyboard.press('ArrowRight');
	await expect(active).toHaveAttribute('aria-label', 'Studio view');
	await page.getByRole('button', { name: 'Go to parts list' }).click();
	await expect(page).toHaveURL(/#parts-list$/);
	const table = page.locator('#parts-list');
	await expect(table.getByRole('columnheader', { name: 'BrickLink' })).toBeVisible();
	await expect(table.locator('td.bricklink a').first()).toHaveAttribute('target', '_blank');
	await expect(table.locator('td.bricklink a').first()).toHaveAttribute(
		'href',
		/^https:\/\/www\.bricklink\.com\/v2\/catalog/
	);
	await page.setViewportSize({ width: 390, height: 844 });
	await expect(table.getByRole('columnheader', { name: 'BrickLink' })).toHaveCount(0);
	const [csv, xml] = await table
		.locator('a[download]')
		.evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().top));
	expect(csv).toBe(xml);
	await expect(page.locator('#related a.reference').first()).toHaveAttribute('target', '_blank');
});

test('a related 3D card animates into the detail and returns on Back', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	test.slow();
	await page.goto('/showcase/playground/brick-police-maxi/?stage-test=1');
	const stage = page.locator('.stage');
	await expect(stage).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	const card = page.locator(
		'#more-designs [data-catalog-card][data-spatial-element-id="brick-police-micro"]'
	);
	await card.evaluate((node) => scrollBy(0, node.getBoundingClientRect().top - 190));
	await expect(card).toHaveAttribute('data-catalog-model-ready', '', { timeout: 60000 });
	const motions = await page.evaluateHandle(() => {
		const seen: string[] = [];
		const stage = document.querySelector<HTMLElement>('.stage')!;
		new MutationObserver(() => {
			if (stage.dataset.catalogTransition === 'animating') seen.push(stage.dataset.catalogRecipe!);
		}).observe(stage, { attributes: true, attributeFilter: ['data-catalog-transition'] });
		return seen;
	});
	await card.getByRole('link', { name: 'Small Police Pickup Truck', exact: true }).click();
	await expect(page).toHaveURL(/brick-police-micro\/$/);
	await expect.poll(() => motions.jsonValue()).toContain('list-to-hero');
	await expect(stage).not.toHaveAttribute('data-catalog-transition', /.+/);
	await page.goBack();
	await expect(page).toHaveURL(/brick-police-maxi/);
	await expect.poll(() => motions.jsonValue()).toContain('hero-to-list');
	await expect(stage).not.toHaveAttribute('data-catalog-transition', /.+/);
	await expect(card).toBeInViewport();
	await page.goForward();
	await expect(page).toHaveURL(/brick-police-micro\/$/);
	await expect
		.poll(() => motions.jsonValue())
		.toEqual(['list-to-hero', 'hero-to-list', 'list-to-hero']);
});

test('related card meshes stay behind the docked detail header and tabs', async ({page}) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	test.slow();
	await page.setViewportSize({width: 1905, height: 940});
	await page.goto('/showcase/playground/brick-volcano-atv/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	const card = page.locator('#more-designs [data-catalog-card]').first();
	await card.evaluate(node => scrollBy(0, node.getBoundingClientRect().top + 8));
	await expect(card).toHaveAttribute('data-catalog-model-ready', '', {timeout: 60000});
	await page.evaluate(() => window.__stageVisualTest!.settle(45));
	const tabs = await page.locator('[data-spatial-element-sticky-tabs][data-active]').boundingBox();
	const box = (await card.boundingBox())!;
	const bottom = Math.floor(tabs!.y + tabs!.height);
	expect(box.y).toBeLessThan(10);
	// The docked minimap lives in this same canvas but outside the first card.
	const clip = {x:Math.ceil(box.x + 12),y:0,width:Math.floor(box.width - 24),height:bottom};
	const foreground = page.locator('canvas.stage-webgpu-foreground');
	const before = await page.screenshot({clip});
	await foreground.evaluate(node => node.style.visibility = 'hidden');
	const behind = await page.screenshot({clip});
	await foreground.evaluate(node => node.style.removeProperty('visibility'));
	expect(before.equals(behind)).toBe(true);
});
