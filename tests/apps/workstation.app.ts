import { test, expect, type Page } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

async function enter(page: Page, id: string) {
	await page.evaluate((id) => {
		const anchor = window.__stageVisualTest!.getDetailPose()!.anchors!.find((a) => a.id === id)!;
		scrollTo({ top: anchor.scrollY, behavior: 'instant' });
	}, id);
	await page.evaluate(() => window.__stageVisualTest!.settle(45));
}

test('industrial grid loads the compact workstation before the interactive guide', async ({
	page
}, info) => {
	test.skip(!process.env.SPATIAL_GPU);
	const files: string[] = [];
	page.on('request', (request) => {
		if (request.url().includes('item-workstation')) files.push(request.url().split('/').pop()!);
	});
	await page.goto('/showcase/industrial/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	const card = page.locator(
		'#item-products [data-catalog-card][data-spatial-element-id="item-workstation"]'
	);
	await page.evaluate(() => window.__stageVisualTest!.settle(30));
	await page.mouse.wheel(0, (await card.boundingBox())!.y - 180);
	await expect(card).toBeInViewport();
	await expect(card).toHaveAttribute('data-catalog-model-ready', '', { timeout: 60000 });
	await page.evaluate(() => window.__stageVisualTest!.settle(20));
	expect(files.some((file) => file.includes('-low.glb'))).toBe(true);
	// The hero and the incoming guide share the lighter sequence model.
	expect(files.filter((file) => file.includes('-sequenceLow.glb'))).toHaveLength(1);
	expect(files.some((file) => /-high\.glb|\.pdf|\.bin/.test(file))).toBe(false);
	await expect(page.locator('[data-spatial-hero] a[href$="/item-workstation/"]')).toHaveCount(1);
	await page.screenshot({ path: info.outputPath('card.png') });
	await card.locator('a.primary-link').click();
	await expect(page).toHaveURL(/industrial\/item-workstation\//);
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest?.getSequence()?.effective?.ready), {
			timeout: 30000
		})
		.toBe(true);
	await enter(page, 'assembly-instructions');
	await page.getByRole('button', { name: 'Start interactive build' }).click();
	await expect(page.locator('#assembly-instructions-step')).toHaveValue('1');
	await page.goBack();
	await expect(card).toBeInViewport();
});

for (const width of [1440, 390, 2754]) {
	test('workstation guide and fullscreen inspection at ' + width, async ({ page }, info) => {
		test.skip(!process.env.SPATIAL_GPU);
		const errors: string[] = [];
		page.on('pageerror', (e) => errors.push(e.message));
		page.on('response', (r) => {
			if (r.status() >= 400 && r.url().includes('workstation')) errors.push(r.url());
		});
		await page.setViewportSize({ width, height: width < 840 ? 844 : 1000 });
		await page.goto('/showcase/industrial/item-workstation/?stage-test=1');
		await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
			timeout: 60000
		});
		await expect
			.poll(() => page.evaluate(() => window.__stageVisualTest!.getSequence()?.effective?.ready))
			.toBe(true);
		await page.evaluate(() => window.__stageVisualTest!.settle(40));
		const capture = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') });
		await capture('overview');
		await expect(page.locator('[data-spatial-feature-section]')).toHaveCount(3);
		await expect(page.locator('[data-spatial-feature-section] h3')).toHaveCount(3);
		await expect(page.locator('#photographs ~ #assembly-instructions')).toHaveCount(1);
		const drawings = page.locator('#photographs figure img');
		await expect(drawings).toHaveCount(3);
		expect(
			await drawings.evaluateAll((images) =>
				images.every((image) => {
					const frame = image.closest('a')!.getBoundingClientRect();
					const picture = image.getBoundingClientRect();
					return (
						getComputedStyle(image).objectFit === 'contain' &&
						frame.width > 0 &&
						Math.abs(frame.width - frame.height) < 1 &&
						picture.width <= frame.width + 1 &&
						picture.height <= frame.height + 1
					);
				})
			)
		).toBe(true);
		if (width === 1440) {
			for (const feature of ['electric-lift', 'tool-panel', 'monitor-arm']) {
				await enter(page, feature);
				await capture(feature);
			}
			await enter(page, 'assembly-instructions');
			await page.getByRole('button', { name: 'Start interactive build' }).click();
			const step = page.locator('#assembly-instructions-step');
			await expect(step).toHaveValue('1');
			await step.fill('27');
			await expect(page.locator('[data-build-part="monitor"]')).toBeVisible();
			await page.evaluate(() => window.__stageVisualTest!.settle(40));
			await capture('step-27');
			await step.fill('36');
			await expect(page.getByRole('link', { name: 'Download PDF' })).toBeVisible();
		}
		await enter(page, 'components');
		await expect(page.locator('#components')).toHaveAttribute('data-active', 'true');
		await capture('inspection');
		const scroll = await page.evaluate(() => scrollY);
		const row = page.locator('[data-inspection-item="lift"]');
		await row.getByRole('button').click();
		await expect(row.getByRole('button')).toHaveAttribute('aria-pressed', 'true');
		await page.getByRole('button', { name: 'Fullscreen', exact: true }).last().click();
		const panel = page.locator('[data-inspection-fullscreen-panel]');
		await expect(panel).toBeVisible();
		await expect(row.getByRole('button')).toHaveAttribute('aria-pressed', 'true');
		await page.evaluate(() => window.__stageVisualTest!.settle(30));
		await capture('fullscreen');
		const toggle = (await page.locator('[data-spatial-inspection-controls]').boundingBox())!;
		expect(toggle.y).toBeLessThan(32);
		expect(toggle.x + toggle.width).toBeGreaterThan(width - 32);
		await panel.getByRole('button', { name: 'Show all' }).click();
		await panel.locator('[data-inspection-item="cap"] button').click();
		await expect
			.poll(() => page.evaluate(() => window.__stageVisualTest!.getInspection()!.selectedItemId))
			.toBe('cap');
		await page.getByRole('button', { name: 'Detail view', exact: true }).last().click();
		await expect(panel).toHaveCount(0);
		await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(scroll, 0);
		await expect(page.locator('#components [data-inspection-item="cap"] button')).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		expect(errors).toEqual([]);
	});
}
