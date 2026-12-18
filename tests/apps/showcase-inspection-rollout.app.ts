import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs/promises';
const cases = [
	['industrial', 'wurm-asv101'],
	['industrial', 'wurm-atv230'],
	['industrial', 'wurm-fkl003'],
	['industrial', 'wurm-fkp003'],
	['industrial', 'wurm-multigate3'],
	['playground', 'brick-police-micro'],
	['playground', 'brick-police-medi'],
	['playground', 'brick-police-maxi'],
	['workbench', 'kraftform-xxl'],
	['workbench', 'kraftform-kompakt'],
	['workbench', 'winkelschluessel'],
	['workbench', 'kraftform-kompakt-20'],
	['workbench', 'tool-check-plus']
];
const read = (page: Page) => page.evaluate(() => window.__stageVisualTest!.getInspection()!);

test('exact brick identities survive Low/High replacement and all occurrences highlight together', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU);
	test.slow();
	let release!: () => void;
	const gate = new Promise<void>((r) => (release = r));
	await page.route('**/brick-police-maxi-high.glb', async (route) => {
		await gate;
		await route.continue();
	});
	try {
		await page.goto('/showcase/playground/brick-police-maxi/?stage-test=1');
		await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
			timeout: 60000
		});
		await enter(page, 'parts-list');
		expect(
			await page.evaluate(
				() => window.__stageVisualTest!.getCatalogPresentation()!.representations.hero
			)
		).toBe('low');
		const config = JSON.parse(
			await fs.readFile('apps/website/static/assets/inspection/brick-police-maxi.json', 'utf8')
		);
		const frequent = config.rows.reduce((a: any, b: any) => (a.quantity > b.quantity ? a : b));
		await page.getByRole('searchbox').fill(frequent.detail);
		await page.locator(`[data-inspection-item="${frequent.id}"] button`).click();
		const before = await read(page);
		expect(
			before.targets.filter((t) => t.itemId === frequent.id && t.outline === 2.5)
		).toHaveLength(frequent.quantity);
		release();
		await page.evaluate(() =>
			window.dispatchEvent(
				new WheelEvent('wheel', {
					ctrlKey: true,
					deltaY: -12,
					clientX: 400,
					clientY: 450,
					cancelable: true
				})
			)
		);
		await expect
			.poll(
				() =>
					page.evaluate(
						() => window.__stageVisualTest!.getCatalogPresentation()!.representations.hero
					),
				{ timeout: 60000 }
			)
			.toBe('high');
		const after = await read(page);
		expect(after.selectedItemId).toBe(frequent.id);
		expect(after.targets.map((t) => t.id)).toEqual(before.targets.map((t) => t.id));
		const back = page.getByRole('link', { name: 'Explore all brick builds', exact: true });
		// The fixed stage owns document travel; native scrollIntoView cannot move it.
		await back.evaluate(node => scrollTo({ top: window.__stageVisualTest!.getDetailPose()!.scrollY + node.getBoundingClientRect().top - 300, behavior: 'instant' }));
		await back.click();
		await expect.poll(async () => (await read(page)).targets.length).toBe(0);
		// Native scrollIntoView cannot reveal a card inside the virtual scroller.
		const card = page.locator('[data-catalog-card][data-spatial-element-id="brick-police-medi"]');
		await card.evaluate(node => scrollBy(0, node.getBoundingClientRect().top - 120));
		await expect(card).toHaveAttribute('data-catalog-model-ready', '');
		await card.locator('a.primary-link').click();
		await expect(page).toHaveURL(/brick-police-medi/);
		await expect(page.locator('[data-catalog-transition]')).toHaveCount(0);
		await enter(page, 'parts-list');
		const other = await read(page);
		expect(other.selectedItemId).toBeUndefined();
		expect(other.targets.every((t) => t.id.startsWith('brick-police-medi:'))).toBe(true);
	} finally {
		release();
	}
});
async function enter(page: Page, anchor: string) {
	await expect(page.locator('[data-spatial-element-root]')).not.toHaveAttribute(
		'data-spatial-element-tab-navigation-active',
		''
	);
	await page.evaluate(
		(anchor) =>
			scrollTo({
				top:
					window.__stageVisualTest!.getDetailPose()!.scrollY +
					document.getElementById(anchor)!.getBoundingClientRect().top -
					120,
				behavior: 'instant'
			}),
		anchor
	);
	await expect.poll(async () => (await read(page)).ready, { timeout: 60000 }).toBe(true);
	await page.evaluate(() => window.__stageVisualTest!.settle(45));
}
for (const [segment, id] of cases)
	test(`${id}: HTML and actual model picking`, async ({ page }, info) => {
		test.skip(!process.env.SPATIAL_GPU);
		test.slow();
		const config = JSON.parse(
			await fs.readFile(`apps/website/static/assets/inspection/${id}.json`, 'utf8')
		);
		const errors: string[] = [];
		page.on('pageerror', (e) => errors.push(e.message));
		await page.goto(`/showcase/${segment}/${id}/?stage-test=1`);
		await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
			timeout: 60000
		});
		await enter(page, config.anchor);
		const section = page.locator('#' + config.anchor);
		await expect(section.locator('.inspection-table')).toBeVisible();
		await expect(section.locator('a, h2 + p, .availability')).toHaveCount(0);
		const first = config.rows.find((r: any) => r.targetIds.length);
		await page.locator(`[data-inspection-item="${first.id}"] button`).click();
		await expect.poll(async () => (await read(page)).selectedItemId).toBe(first.id);
		const selected = await read(page);
		expect(
			selected.targets.filter((t) => t.itemId === first.id).every((t) => t.outline === 2.5)
		).toBe(true);
		// Find an exposed point; centres inside holes are deliberately not considered hits.
		const candidates = selected.targets.filter(
			(t) => t.pickable && t.x > 25 && t.x < 900 && t.y > 160 && t.y < 950
		);
		expect(candidates.length, JSON.stringify(selected)).toBeGreaterThan(0);
		const target = candidates.find((t) => t.itemId !== first.id) ?? candidates[0];
		const search = page.getByRole('searchbox');
		if (await search.count()) await search.fill('no matching inspection entry');
		await page.mouse.move(target.x, target.y);
		await expect.poll(async () => (await read(page)).hoveredItemId).toBe(target.itemId);
		await page.mouse.click(target.x, target.y);
		await expect.poll(async () => (await read(page)).selectedItemId).toBe(target.itemId);
		if (await search.count()) {
			await expect(search).toHaveValue('');
			await expect(
				page.locator(`[data-inspection-item="${target.itemId}"] button`)
			).toHaveAttribute('aria-pressed', 'true');
		}
		await page.screenshot({ path: info.outputPath(id + '.png') });
		expect(errors).toEqual([]);
	});

test('early assembly step survives complete inspection and return', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU);
	test.slow();
	await page.goto('/showcase/playground/brick-police-micro/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	await page.getByRole('link', { name: 'View Assembly Instructions', exact: true }).click();
	const slider = page.locator('#assembly-instructions-step');
	await expect(slider).toBeEnabled();
	await slider.evaluate((node) => {
		(node as HTMLInputElement).value = '3';
		node.dispatchEvent(new Event('input', { bubbles: true }));
	});
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getSequence()!.effective?.step))
		.toBe(3);
	await enter(page, 'parts-list');
	await expect
		.poll(() =>
			page.evaluate(() => {
				const s = window.__stageVisualTest!.getSequence()!;
				return s.effective?.step === s.effective?.steps;
			})
		)
		.toBe(true);
	await page.locator('[data-inspection-item] button').first().click();
	await page
		.getByRole('link', { name: 'Assembly instructions', exact: true })
		.filter({ visible: true })
		.click();
	await expect(slider).toHaveValue('3');
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getSequence()!.effective?.step))
		.toBe(3);
	// Assembly leases the same surface registry for its own step.
	await expect.poll(async () => (await read(page)).selectedItemId).toBeUndefined();
	await expect.poll(async () => (await read(page)).targets.some(t => t.outline || t.tinted)).toBe(false);
});

for (const viewport of [
	{ width: 390, height: 844 },
	{ width: 2754, height: 800 }
])
	test(`long inspection panel fits document at ${viewport.width}`, async ({ page }, info) => {
		test.skip(!process.env.SPATIAL_GPU);
		test.slow();
		await page.setViewportSize(viewport);
		await page.goto('/showcase/workbench/kraftform-kompakt/?stage-test=1');
		await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
			timeout: 60000
		});
		await enter(page, 'set-contents');
		const panel = page.locator('#set-contents');
		expect(await panel.evaluate((n) => n.scrollWidth <= document.documentElement.clientWidth)).toBe(
			true
		);
		if (viewport.width < 840)
			await panel.getByRole('button', { name: 'Search entries' }).click();
		await page.getByRole('searchbox').fill('socket');
		const first = page.locator('[data-inspection-item] button').first();
		if (viewport.width < 840)
			await first.evaluate((node) =>
				scrollTo({
					top:
						window.__stageVisualTest!.getDetailPose()!.scrollY +
						node.getBoundingClientRect().top -
						300,
					behavior: 'instant'
				})
			);
		await first.click();
		const selected = (await read(page)).selectedItemId;
		await page.getByRole('searchbox').fill('');
		const next = page.getByRole('button', { name: 'Show all', exact: true });
		if (viewport.width < 840)
			await next.evaluate((node) =>
				scrollTo({
					top:
						window.__stageVisualTest!.getDetailPose()!.scrollY +
						node.getBoundingClientRect().top -
						650,
					behavior: 'instant'
				})
			);
		await next.click();
		await expect(page.getByRole('button', { name: 'Show less' })).toBeVisible();
		expect((await read(page)).selectedItemId).toBe(selected);
		const before = await page.evaluate(() => window.__stageVisualTest!.getDetailPose()!.scrollY);
		await page.mouse.move(20, 500);
		await page.mouse.wheel(0, 200);
		await expect
			.poll(() => page.evaluate(() => window.__stageVisualTest!.getDetailPose()!.scrollY))
			.toBeGreaterThan(before);
		await page.screenshot({ path: info.outputPath('inspection-layout.png') });
	});
