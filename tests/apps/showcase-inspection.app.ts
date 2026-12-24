import { test, expect, type Page } from '@playwright/test';
import type { StageVisualTestController } from '../../packages/core/src/stage/stageVisualTest.js';
declare global {
	interface Window {
		__stageVisualTest?: StageVisualTestController;
	}
}
const path = '/showcase/industrial/wurm-asv101/?stage-test=1';
const read = (page: Page) => page.evaluate(() => window.__stageVisualTest!.getInspection()!);
const pose = (page: Page) => page.evaluate(() => window.__stageVisualTest!.getDetailPose()!);
const row = (page: Page, id: string) => page.locator('[data-inspection-item="' + id + '"]');
async function enter(page: Page) {
	if (page.viewportSize()!.width < 840) {
		// The stage owns document scrolling; scrollIntoView stops at its fixed layer.
		await page.evaluate(() =>
			scrollTo({
				top:
					window.__stageVisualTest!.getDetailPose()!.scrollY +
					document.getElementById('connections')!.getBoundingClientRect().top -
					100,
				behavior: 'instant'
			})
		);
	} else {
		await page
			.getByRole('link', { name: 'Connections', exact: true })
			.filter({ visible: true })
			.click();
	}
	await expect(page.locator('[data-spatial-element-root]')).not.toHaveAttribute(
		'data-spatial-element-tab-navigation-active',
		''
	);
	await expect.poll(async () => (await read(page)).ready).toBe(true);
	await page.evaluate(() => window.__stageVisualTest!.settle(60));
}
async function open(page: Page, width = 1440) {
	await page.setViewportSize({ width, height: width > 2400 ? 1554 : 1000 });
	await page.goto(path, { timeout: 90000 });
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	await enter(page);
}
for (const width of [390, 1440, 2754])
	test('ASV101 inspection links HTML and four real targets at ' + width, async ({ page }, info) => {
		test.skip(!process.env.SPATIAL_GPU);
		test.slow();
		await open(page, width);
		await row(page, 'control-outputs').getByRole('button').hover();
		await expect.poll(async () => (await read(page)).hoveredItemId).toBe('control-outputs');
		await expect
			.poll(async () =>
				(await read(page)).targets
					.filter((t) => t.itemId === 'control-outputs')
					.map((t) => [t.outline, t.tinted])
			)
			.toEqual([[2.5, false], [2.5, false]]);
		await row(page, 'control-outputs').getByRole('button').click();
		await expect.poll(async () => (await read(page)).selectedItemId).toBe('control-outputs');
		await expect
			.poll(async () =>
				(await read(page)).targets
					.filter((t) => t.itemId === 'control-outputs')
					.map((t) => t.outline)
			)
			.toEqual([3, 3]);
		await row(page, 'control-outputs').getByRole('button').click();
		await expect.poll(async () => (await read(page)).selectedItemId).toBeUndefined();
		// Small screens place the model above the table; bring it back into the reading area.
		if (width === 390) await enter(page);
		const before = await pose(page);
		for (const id of ['out1', 'out2', 'operation-feedback', 'control-input']) {
			const target = (await read(page)).targets.find((t) => t.id === id)!;
			expect(target.pickable).toBe(true);
			await page.mouse.move(target.x, target.y);
			await expect(row(page, target.itemId!)).toHaveClass(/preview/);
			await page.mouse.click(target.x, target.y);
			await expect(row(page, target.itemId!).getByRole('button')).toHaveAttribute(
				'aria-pressed',
				'true'
			);
			await page.mouse.click(target.x, target.y);
			await expect.poll(async () => (await read(page)).selectedItemId).toBeUndefined();
		}
		const after = await pose(page);
		after.position.forEach((value, i) => expect(value).toBeCloseTo(before.position[i], 9));
		after.target!.forEach((value, i) => expect(value).toBeCloseTo(before.target![i], 9));
		expect(await page.evaluate(() => window.__stageVisualTest!.getState().uiFocus)).toBeLessThan(
			0.001
		);
		await page.screenshot({ path: info.outputPath('inspection-selected.png') });
		// Keyboard focus previews; Space toggles the focused row.
		const outputs = row(page, 'control-outputs').getByRole('button');
		await page.locator('[data-inspection-item] button').first()
			.evaluate(node => (node as HTMLButtonElement).focus({preventScroll:true}));
		await page.keyboard.press('Tab');
		await expect(outputs).toBeFocused();
		await expect.poll(async () => (await read(page)).hoveredItemId).toBe('control-outputs');
		await page.keyboard.press('Space');
		await expect(outputs).toHaveAttribute('aria-pressed', 'true');
		await page.keyboard.press('Space');
		await expect(outputs).toHaveAttribute('aria-pressed', 'false');
		await expect.poll(async () => (await read(page)).selectedItemId).toBeUndefined();
	});
test('inspection retains selection through gestures, zoom, ownership changes and product navigation', async ({
	page
}, info) => {
	test.skip(!process.env.SPATIAL_GPU);
	test.slow();
	await open(page);
	await row(page, 'control-outputs').getByRole('button').click();
	let target = (await read(page)).targets.find((t) => t.id === 'control-input')!;
	// A real HTML overlay blocks semantic picking, even directly over a target.
	await page.evaluate(({ x, y }) => {
		const b = document.createElement('button');
		b.id = 'inspection-test-shield';
		b.textContent = 'Shield';
		b.style.cssText =
			'position:fixed;z-index:99999;left:' +
			(x - 30) +
			'px;top:' +
			(y - 20) +
			'px;width:60px;height:40px';
		document.body.append(b);
	}, target);
	await page.mouse.click(target.x, target.y);
	expect((await read(page)).selectedItemId).toBe('control-outputs');
	await page.locator('#inspection-test-shield').evaluate((n) => n.remove());
	const initial = await pose(page);
	await page.mouse.move(target.x, target.y);
	await page.mouse.down();
	await page.mouse.move(target.x + 45, target.y + 8, { steps: 8 });
	expect((await read(page)).hoveredItemId).toBeUndefined();
	await page.mouse.up();
	expect((await read(page)).selectedItemId).toBe('control-outputs');
	expect((await pose(page)).position).not.toEqual(initial.position);
	await page.mouse.move(160, 450);
	await page.mouse.down({ button: 'right' });
	await page.mouse.move(180, 460, { steps: 5 });
	await page.mouse.up({ button: 'right' });
	expect((await pose(page)).target).not.toEqual(initial.target);
	await page.evaluate(() => window.__stageVisualTest!.settle(45));
	target = (await read(page)).targets.find((t) => t.id === 'control-input')!;
	expect(target.pickable).toBe(true);
	await page.mouse.click(target.x, target.y);
	expect((await read(page)).selectedItemId).toBe('control-input');
	await page.evaluate(() =>
		window.dispatchEvent(
			new WheelEvent('wheel', {
				ctrlKey: true,
				deltaY: -150,
				clientX: 400,
				clientY: 450,
				cancelable: true
			})
		)
	);
	await expect.poll(async () => (await pose(page)).position).not.toEqual(initial.position);
	await page.evaluate(() => window.__stageVisualTest!.settle(60));
	expect((await read(page)).selectedItemId).toBe('control-input');
	await page.screenshot({ path: info.outputPath('inspection-manual.png') });
	// Behind the housing, all front-facing terminal regions are occluded.
	await page.evaluate(() => window.__stageVisualTest!.setView({ azimuth: 180, zoom: 0 }));
	expect((await read(page)).targets.every((t) => !t.pickable)).toBe(true);
	await page.evaluate(() =>
		scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })
	);
	await expect.poll(async () => (await read(page)).visible).toBe(false);
	await enter(page);
	expect((await read(page)).selectedItemId).toBe('control-input');
	expect((await read(page)).hoveredItemId).toBeUndefined();
	await page.goto('/showcase/workbench/zyklop-speed/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	expect((await read(page)).targets).toHaveLength(0);
});
test('inspection detail touch taps select while drags, multitouch and cancellation do not', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU);
	test.slow();
	await open(page);
	const cdp = await page.context().newCDPSession(page);
	const send = (type: string, points: number[][]) =>
		cdp.send('Input.dispatchTouchEvent', {
			type,
			touchPoints: points.map(([id, x, y]) => ({ id, x, y }))
		});
	let t = (await read(page)).targets[0];
	await send('touchStart', [[1, t.x, t.y]]);
	await send('touchEnd', []);
	await expect.poll(async () => (await read(page)).selectedItemId).toBe('control-outputs');
	expect(await page.evaluate(() => window.__stageVisualTest!.getState().uiFocus)).toBeLessThan(
		0.001
	);
	t = (await read(page)).targets.find((t) => t.id === 'control-input')!;
	await send('touchStart', [[1, t.x, t.y]]);
	await send('touchMove', [[1, t.x + 20, t.y]]);
	await send('touchEnd', []);
	expect((await read(page)).selectedItemId).toBe('control-outputs');
	t = (await read(page)).targets.find((t) => t.id === 'control-input')!;
	await send('touchStart', [[1, t.x, t.y]]);
	await send('touchStart', [
		[1, t.x, t.y],
		[2, t.x + 30, t.y]
	]);
	await send('touchMove', [
		[1, t.x - 10, t.y],
		[2, t.x + 40, t.y]
	]);
	await send('touchEnd', [[1, t.x - 10, t.y]]);
	await send('touchEnd', []);
	expect((await read(page)).selectedItemId).toBe('control-outputs');
	await send('touchStart', [[1, t.x, t.y]]);
	await send('touchCancel', []);
	expect((await read(page)).selectedItemId).toBe('control-outputs');
	const y = await page.evaluate(() => scrollY);
	// The pinch above enlarges the model's rotation sphere. Scroll over
	// the table side, outside the enlarged model, without changing selection.
	await send('touchStart', [[1, 1410, 290]]);
	await send('touchMove', [[1, 1410, 250]]);
	await send('touchMove', [[1, 1410, 208]]);
	await send('touchEnd', []);
	await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y);
	expect((await read(page)).selectedItemId).toBe('control-outputs');
});
test('inspection fallback keeps descriptions accessible without pretending to offer 3D selection', async ({
	page
}) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto(path);
	await expect(page.getByRole('heading', { name: 'Connections', exact: true })).toBeVisible();
	// The compact panel has room for all four connections at this height.
	await expect(page.locator('[data-inspection-item]')).toHaveCount(4);
	for (const id of ['power-supply', 'control-outputs', 'operation-feedback', 'control-input']) {
		await expect(row(page, id)).toBeVisible();
		await expect(row(page, id).getByRole('button')).toBeDisabled();
	}

	// A longer list still needs to expand even without a GPU.
	await page.goto('/showcase/industrial/wurm-fkl003/?stage-test=1');
	await expect(page.getByRole('button', { name: 'Show all', exact: true })).toBeVisible();
	await page.getByRole('button', { name: 'Show all', exact: true }).click();
	await expect(page.locator('[data-inspection-item]')).toHaveCount(14);
	await expect(row(page, 'display-one').getByRole('button')).toBeDisabled();
});

test('inspection identity and selection survive the actual low/high model swap', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU);
	test.slow();
	let release!: () => void;
	const gate = new Promise<void>((resolve) => {
		release = resolve;
	});
	await page.route('**/wurm-asv101-high.glb', async (route) => {
		await gate;
		await route.continue();
	});
	try {
		await open(page);
		expect(
			await page.evaluate(
				() => window.__stageVisualTest!.getCatalogPresentation()!.representations.hero
			)
		).toBe('low');
		const low = (await read(page)).targets;
		expect(low.every((t) => t.pickable)).toBe(true);
		await row(page, 'control-outputs').getByRole('button').click();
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
		expect((await read(page)).selectedItemId).toBe('control-outputs');
		for (const t of (await read(page)).targets) {
			expect(t.pickable).toBe(true);
			await page.mouse.click(t.x, t.y);
			await expect(row(page, t.itemId!).getByRole('button')).toHaveAttribute(
				'aria-pressed',
				'true'
			);
		}
	} finally {
		release();
	}
});
