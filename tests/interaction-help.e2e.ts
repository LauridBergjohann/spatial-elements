import { expect, test, type Page } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';
import { resolveZoomLayout } from '../packages/core/src/spatial-element/responsiveLayout';

// Exercise the same viewport gutter as desktop Chrome, including the help corner control.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'], args: process.env.SPATIAL_GPU ? ['--enable-unsafe-webgpu'] : undefined } });

const help = (page: Page) => page.locator('[data-spatial-element-help]');
const button = (page: Page) => page.getByRole('button', { name: '3D controls', exact: true });
const orientation = (page: Page) => page.evaluate(() => window.__stageVisualTest!.getMinimapOrientation()!.live);
const difference = (a: number[], b: number[]) => Math.max(...a.map((n, i) => Math.abs(n - b[i])));

async function open(page: Page) {
	await page.goto('/demo/elements/cube?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced');
	await expect(button(page)).toBeVisible();
	await expect.poll(() => page.evaluate(() => window.__stageVisualTest?.getModelRect()?.width ?? 0)).toBeGreaterThan(0);
	await page.evaluate(() => window.__stageVisualTest!.settle(100));
	return page.evaluate(() => {
		const rect = window.__stageVisualTest!.getModelRect()!;
		return { x: rect.x + rect.width * 0.6, y: rect.y + rect.height * 0.5 };
	});
}

test('corner controls preserve their gap to the sibling summary surface throughout zoom', async ({ page }) => {
	await page.setViewportSize({ width: 1916, height: 907 });
	await open(page);
	await page.mouse.move(1915, 906);
	await page.evaluate(() => window.__stageVisualTest!.settle(30));
	const measure = async () => {
		const control = (await button(page).boundingBox())!;
		const surface = await page.locator('.spatial-element-panel').evaluate(node =>
			window.__stageVisualTest!.getPanelRect(node as HTMLElement)!);
		return { x: surface.x - control.x - control.width, y: control.y - surface.y };
	};
	const initial = await measure();
	for (const zoom of [0.1, 0.2, 0.3, 0.4, 0.5, 0.3, 0]) {
		await page.evaluate(zoom => window.__stageVisualTest!.setView({ zoom }), zoom);
		if ((await page.evaluate(() => window.__stageVisualTest!.getState())).uiOpacity <= 0.01) continue;
		const gap = await measure();
		expect(Math.abs(gap.x - initial.x)).toBeLessThan(1);
		expect(Math.abs(gap.y - initial.y)).toBeLessThan(1);
	}
});

test('help opens only on request, including after reload', async ({ page }, info) => {
	const point = await open(page);
	const rect = (await button(page).boundingBox())!;
	expect(rect.width).toBeCloseTo(40, 0); expect(rect.height).toBeCloseTo(40, 0);
	const surface = await button(page).locator('xpath=ancestor::*[@data-stage-panel-css-surface]').boundingBox();
	expect(surface?.width).toBeCloseTo(40, 0); expect(surface?.height).toBeCloseTo(40, 0);
	expect(await button(page).innerText()).toBe('');
	await page.mouse.move(point.x, point.y);
	await page.waitForTimeout(900);
	await expect(help(page)).not.toBeVisible();
	await button(page).click();
	await expect(help(page)).toBeVisible();
	await expect(help(page)).toContainText('Explore in 3D');
	await expect(help(page)).toContainText('Drag with the left mouse button');
	await expect(help(page).locator('.navigation-hint')).toHaveText('Alternatively, use a SpaceMouse to navigate.');
	const spaceMouse = help(page).getByRole('link', { name: 'SpaceMouse', exact: true });
	await expect(spaceMouse).toHaveAttribute('href', 'https://3dconnexion.com/');
	await expect(spaceMouse).toHaveAttribute('rel', 'noopener noreferrer');
	expect(await help(page).locator('dt').allTextContents()).toEqual(['Rotate', 'Zoom', 'Pan']);
	await expect(help(page).locator('svg[data-input="mouse"]')).toHaveCount(3);
	expect((await help(page).locator('dd').first().boundingBox())!.height).toBe(1);
	expect(await help(page).evaluate(node => node.contains(document.activeElement))).toBe(false);
	await page.mouse.move(1, 1); await page.waitForTimeout(100);
	await page.mouse.move(point.x, point.y); await page.waitForTimeout(400);
	await expect(help(page)).toBeVisible();
	const popup = (await help(page).boundingBox())!;
	expect(Math.abs(popup.x + popup.width - rect.x - rect.width)).toBeLessThan(5);
	await page.mouse.move(popup.x + 30, popup.y + 60);
	await expect(help(page)).toBeVisible();
	await page.screenshot({ path: info.outputPath('desktop-help.png') });
	await page.mouse.move(1, 1);
	await page.waitForTimeout(100);
	await expect(help(page)).toBeVisible();
	await page.getByRole('button', { name: 'Close help' }).click();
	await expect(help(page)).not.toBeVisible();
	await page.mouse.move(1, 1); await page.mouse.move(point.x, point.y);
	await page.waitForTimeout(1000);
	await expect(help(page)).not.toBeVisible();
	await button(page).focus(); await page.keyboard.press('Enter');
	await expect(page.getByRole('button', { name: 'Close help' })).toBeFocused();
	await page.mouse.move(1, 1); await page.waitForTimeout(500);
	await expect(help(page)).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(button(page)).toBeFocused();
	await page.reload();
	await expect(button(page)).toBeVisible();
	await page.mouse.move(point.x, point.y);
	await page.waitForTimeout(1000);
	await expect(help(page)).not.toBeVisible();
	await button(page).click();
	await expect(help(page)).toBeVisible();
});

test('detail mouse movement leaves the camera still before and after dragging', async ({ page }) => {
	const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
	const point = await open(page);
	const before = await orientation(page);
	await page.mouse.move(point.x, point.y);
	await page.evaluate(() => window.__stageVisualTest!.settle(120));
	expect(difference(before, await orientation(page))).toBeLessThan(0.00001);
	await expect(help(page)).not.toBeVisible();
	await expect.poll(async () => {
		const passes = await page.evaluate(() => window.__stageVisualTest!.getVisibilityStats().stageModelRenderPasses);
		await page.waitForTimeout(1000);
		return (await page.evaluate(() => window.__stageVisualTest!.getVisibilityStats().stageModelRenderPasses)) - passes;
	}).toBe(0);
	const idle = await page.evaluate(() => window.__stageVisualTest!.getVisibilityStats().stageModelRenderPasses);
	await page.waitForTimeout(350);
	expect(await page.evaluate(() => window.__stageVisualTest!.getVisibilityStats().stageModelRenderPasses)).toBe(idle);
	await page.mouse.down();
	expect(difference(before, await orientation(page))).toBeLessThan(0.001);
	await page.mouse.move(point.x + 70, point.y + 25, { steps: 12 }); await page.mouse.up();
	await expect(help(page)).not.toBeVisible();
	// Isolate pointer movement from the tail of OrbitControls' drag damping.
	// The stage advances at most 120 frames per call.
	await page.evaluate(async () => {
		await window.__stageVisualTest!.settle(120);
		await window.__stageVisualTest!.settle(80);
	});
	const learned = await orientation(page);
	await page.mouse.move(1, 1); await page.mouse.move(point.x, point.y);
	await page.evaluate(() => window.__stageVisualTest!.settle(120));
	expect(difference(before, learned)).toBeGreaterThan(0.001);
	expect(difference(learned, await orientation(page))).toBeLessThan(0.00001);
	await page.goto('/demo/elements/torus-knot?stage-test=1');
	await expect(button(page)).toBeVisible();
	expect(await page.evaluate(() => sessionStorage.getItem('spatial-elements:interaction-guidance:v1'))).toBeNull();
	expect(errors).toEqual([]);
});

test('a quick wheel gesture skips the introduction and help remains usable in close-up', async ({ page }) => {
	const point = await open(page);
	await page.mouse.move(point.x, point.y); await page.keyboard.down('Control');
	await page.mouse.wheel(0, -220);
	await page.keyboard.up('Control');
	await page.waitForTimeout(850);
	await expect(help(page)).not.toBeVisible();
	await page.evaluate(() => window.__stageVisualTest!.setView({ zoom: 0.9 }));
	await expect(button(page)).toBeVisible();
	await button(page).click();
	await expect(help(page)).toBeVisible();
	expect(await help(page).evaluate(node => node.closest('[aria-hidden="true"]') !== null)).toBe(false);
});

test('help cleans up without errors on repeated client-side detail navigation', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', error => errors.push(error.message));
	await page.goto('/demo/categories/list?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced');
	for (const showHelp of [false, true, false, true]) {
		await page.locator('[data-catalog-card][data-spatial-element-id="cube"]').click();
		await expect(page).toHaveURL(/elements\/cube/);
		await expect(page.locator('[data-catalog-transition]')).toHaveCount(0);
		await expect(button(page)).toBeVisible();
		await expect(help(page)).toHaveCount(1);
		if (showHelp) {
			await button(page).press('Enter');
			await expect(page.getByRole('button', { name: 'Close help' })).toBeFocused();
		}
		// Navigate without first clicking outside or explicitly closing the focused popover.
		await page.goBack();
		await expect(page).toHaveURL(/categories\/list/);
		await expect(help(page)).toHaveCount(0);
		await expect(page.locator('[data-catalog-transition]')).toHaveCount(0);
		expect(errors).toEqual([]);
	}
});

test('reduced motion disables the introductory orbit', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	const point = await open(page);
	const before = await orientation(page);
	await page.mouse.move(point.x, point.y);
	await page.evaluate(() => window.__stageVisualTest!.settle(120));
	expect(difference(before, await orientation(page))).toBeLessThan(0.00001);
});

test('help surfaces match their DOM in each zoom frame and stay clear of the scrollbar', async ({ page }, info) => {
	await open(page);
	// Force a real gutter even on platforms that normally use overlay scrollbars.
	await page.addStyleTag({ content: 'html { overflow-y: scroll !important; } ::-webkit-scrollbar { width: 18px; height: 18px; }' });
	await page.mouse.move(1, 899);
	await button(page).click();
	await expect(help(page)).toBeVisible();
	await page.mouse.move(1, 899);
	for (const width of [1440, 1280, 430]) {
		await page.setViewportSize({ width, height: 900 });
		await page.evaluate(() => window.__stageVisualTest!.settle(40));
		const metrics = await page.evaluate(async () => {
			const api = window.__stageVisualTest!;
			const frame = document.querySelector<HTMLElement>('[data-spatial-control="3D controls"] .spatial-icon-panel')!;
			const control = document.querySelector<HTMLElement>('.spatial-icon-button[aria-label="3D controls"]')!;
			const spaceMouseFrame = document.querySelector<HTMLElement>('[data-spatial-control*="spacemouse" i] .spatial-icon-panel')!;
			const spaceMouseControl = document.querySelector<HTMLElement>('.spatial-icon-button[aria-label*="spacemouse" i]')!;
			const popup = document.querySelector<HTMLElement>('[data-spatial-element-help]')!;
			const popupFrame = popup.querySelector<HTMLElement>('[data-stage-panel-native-content]')!;
			let maxError = 0, minRightInset = Infinity, minTopInset = Infinity;
			let finalInset = 0;
			for (const step of [...Array.from({ length: 41 }, (_, i) => i), ...Array.from({ length: 41 }, (_, i) => 40 - i)]) {
				// Inspect the first submitted frame at every pose, before anything can catch up.
				await api.setView({ zoom: step / 40 }, 1);
				for (const [element, surfaceFrame] of [[control, frame], [spaceMouseControl, spaceMouseFrame], [popup, popupFrame]]) {
					const dom = element.getBoundingClientRect(), gpu = api.getPanelRect(surfaceFrame);
					if (!gpu) throw new Error('Visible help surface is missing');
					for (const key of ['x', 'y', 'width', 'height'] as const) maxError = Math.max(maxError, Math.abs(dom[key] - gpu[key]));
				}
				const rect = control.getBoundingClientRect();
				const inset = document.documentElement.clientWidth - rect.right;
				minRightInset = Math.min(minRightInset, inset);
				minTopInset = Math.min(minTopInset, rect.top);
				if (step === 40) {
					// The DOM projection above is checked on frame one. Measure the endpoint after damping.
					await api.settle(40);
					finalInset = document.documentElement.clientWidth - control.getBoundingClientRect().right;
				}
			}
			return { maxError, minRightInset, minTopInset, finalInset, extraControlWidth: spaceMouseControl.getBoundingClientRect().width + 8, gutter: innerWidth - document.documentElement.clientWidth };
		});
		expect(metrics.gutter).toBeGreaterThan(0);
		expect(metrics.maxError).toBeLessThan(0.6);
		const zoom = resolveZoomLayout({ width, height: 900, scrollbarWidth: metrics.gutter });
		expect(metrics.minRightInset).toBeGreaterThanOrEqual(zoom.base.available.width - zoom.controls.help.x - zoom.controls.help.width - 0.5);
		expect(metrics.minTopInset).toBeGreaterThanOrEqual(zoom.controls.help.y - 0.5);
		// The optional SpaceMouse button adds one 40px control and its 8px gap.
		expect(metrics.finalInset).toBeCloseTo(zoom.base.available.width - zoom.controls.help.x - zoom.controls.help.width + metrics.extraControlWidth, 0);
		await page.evaluate(() => window.__stageVisualTest!.setView({ zoom: 0.5 }, 1));
		await page.screenshot({ path: info.outputPath(`aligned-help-${width}.png`) });
	}
});

test.describe('touch help', () => {
	test.use({ hasTouch: true, isMobile: true, viewport: { width: 430, height: 900 } });
	test('help stays manual, the card stays in the viewport, and the first drag works', async ({ page }, info) => {
		await page.addInitScript(() => Object.defineProperty(navigator, 'userAgentData', { value: { platform: 'Android', mobile: true } }));
		const point = await open(page);
		await expect(page.locator('[data-spatial-element-touch-hint]')).toHaveCount(0);
		await expect(help(page)).not.toBeVisible();
		await button(page).tap();
		await expect(button(page)).not.toHaveAttribute('data-mouse-hover');
		await expect(help(page)).toContainText('Drag with one finger');
		await expect(help(page).locator('.navigation-hint')).toHaveText('Touch outside the model to scroll the page.');
		await expect(help(page).getByRole('link', { name: 'SpaceMouse' })).toHaveCount(0);
		await expect(help(page).locator('svg[data-input="touch"]')).toHaveCount(3);
		const rect = (await help(page).boundingBox())!;
		expect(rect.x).toBeGreaterThanOrEqual(15); expect(rect.x + rect.width).toBeLessThanOrEqual(415);
		expect(rect.y).toBeGreaterThanOrEqual(15); expect(rect.y + rect.height).toBeLessThanOrEqual(885);
		await page.screenshot({ path: info.outputPath('mobile-help.png') });
		await page.getByRole('button', { name: 'Close help' }).tap();
		const before = await orientation(page);
		const cdp = await page.context().newCDPSession(page);
		await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...point, id: 1 }] });
		for (let i = 1; i <= 10; i++) {
			await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: point.x + i * 5, y: point.y + i * 2, id: 1 }] });
			await page.waitForTimeout(20);
		}
		await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
		await expect.poll(async () => difference(before, await orientation(page))).toBeGreaterThan(0.02);
		await expect(page.locator('[data-spatial-element-touch-hint]')).toHaveCount(0);
		await button(page).tap(); await expect(help(page)).toBeVisible();
		await page.reload(); await expect(button(page)).toBeVisible();
		await expect(page.locator('[data-spatial-element-touch-hint]')).toHaveCount(0);
	});
});
