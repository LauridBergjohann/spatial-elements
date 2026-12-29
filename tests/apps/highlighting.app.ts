import sharp from 'sharp';
import { test, expect, type Page } from '@playwright/test';
import type { StageVisualTestController } from '../../packages/core/src/stage/stageVisualTest.js';

declare global {
	interface Window {
		__stageVisualTest?: StageVisualTestController;
	}
}

const slider = (page: Page) => page.locator('#assembly-instructions-step');
const view = (page: Page) => page.evaluate(() => window.__stageVisualTest!.getInspection()!);
async function open(page: Page) {
	await page.goto('/showcase/playground/brick-police-maxi/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	await page
		.locator('a[href="#assembly-instructions"]')
		.last()
		.evaluate((n) => (n as HTMLElement).click());
	await expect(slider(page)).toBeEnabled();
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getSequence()?.assembly?.id))
		.toBe('assembly-instructions');
	await expect(page.locator('[data-spatial-element-root]')).not.toHaveAttribute(
		'data-spatial-element-tab-navigation-active',
		''
	);
	await slider(page).fill('22');
	await expect.poll(async () => (await view(page))?.ready).toBe(true);
	return page.locator('[data-build-part]').filter({ hasText: '2×' }).first();
}
test('step focus preserves the current pair, keyboard activation and replacement clear only on step change', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU);
	const pair = await open(page);
	const mode = page.locator('.focus-mode');
	await expect(mode).toHaveAttribute('aria-pressed', 'true');
	await page.keyboard.press('Tab');
	await pair.focus();
	await expect
		.poll(async () => (await view(page)).targets.filter((t) => t.outline === 3 && !t.tinted).length)
		.toBe(2);
	await pair.press('Enter');
	await expect(pair).toHaveAttribute('aria-pressed', 'true');
	await expect.poll(async () => (await view(page)).targets.filter((t) => t.tinted).length).toBe(2);
	await pair.press('Space');
	await expect(pair).toHaveAttribute('aria-pressed', 'false');
	await pair.press('Space');
	await mode.click();
	await expect(mode).toHaveAttribute('aria-pressed', 'false');
	await expect(pair).toHaveAttribute('aria-pressed', 'true');
	await page.keyboard.press('Escape');
	await expect(pair).toHaveAttribute('aria-pressed', 'false');
	await pair.click();
	const other = page.locator('[data-build-part][aria-pressed=false]').first();
	await other.click();
	await expect(pair).toHaveAttribute('aria-pressed', 'false');
	await expect(page.locator('[data-build-part][aria-pressed=true]')).toHaveCount(1);
	await slider(page).fill('6');
	await expect.poll(async () => (await view(page)).targets.some((t) => t.outline)).toBe(false);
	await expect(mode).toHaveAttribute('aria-pressed', 'false');
	// The panel can switch before the incoming geometry has finished moving.
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getSequence()?.effective?.step))
		.toBe(6);
	await page.evaluate(() => window.__stageVisualTest!.settle(16));
	const t = (await view(page)).targets.find((t) => t.pickable)!;
	expect(t).toBeDefined();
	await page.mouse.move(t.x, t.y);
	await expect.poll(async () => (await view(page)).hoveredItemId).toBe(t.itemId);
	await page.mouse.click(t.x, t.y);
	await expect(page.locator('[data-build-part][aria-pressed=true]')).toHaveAttribute(
		'data-build-part',
		t.itemId!
	);
	await page.mouse.click(page.viewportSize()!.width - 65, t.y);
	await expect(page.locator('[data-build-part][aria-pressed=true]')).toHaveCount(0);
	// The completed overview follows the last step, which still has its own highlights.
	await slider(page).fill('45');
	await expect(mode).toBeVisible();
	await slider(page).fill('46');
	await expect(mode).toHaveCount(0);
});
test.describe('assembly on touch', () => {
	test.use({
		viewport: { width: 390, height: 844 },
		deviceScaleFactor: 2,
		isMobile: true,
		hasTouch: true
	});
	test('Layers works in step and fullscreen views and remains absent in the overview', async ({
		page
	}) => {
		test.skip(!process.env.SPATIAL_GPU);
		const pair = await open(page);
		const mode = page.getByRole('button', { name: 'Focus on new parts', exact: true });
		const pose = () =>
			page.evaluate(() => {
				const { position, target, fov } = window.__stageVisualTest!.getDetailPose()!;
				return { position, target, fov };
			});
		await expect(mode).toHaveCount(1);
		await expect(mode).toHaveAttribute('aria-pressed', 'true');
		await expect.poll(async () => (await view(page)).targets.some((t) => t.tinted)).toBe(false);
		await pair.tap();
		await expect
			.poll(async () => (await view(page)).targets.filter((t) => t.tinted).length)
			.toBe(2);
		// A second tray row makes step 22 taller than the overview on mobile.
		// Wait for the selection's reframe before changing the camera.
		await expect
			.poll(() =>
				page.locator('#assembly-instructions').evaluate((node) => {
					const box = node.getBoundingClientRect();
					const top = parseFloat(getComputedStyle(node).scrollMarginTop);
					return Math.abs(box.top + box.height / 2 - (top + innerHeight) / 2);
				})
			)
			.toBeLessThan(1);
		await expect(page.locator('[data-spatial-element-root]')).not.toHaveAttribute(
			'data-spatial-element-tab-navigation-active',
			''
		);
		// Use a user-adjusted viewpoint, independent of the scroll-driven arrival.
		await page.evaluate(() => window.__stageVisualTest!.setView({ azimuth: 12, polar: 5 }, 16));
		const camera = await pose();
		// The button can change state even if the cached GPU uniforms do not.
		// Compare bodywork below the toolbar and above the step controls.
		const body = async () =>
			sharp(await page.screenshot({ scale: 'css' }))
				.extract({ left: 35, top: 243, width: 320, height: 185 })
				.removeAlpha()
				.raw()
				.toBuffer();
		const focus = await body();
		await mode.tap();
		await expect(mode).toHaveAttribute('aria-pressed', 'false');
		await expect(slider(page)).toHaveValue('22');
		await expect(pair).toHaveAttribute('aria-pressed', 'true');
		await page.evaluate(() => window.__stageVisualTest!.settle(10));
		const after = await pose();
		expect(after.target).toEqual(camera.target);
		expect(after.fov).toBe(camera.fov);
		for (const [i, coordinate] of after.position.entries()) {
			expect(coordinate).toBeCloseTo(camera.position[i], 6);
		}
		const original = await body();
		let restored = 0;
		for (let i = 0; i < original.length; i += 3) {
			const blue = original[i + 2] - original[i];
			if (blue > 35 && blue - (focus[i + 2] - focus[i]) > 18) restored++;
		}
		expect(restored).toBeGreaterThan(250);
		await page.getByRole('button', { name: 'Fullscreen', exact: true }).last().tap();
		await expect(page.locator('[data-assembly-fullscreen-panel]')).toBeVisible();
		await mode.tap();
		await expect(mode).toHaveAttribute('aria-pressed', 'true');
		await expect
			.poll(async () => (await view(page)).targets.filter((t) => t.tinted).length)
			.toBe(2);
		await mode.tap();
		await page.getByRole('button', { name: 'Next building step' }).tap();
		await expect(slider(page)).toHaveValue('23');
		await expect(mode).toHaveAttribute('aria-pressed', 'false');
		await expect.poll(async () => (await view(page)).selectedItemId).toBeFalsy();
		await slider(page).fill('46');
		await expect(mode).toHaveCount(0);
	});
	test('tap toggles current group, drag and pinch do not', async ({ page }) => {
		test.skip(!process.env.SPATIAL_GPU);
		const pair = await open(page);
		await pair.tap();
		await expect(pair).toHaveAttribute('aria-pressed', 'true');
		await expect(page.getByRole('tooltip')).toHaveCount(0);
		await expect.poll(async () => (await view(page)).hoveredItemId).toBeFalsy();
		await pair.tap();
		await expect(pair).toHaveAttribute('aria-pressed', 'false');
		await slider(page).fill('6');
		await expect.poll(async () => (await view(page)).targets.some((t) => t.pickable)).toBe(true);
		const target = (await view(page)).targets.find((t) => t.pickable)!;
		const { x, y, itemId } = target;
		await page.touchscreen.tap(x, y);
		await expect.poll(async () => (await view(page)).selectedItemId).toBe(itemId);
		const cdp = await page.context().newCDPSession(page);
		const send = (type: string, points: number[][]) =>
			cdp.send('Input.dispatchTouchEvent', {
				type,
				touchPoints: points.map(([id, x, y]) => ({ id, x, y }))
			});
		await send('touchStart', [[1, x, y]]);
		await send('touchMove', [[1, x + 25, y]]);
		await send('touchEnd', []);
		expect((await view(page)).selectedItemId).toBe(itemId);
		await send('touchStart', [
			[1, x, y],
			[2, x + 35, y]
		]);
		await send('touchMove', [
			[1, x - 10, y],
			[2, x + 45, y]
		]);
		await send('touchEnd', []);
		expect((await view(page)).selectedItemId).toBe(itemId);
	});
});

test('part selection follows appearance and viewport changes, but ends on page release', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU);
	await page.setViewportSize({ width: 1440, height: 940 });
	await page.emulateMedia({ colorScheme: 'light' });
	await page.goto('/showcase/industrial/item-workstation/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	await page
		.locator('a[href="#components"]')
		.last()
		.evaluate((n) => (n as HTMLElement).click());
	await expect.poll(async () => (await view(page))?.ready).toBe(true);
	await page.getByRole('button', { name: 'Show all' }).first().click();
	const button = page.locator('[data-inspection-item="rails"] button').first();
	await button.click();
	await expect(button).toHaveAttribute('aria-pressed', 'true');
	// The scrolling product header covers the site controls at this width.
	// Change appearance through the actual site switch without leaving the section.
	await page
		.getByRole('button', { name: 'Dark', exact: true, includeHidden: true })
		.first()
		.evaluate((node) => (node as HTMLButtonElement).click());
	await expect(page.locator('[data-ps-theme]').first()).toHaveAttribute('data-ps-theme', 'dark');
	await page.setViewportSize({ width: 1550, height: 955 });
	await page.evaluate(() => window.__stageVisualTest!.settle(16));
	await expect(button).toHaveAttribute('aria-pressed', 'true');
	await expect.poll(async () => (await view(page))?.selectedItemId).toBe('rails');
	await page.reload();
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	await expect.poll(async () => (await view(page))?.ready).toBe(true);
	expect((await view(page)).selectedItemId).toBeUndefined();
});

test('Maxi keeps both 3009 silhouettes fixed and traces the hovered door behind its mirror', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU);
	await page.setViewportSize({ width: 1640, height: 980 });
	await page.emulateMedia({ colorScheme: 'light' });
	await page.goto('/showcase/playground/brick-police-maxi/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	await page
		.locator('a[href="#parts-list"]')
		.last()
		.evaluate((n) => (n as HTMLElement).click());
	await expect.poll(async () => (await view(page))?.ready).toBe(true);
	await page.getByRole('button', { name: 'Show all' }).first().click();
	await page.mouse.move(2, 2);
	await page.evaluate(() =>
		window.__stageVisualTest!.setView({ azimuth: 26, polar: 10, zoom: 0.13 }, 6)
	);
	const pose = () =>
		page.evaluate(() => {
			const { position, target, fov } = window.__stageVisualTest!.getDetailPose()!;
			return { position, target, fov };
		});
	const settled = async () => {
		await page.waitForTimeout(330);
		// The HTML tooltip overlaps the door and the sample rectangle.
		// Isolate the rendered model for this test. Tooltip text and trigger
		// are asserted separately with the UI visible.
		return sharp(
			await page.screenshot({ scale: 'css', style: '.ps-tooltip { visibility:hidden !important }' })
		)
			.removeAlpha()
			.raw()
			.toBuffer();
	};
	const idle = await settled();
	const { x, y, pickable } = (await view(page)).targets.find((t) => t.itemId === '92262.dat:272')!;
	expect(pickable).toBe(true);
	await page
		.locator('[data-inspection-item="3009.dat:272"] button')
		.first()
		.evaluate((n) => (n as HTMLElement).click());
	const selected = await settled(),
		camera = await pose();
	expect(
		(await view(page)).targets
			.filter((t) => t.tinted)
			.map((t) => t.id)
			.sort()
	).toEqual(['brick-police-maxi:111', 'brick-police-maxi:112']);
	// Check final composited pixels, including the occluded second placement.
	// Use a tolerance for different GPU antialiasing implementations.
	const changes = (
		before: Buffer,
		after: Buffer,
		left: number,
		top: number,
		w: number,
		h: number
	) => {
		let count = 0;
		for (let row = Math.round(y) + top; row < Math.round(y) + top + h; row++) {
			let k = (row * 1640 + Math.round(x) + left) * 3;
			for (let col = 0; col < w; col++, k += 3) {
				if (
					Math.max(
						Math.abs(before[k] - after[k]),
						Math.abs(before[k + 1] - after[k + 1]),
						Math.abs(before[k + 2] - after[k + 2])
					) > 16
				)
					count++;
			}
		}
		return count;
	};
	expect(changes(idle, selected, 66, -142, 115, 40)).toBeGreaterThan(70);
	expect(changes(idle, selected, 160, -64, 155, 47)).toBeGreaterThan(100);
	for (const dx of [0, 9, -9, null]) {
		await page.mouse.move(dx === null ? 4 : x + dx, y);
		const frame = await settled();
		expect(await pose()).toEqual(camera);
		expect(changes(selected, frame, 68, -147, 268, 155)).toBeLessThan(9);
		if (dx === null) expect((await view(page)).hoveredItemId).toBeFalsy();
		else {
			expect((await view(page)).hoveredItemId).toBe('92262.dat:272');
			// Track the actual front edge through the occluding mirror and
			// below it, plus the exposed top edge and sill. The mirror's
			// right edge is not part of the door silhouette.
			for (const [left, top, w, h] of [
				[-60, -35, 12, 29],
				[-60, -2, 12, 39],
				[-17, -47, 48, 20],
				[-23, 38, 53, 22]
			])
				expect(changes(selected, frame, left, top, w, h)).toBeGreaterThan(32);
		}
	}
});

test('3XL Layers leaves the persistent view toggle reachable with step focus on or off', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU);
	await page.setViewportSize({ width: 2754, height: 1040 });
	await open(page);
	// The overview is taller than step 22. Check the controls after the pane has realigned.
	await expect
		.poll(() =>
			page.evaluate(() => {
				const anchor = window
					.__stageVisualTest!.getDetailPose()!
					.anchors!.find((a) => a.id === 'assembly-instructions')!;
				return Math.abs(scrollY - anchor.scrollY);
			})
		)
		.toBeLessThan(1);
	const mode = page.locator('.focus-mode');
	const tools = page.locator('[data-spatial-element-tools]').first();
	// ButtonGroup is portalled to the stage's fixed control layer.
	const fullscreen = page.getByRole('button', { name: 'Fullscreen', exact: true }).last();
	for (const active of ['true', 'false']) {
		await expect(mode).toHaveAttribute('aria-pressed', active);
		await expect(mode).toHaveText('Focus on new parts');
		const layers = (await mode.boundingBox())!,
			bar = (await tools.boundingBox())!;
		expect(layers.x + layers.width).toBeLessThanOrEqual(bar.x);
		expect(Math.abs(layers.y - bar.y)).toBeLessThan(2);
		await fullscreen.click({ trial: true });
		if (active === 'true') await mode.click();
	}
	await fullscreen.click();
	await expect(page.locator('[data-assembly-fullscreen-panel]')).toBeVisible();
	await mode.click();
	await expect(mode).toHaveAttribute('aria-pressed', 'true');
	await expect(slider(page)).toHaveValue('22');
});

test('a mouse pick on an installed door opens its own step and keeps the selected placement', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU);
	await page.setViewportSize({ width: 1640, height: 980 });
	const pair = await open(page);
	await page.evaluate(() => window.__stageVisualTest!.settle(16));
	const y = await page.evaluate(() => scrollY);
	await page.evaluate(() => window.scrollBy(0, 110));
	await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y + 90);
	await pair.hover();
	await expect(page.getByRole('tooltip')).toHaveText('Plate 1 × 2');
	await pair.click();
	await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(y, 0);
	await expect(pair).toHaveAttribute('aria-pressed', 'true');
	await expect(pair).toHaveCSS('box-shadow', /inset.*1px|1px.*inset/);
	const door = (await view(page)).targets.find((t) => t.itemId === '92262.dat:272' && t.pickable)!;
	expect(door).toBeDefined();
	await page.mouse.move(door.x, door.y);
	await expect(page.getByRole('tooltip')).toHaveText('Door 1 × 3 × 2 Left - Open… · Step 19');
	await expect(slider(page)).toHaveValue('22');
	await expect(pair).toHaveAttribute('aria-pressed', 'true');
	await page.mouse.click(door.x, door.y);
	await expect(slider(page)).toHaveValue('19');
	await expect(page.locator('[data-build-part="92262.dat:272"]')).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await expect
		.poll(async () => (await view(page)).targets.filter((t) => t.tinted).map((t) => t.id))
		.toEqual([door.id]);
	// Stay inside the 10% assembly hold. Beyond it a pause completes
	// the exit to the parts list and the previous button is no longer active.
	const offset = await page.evaluate(() => {
		const anchors = window.__stageVisualTest!.getDetailPose()!.anchors!;
		const here = anchors.findIndex((a) => a.id === 'assembly-instructions');
		return Math.floor((anchors[here + 1].scrollY - anchors[here].scrollY) * 0.08);
	});
	expect(offset).toBeGreaterThan(1);
	await page.evaluate((dy) => window.scrollBy(0, dy), offset);
	await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(y + offset, 0);
	await page.getByRole('button', { name: 'Previous building step' }).click();
	await expect(slider(page)).toHaveValue('18');
	await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(y, 0);
	await expect(page.locator('[data-build-part].selected')).toHaveCount(0);
});

test('inspection reveals clipped rows and 3D picks but leaves an entirely visible section in place', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU);
	await page.setViewportSize({ width: 1640, height: 980 });
	await page.goto('/showcase/playground/brick-police-maxi/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	await page
		.locator('a[href="#parts-list"]')
		.last()
		.evaluate((n) => (n as HTMLElement).click());
	await expect.poll(async () => (await view(page))?.ready).toBe(true);
	await expect(page.locator('[data-spatial-element-root]')).not.toHaveAttribute(
		'data-spatial-element-tab-navigation-active',
		''
	);
	await page.evaluate(() => window.__stageVisualTest!.settle(10));
	const y = await page.evaluate(() => scrollY);
	const row = page.locator('[data-inspection-item] button');
	await page.evaluate(() => window.scrollBy(0, 19));
	await row.nth(1).click();
	await expect(row.nth(1)).toHaveAttribute('aria-pressed', 'true');
	await page.evaluate(() => window.__stageVisualTest!.settle(12));
	expect(await page.evaluate(() => scrollY)).toBeCloseTo(y + 19, 0);
	await page.evaluate(() => window.scrollTo(0, scrollY - 110));
	await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(y - 80);
	await row.first().click();
	await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(y, 0);
	await page.evaluate(() => window.scrollBy(0, 105));
	await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y + 95);
	await page.evaluate(() => window.__stageVisualTest!.settle(10));
	const state = await view(page);
	const part = state.targets.find(
		(t) => t.pickable && t.itemId !== state.selectedItemId && t.y > 210 && t.x > 35
	)!;
	await page.mouse.move(part.x, part.y);
	await expect(page.getByRole('tooltip')).toBeVisible();
	await page.mouse.click(part.x, part.y);
	await expect.poll(async () => (await view(page)).selectedItemId).toBe(part.itemId);
	await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(y, 0);
});

test('the completed assembly opens a picked part’s step on first visit and after returning', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU);
	await page.setViewportSize({ width: 1640, height: 980 });
	await page.goto('/showcase/playground/brick-police-maxi/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	await page
		.locator('a[href="#assembly-instructions"]')
		.last()
		.evaluate((n) => (n as HTMLElement).click());
	await expect(slider(page)).toBeEnabled({ timeout: 60000 });
	for (let visit = 0; visit < 2; visit++) {
		await expect(slider(page)).toHaveValue('46');
		await expect.poll(async () => (await view(page))?.ready).toBe(true);
		await page.evaluate(() => window.__stageVisualTest!.settle(16));
		const door = (await view(page)).targets.find(
			(t) => t.itemId === '92262.dat:272' && t.pickable
		)!;
		expect(door).toBeDefined();
		await page.mouse.move(door.x, door.y);
		await expect(page.getByRole('tooltip')).toHaveText('Door 1 × 3 × 2 Left - Open… · Step 19');
		await page.mouse.click(door.x, door.y);
		await expect(slider(page)).toHaveValue('19');
		await expect(page.locator('[data-build-part="92262.dat:272"]')).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		await page.mouse.move(1, 1);
		await slider(page).fill('46');
	}
});
