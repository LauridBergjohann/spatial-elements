import { expect, test } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

test('a touch next to a narrow screwdriver rotates it while mouse proximity leaves it still', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU);
	test.slow();
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/showcase/workbench/ph-kreuzschlitz/?stage-test=1');
	await page.waitForFunction(() =>
		window.__stageVisualTest?.getCatalogPresentation()?.representations.hero === 'high'
	);
	const pose = () => page.evaluate(() => window.__stageVisualTest!.getDetailPose()!);
	const point = await page.evaluate(() => {
		const rect = window.__stageVisualTest!.getModelRect()!;
		return { x: rect.x + rect.width * 0.5, y: rect.y + rect.height * 0.5 + 60 };
	});
	const initial = await pose();
	await page.mouse.move(point.x, point.y);
	await page.evaluate(() => window.__stageVisualTest!.settle(12));
	const hovered = await pose();
	for (const axis of [0, 1, 2]) expect(hovered.position[axis]).toBeCloseTo(initial.position[axis], 6);

	const cdp = await page.context().newCDPSession(page);
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, ...point }] });
	for (let i = 1; i <= 5; i++) {
		await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove',
			touchPoints: [{ id: 1, x: point.x + i * 6, y: point.y - i * 12 }] });
	}
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	await expect.poll(async () => (await pose()).manual).toBe(true);
	expect((await pose()).position).not.toEqual(hovered.position);
	expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('a background touch swipe keeps browser release momentum instead of manually scrolling', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width: 1440, height: 1000 });
	await page.goto('/showcase/playground/brick-police-maxi/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	await page.evaluate(() => window.__stageVisualTest!.settle(30));
	const point = await page.evaluate(() => {
		const bounds = window.__stageVisualTest!.getModelRect()!;
		for (let y = innerHeight - 200; y >= 450; y -= 50) for (let x = 180; x < innerWidth - 500; x += 50) {
			if (x > bounds.x - 20 && x < bounds.x + bounds.width + 20 && y > bounds.y - 20 && y < bounds.y + bounds.height + 20) continue;
			const target = document.elementFromPoint(x, y);
			if (target instanceof HTMLCanvasElement) return { x, y };
		}
		throw new Error('No empty part of the 3D canvas is available for the gesture.');
	});
	await page.evaluate(() => {
		const record = (window as any).nativeTouch = { release: -1, cancelled: 0, prevented: 0 };
		window.addEventListener('pointercancel', () => record.cancelled++);
		window.addEventListener('touchstart', event => { if (event.defaultPrevented) record.prevented++; });
		window.addEventListener('touchend', () => { record.release = scrollY; });
	});
	const cdp = await page.context().newCDPSession(page);
	await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
	const time = Date.now() / 1000;
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', timestamp: time, touchPoints: [{ id: 1, ...point }] });
	for (let i = 1; i <= 8; i++) {
		await cdp.send('Input.dispatchTouchEvent', {
			type: 'touchMove', timestamp: time + i * 0.016, touchPoints: [{ id: 1, x: point.x, y: point.y - i * 25 }]
		});
		await page.waitForTimeout(16);
	}
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', timestamp: time + 0.144, touchPoints: [] });
	await expect.poll(() => page.evaluate(() => (window as any).nativeTouch.release)).toBeGreaterThan(0);
	await expect.poll(() => page.evaluate(() => scrollY - (window as any).nativeTouch.release)).toBeGreaterThan(20);
	const state = await page.evaluate(() => ({ ...(window as any).nativeTouch, manual: window.__stageVisualTest!.getDetailPose()?.manual }));
	expect(state.cancelled).toBeGreaterThan(0); // browser, not the model gesture, owns panning
	expect(state.prevented).toBe(0);
	expect(state.manual).toBe(false);
});
