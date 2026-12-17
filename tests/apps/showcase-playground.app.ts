import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import models from '../../apps/website/src/lib/showcase/brick-assets.json' with { type: 'json' };

test('Brick studio and transmission survive media selection, mobile layout and collection navigation', async ({
	page
}, info) => {
	// Three cold detail pipelines, return captures and one mobile resize in one flow.
	test.setTimeout(180_000);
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
		await page.getByRole('link', { name: 'View Assembly Instructions', exact: true }).click();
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
		await expect(page.locator('#brick-builds [data-catalog-card]')).toHaveCount(3);
		await expect(page.locator('[data-catalog-transition]')).toHaveCount(0);
	}
	await page.screenshot({ path: info.outputPath('studio-collection.png') });
	await page.setViewportSize({ width: 390, height: 844 });
	// The native link belongs to a projected card. Scroll the document as a
	// visitor would; DOM scrollIntoView cannot position that projection for us.
	const maxi = page.locator('[data-catalog-card][data-spatial-element-id="brick-police-maxi"]');
	await maxi.evaluate((node) => scrollBy(0, node.getBoundingClientRect().top - 120));
	await expect(maxi).toHaveAttribute('data-catalog-model-ready', '');
	await expect(page.getByRole('link', { name: 'Police Car Maxi', exact: true })).toBeInViewport();
	await page.getByRole('link', { name: 'Police Car Maxi', exact: true }).click();
	await expect(page).toHaveURL(/brick-police-maxi/);
	await openAssembly();
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	await page.screenshot({ path: info.outputPath('studio-mobile.png') });
	expect(errors).toEqual([]);
	expect(external).toEqual([]);
});

test('Brick Playground has three local models, detail metadata and an accessible poster fallback', async ({
	page
}) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.goto('/showcase/playground/');
	await expect(page.locator('#brick-builds [data-catalog-card]')).toHaveCount(3);
	await expect(page.getByRole('link', { name: 'Asset credits and licenses' })).toHaveAttribute(
		'href',
		'/assets/playground/credits.txt'
	);
	for (const model of models) {
		await page.getByRole('link', { name: model.title, exact: true }).click();
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(model.title);
		const slider = page.locator('#assembly-instructions-step');
		await expect(slider).toBeDisabled();
		await expect(slider).toHaveValue(String(model.steps + 1));
		await expect(slider).toHaveAttribute('aria-valuetext', 'Assembly overview');
		const guide = page.locator('#assembly-instructions');
		await expect(guide).toContainText(`Build the car in ${model.steps} steps`);
		await expect(guide.getByRole('button', { name: 'Start interactive build' })).toBeDisabled();
		const download = guide.getByRole('link', { name: 'Download PDF' });
		await expect(download).toBeVisible();
		await expect(download).toHaveAttribute(
			'href',
			`/assets/assembly/${model.id.replace('brick-police-', 'police-car-')}.pdf`
		);
		await expect(page.locator('.feature-list')).toContainText(`${model.bricks} bricks`);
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
		const slider = page.getByRole('slider', { name: 'Building steps' });
		await expect(slider).toBeEnabled({ timeout: 60_000 });
		await slider.focus();
		await slider.press('Home');
		await expect(slider).toHaveValue('1');
		await slider.press('ArrowRight');
		await expect(slider).toHaveValue('2');
		await page.getByRole('button', { name: 'Show complete model' }).click();
		await expect(slider).toHaveValue('44');
		await expect(page.getByRole('button', { name: 'Next building step' })).toBeDisabled();
		await page.getByRole('button', { name: 'Previous building step' }).click();
		await expect(slider).toHaveValue('43');
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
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
	const slider = page.getByRole('slider', { name: 'Building steps' });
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
	await expect(page.locator('#brick-builds [data-catalog-card]')).toHaveCount(3);
	await page.getByRole('link', { name: 'Police Car Medi', exact: true }).click();
	await expect(slider).toBeEnabled({ timeout: 60_000 });
	await expect(slider).toHaveValue('37');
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
		const slider = page.getByRole('slider', { name: 'Building steps' });
		await expect(slider).toBeEnabled({ timeout: 60_000 });
		await slider.fill('3');
		const loaded = page.waitForResponse('**/brick-police-micro-high.glb');
		release();
		await loaded;
		await page.waitForTimeout(1500);
		await expect(slider).toHaveValue('3');
		await expect(page.locator('[data-building-controls] output')).toHaveText('3 / 20');
		await page.getByRole('button', { name: 'Show complete model' }).click();
		await expect(slider).toHaveValue('20');
	} finally {
		release();
	}
});
