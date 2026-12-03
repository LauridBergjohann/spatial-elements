import { expect, test, type Page } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

const path = '/showcase/workbench/zyklop-speed/?stage-test=1';
const ids = [
	'kugelarretierung',
	'schnelldreher',
	'schraubendreher',
	'frei-schwenkbar',
	'umschaltbar',
	'niedriger-rueckschwenkwinkel'
].map((id) => 'zyklop-' + id);
async function scrollSection(page: Page, id: string, top = 170) {
	await page.evaluate(
		({ id, top }) => {
			const node = document.getElementById(id)!;
			window.scrollTo({
				top:
					(window.__stageVisualTest?.getDetailPose()?.scrollY ?? window.scrollY) +
					node.getBoundingClientRect().top -
					top,
				behavior: 'instant'
			});
		},
		{ id, top }
	);
	await expect(page.locator('#' + id)).toHaveAttribute('data-active', 'true');
}

test('split content stays readable in fallback, both sides, 3XL and short-height flow', async ({
	page
}, info) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.goto(path);
	await expect(page.locator('[data-spatial-split-section]')).toHaveCount(6);
	for (const [width, height] of [
		[390, 844],
		[700, 900],
		[1000, 900],
		[1440, 1000],
		[1920, 1080],
		[2456, 1000],
		[2456, 480]
	]) {
		await page.setViewportSize({ width, height });
		await page.waitForTimeout(500); // Allow the existing reading-anchor restoration to finish before a new navigation.
		await scrollSection(page, ids[1], width > 2400 && height > 600 ? 220 : 170);
		await expect(page.locator('#' + ids[1])).toHaveAttribute(
			'data-composition',
			width > 2400 && height > 600 ? 'split' : 'flow'
		);
		await expect
			.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
			.toBe(true);
		const panel = page.locator('#' + ids[1] + ' .spatial-split-content');
		expect(await panel.evaluate((e) => e.scrollHeight <= e.clientHeight + 1)).toBe(true);
		await page.screenshot({ path: info.outputPath(`fallback-${width}-${height}.png`) });
	}
	for (const id of ids) {
		const image = page.locator('#' + id + ' .zyklop-feature img');
		await image.scrollIntoViewIfNeeded();
		await expect
			.poll(() => image.evaluate((e) => (e as HTMLImageElement).naturalWidth))
			.toBeGreaterThan(0);
	}
});

test('scroll poses, manual takeover, global wheel, fullscreen and end boundary use one document', async ({
	page
}, info) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU; fallback is tested separately.');
	test.slow();
	await page.setViewportSize({ width: 1440, height: 1000 });
	await page.goto(path);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	const initialCanvasCount = await page.locator('.stage canvas').count();
	const read = () => page.evaluate(() => window.__stageVisualTest!.getDetailPose()!);
	for (const id of ids) {
		await scrollSection(page, id);
		await expect.poll(async () => (await read()).activeId).toBe(id);
		await expect
			.poll(() => page.evaluate(() => window.__stageVisualTest!.getState().uiFocus))
			.toBe(0);
		await page.screenshot({ path: info.outputPath(id + '.png') });
	}
	await scrollSection(page, ids[0]);
	await page.mouse.move(1200, 400); // HTML content.
	const y = await page.evaluate(() => scrollY);
	await page.evaluate(() =>
		window.dispatchEvent(
			new WheelEvent('wheel', {
				ctrlKey: true,
				deltaY: -10,
				clientX: 1200,
				clientY: 400,
				bubbles: true,
				cancelable: true
			})
		)
	);
	await expect.poll(async () => (await read()).manual).toBe(true);
	await page.waitForTimeout(600);
	expect(await page.evaluate(() => scrollY)).toBe(y);
	const manual = await read();
	await page.waitForTimeout(400);
	expect((await read()).position).toEqual(manual.position);
	await page.mouse.wheel(0, 60);
	await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y);
	await expect.poll(async () => (await read()).manual).toBe(false);
	await page.mouse.wheel(0, 180);
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getState().uiFocus))
		.toBe(0);
	// Start on empty model background, then cross the HTML panel with capture held.
	await page.mouse.move(100, 200);
	await page.mouse.down();
	await page.mouse.move(1200, 450, { steps: 12 });
	await page.mouse.up();
	await expect.poll(async () => (await read()).manual).toBe(true);
	await page.screenshot({ path: info.outputPath('manual-drag.png') });
	const fullscreen = page.getByRole('button', { name: 'Fullscreen', exact: true });
	// The hero view control is restored by returning to the top.
	await page.evaluate(() => scrollTo(0, 0));
	await fullscreen.click();
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-fullscreen', '');
	await page.mouse.move(500, 400);
	await page.mouse.wheel(0, 900);
	await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-fullscreen', '');
	await page.keyboard.press('Escape');
	await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
	await page.evaluate(() =>
		window.dispatchEvent(
			new WheelEvent('wheel', {
				ctrlKey: true,
				deltaY: -10,
				clientX: 500,
				clientY: 300,
				cancelable: true
			})
		)
	);
	await page.waitForTimeout(600);
	const end = await read();
	await page.mouse.wheel(0, 500);
	await page.waitForTimeout(300);
	expect((await read()).manual).toBe(true);
	expect((await read()).position).toEqual(end.position);
	expect(await page.locator('.stage canvas').count()).toBe(initialCanvasCount);
	expect(await page.locator('[data-spatial-split-section] canvas').count()).toBe(0);
});

test('WebGPU views fit XS, medium, large and the actual 3XL composition', async ({
	page
}, info) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU.');
	test.slow();
	await page.goto(path);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	for (const [width, height] of [
		[390, 844],
		[1000, 900],
		[1920, 1080],
		[2456, 1000],
		[2456, 480]
	]) {
		await page.setViewportSize({ width, height });
		await page.waitForTimeout(350); // Allow the existing reading-anchor restoration to finish before a new navigation.
		await scrollSection(page, ids[3], width > 2400 && height > 600 ? 220 : 170);
		await page.screenshot({ path: info.outputPath(`enhanced-${width}-${height}.png`) });
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
			true
		);
	}
});

test('direct 3XL entry retains its product minimap and reveals content after additional zoom', async ({
	page
}, info) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU.');
	test.slow();
	await page.setViewportSize({ width: 2456, height: 1000 });
	await page.goto(path + '#' + ids[4]);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	await expect(page.locator('#' + ids[4])).toHaveAttribute('data-active', 'true');
	const panel = page.locator('#' + ids[4] + ' .spatial-split-content');
	const before = await page.evaluate(() => ({
		y: scrollY,
		height: document.documentElement.scrollHeight,
		minimap: window.__stageVisualTest!.getMinimapOrientation()?.rest
	}));
	await panel.dispatchEvent('wheel', {
		ctrlKey: true,
		deltaY: -120,
		clientX: 1800,
		clientY: 400,
		bubbles: true,
		cancelable: true
	});
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getState().uiFocus))
		.toBeGreaterThan(0.8);
	expect(await page.evaluate(() => scrollY)).toBe(before.y);
	expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(before.height);
	expect(
		await page.evaluate(() => window.__stageVisualTest!.getMinimapOrientation()?.rest)
	).toEqual(before.minimap);
	await page.mouse.move(1800, 400);
	await page.mouse.wheel(0, 180);
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getState().uiFocus))
		.toBe(0);
	expect(await page.evaluate(() => scrollY)).toBeGreaterThan(before.y);
	await page.screenshot({ path: info.outputPath('3xl-content-restored.png') });
});

test('browser touch pipeline switches a background scroll into a multi-finger model gesture', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU and Chromium touch dispatch.');
	test.slow();
	await page.setViewportSize({ width: 1440, height: 1000 });
	await page.goto(path);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	const cdp = await page.context().newCDPSession(page);
	const send = (type: string, points: number[][]) =>
		cdp.send('Input.dispatchTouchEvent', {
			type,
			touchPoints: points.map(([id, x, y]) => ({ id, x, y }))
		});
	await send('touchStart', [[1, 150, 600]]);
	await send('touchMove', [[1, 150, 550]]);
	await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
	await send('touchStart', [
		[1, 150, 550],
		[2, 400, 550]
	]);
	await send('touchMove', [
		[1, 130, 560],
		[2, 440, 560]
	]);
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getDetailPose()?.manual))
		.toBe(true);
	const y = await page.evaluate(() => scrollY);
	await send('touchStart', [
		[1, 130, 560],
		[2, 440, 560],
		[3, 300, 450]
	]);
	await send('touchMove', [
		[1, 140, 570],
		[2, 450, 570],
		[3, 310, 460]
	]);
	await send('touchEnd', [
		[1, 140, 570],
		[3, 310, 460]
	]);
	await send('touchEnd', [[1, 140, 570]]);
	await send('touchEnd', []);
	expect(await page.evaluate(() => scrollY)).toBe(y);
	await send('touchStart', [
		[1, 150, 600],
		[2, 400, 600]
	]);
	await send('touchCancel', []);
	await page.mouse.move(200, 300);
	await page.mouse.down();
	await page.mouse.move(260, 340);
	await page.mouse.up();
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getDetailPose()?.manual))
		.toBe(true);
});

test('late long content updates anchors and menu navigation resumes a manual pose', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU.');
	test.slow();
	await page.setViewportSize({ width: 1440, height: 1000 });
	await page.goto(path);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	await scrollSection(page, ids[1]);
	const before = await page
		.locator('#' + ids[2])
		.evaluate((e) => e.getBoundingClientRect().top + scrollY);
	await page.locator('#' + ids[1] + ' .spatial-split-content').evaluate((e) => {
		const content = document.createElement('p');
		content.textContent = 'Additional asynchronously loaded content. '.repeat(400);
		e.append(content);
	});
	await expect
		.poll(() => page.locator('#' + ids[2]).evaluate((e) => e.getBoundingClientRect().top + scrollY))
		.toBeGreaterThan(before + 500);
	expect(
		await page
			.locator('#' + ids[1] + ' .spatial-split-content')
			.evaluate((e) => e.scrollHeight <= e.clientHeight + 1)
	).toBe(true);
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	await page.evaluate(() =>
		window.dispatchEvent(
			new WheelEvent('wheel', {
				ctrlKey: true,
				deltaY: -10,
				clientX: 500,
				clientY: 300,
				cancelable: true
			})
		)
	);
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getDetailPose()?.manual))
		.toBe(true);
	await page.locator('[data-spatial-element-tab-list] [href="#' + ids[3] + '"]').click();
	await expect(page.locator('#' + ids[3])).toHaveAttribute('data-active', 'true');
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getDetailPose()?.manual))
		.toBe(false);
	await page.evaluate(() => scrollTo(0, 0));
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getDetailPose()?.activeId))
		.toBe('overview');
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getState().uiFocus))
		.toBe(0);
});

test('panel drags stay native, background right drag pans and nested wheel scrolls the document', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU.');
	test.slow();
	await page.setViewportSize({ width: 1440, height: 1000 });
	await page.goto(path);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	await scrollSection(page, ids[0]);
	await page.evaluate(() => window.__stageVisualTest!.settle(30));
	const panel = page.locator('#' + ids[0] + ' .spatial-split-content');
	const box = (await panel.boundingBox())!;
	const read = () => page.evaluate(() => window.__stageVisualTest!.getDetailPose()!);
	const start = await read();
	await page.mouse.move(box.x + 30, box.y + 35);
	await page.mouse.down();
	await page.mouse.move(150, 300, { steps: 8 });
	await page.mouse.up();
	expect((await read()).manual).toBe(false);
	expect((await read()).target).toEqual(start.target);
	const context = await panel.evaluate((e) => {
		const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
		e.dispatchEvent(event);
		return event.defaultPrevented;
	});
	expect(context).toBe(false);
	await page.mouse.move(100, 300);
	await page.mouse.down({ button: 'right' });
	await page.mouse.move(180, 340, { steps: 8 });
	const modelContext = await page.locator('.stage-webgpu-background').evaluate((e) => {
		const event = new MouseEvent('contextmenu', {
			bubbles: true,
			cancelable: true,
			clientX: 180,
			clientY: 340
		});
		e.dispatchEvent(event);
		return event.defaultPrevented;
	});
	expect(modelContext).toBe(true);
	await page.mouse.up({ button: 'right' });
	expect((await read()).manual).toBe(true);
	expect((await read()).target).not.toEqual(start.target);
	const forwarded = await panel.evaluate((e) => {
		const scroller = document.createElement('div');
		scroller.style.cssText = 'height:100px;overflow:auto';
		const child = document.createElement('div');
		child.style.height = '300px';
		scroller.append(child);
		e.append(scroller);
		const y = scrollY;
		const event = new WheelEvent('wheel', {
			bubbles: true,
			cancelable: true,
			deltaY: 3,
			deltaMode: 1
		});
		child.dispatchEvent(event);
		const result = {
			y,
			after: scrollY,
			nested: scroller.scrollTop,
			prevented: event.defaultPrevented
		};
		scroller.remove();
		return result;
	});
	expect(forwarded.prevented).toBe(true);
	expect(forwarded.nested).toBe(0);
	expect(forwarded.after - forwarded.y).toBe(48);
});
