import { expect, test } from '@playwright/test';

for (const viewport of [
	{ width: 1440, height: 900 },
	{ width: 390, height: 844 }
]) {
	for (const colorScheme of ['light', 'dark'] as const) {
		test(`spatial hero scroll, centering and reversal ${viewport.width} ${colorScheme}`, async ({
			page
		}, info) => {
			await page.setViewportSize(viewport);
			await page.emulateMedia({ colorScheme });
			await page.addInitScript(
				(mode) => sessionStorage.setItem('spatial-elements-theme', mode),
				colorScheme
			);
			if (!process.env.SPATIAL_GPU)
				await page.addInitScript(() =>
					Object.defineProperty(navigator, 'gpu', { value: undefined })
				);
			const errors: string[] = [];
			page.on('pageerror', (error) => errors.push(error.message));
			await page.goto('/showcase/playground/?stage-test=1');
			const hero = page.locator('[data-spatial-hero]');
			await expect(hero).toHaveAttribute('data-ready', process.env.SPATIAL_GPU ? 'true' : 'false', {
				timeout: 90_000
			});
			await expect(page.locator('h1')).toHaveCount(1);
			await expect(page.locator('.ps-page-frame > .breadcrumbs')).toBeVisible();
			await expect(hero).toHaveAttribute('data-overlay-tone', 'auto');
			await expect(page.locator('h1')).toHaveCSS(
				'color',
				colorScheme === 'light' ? 'rgb(20, 20, 20)' : 'rgb(229, 229, 230)'
			);
			await page.locator('h1').evaluate((node) => {
				(window as any).__heroTitle = node;
			});
			const range = viewport.height - 66;
			// A non-overlay scrollbar occupies part of the window on Windows.
			const contentWidth = await page.evaluate(() => document.documentElement.clientWidth);
			for (const progress of [0, 0.25, 0.5, 0.75, 1]) {
				const scroll = Math.round(range * progress);
				await page.evaluate((y) => window.scrollTo(0, y), scroll);
				await expect(hero).toHaveAttribute('data-progress', (scroll / range).toFixed(3));
				await expect.poll(async () => (await hero.boundingBox())!.y).toBeCloseTo(0, 0);
				const bounds = (await hero.boundingBox())!;
				expect(bounds.height).toBeCloseTo(viewport.height - scroll, 0);
				const title = (await page.locator('h1').boundingBox())!;
				expect(bounds.width).toBe(contentWidth);
				expect(title.x + title.width / 2).toBeCloseTo(contentWidth / 2, 0);
				expect(title.y).toBeGreaterThanOrEqual(0);
				expect(title.y + title.height).toBeLessThanOrEqual(bounds.height);
				expect(
					await page.locator('h1').evaluate((node) => node === (window as any).__heroTitle)
				).toBe(true);
				await page.screenshot({
					path: info.outputPath(`${viewport.width}-${colorScheme}-${progress * 100}.png`)
				});
			}
			await expect(page.locator('[data-spatial-shell-menu]')).not.toBeInViewport();
			await expect(page.locator('h1')).toHaveCSS('user-select', 'none');
			await expect(hero).toHaveCSS('position', 'fixed');
			await expect(hero).toHaveCSS('transform', 'none');
			if (process.env.SPATIAL_GPU) {
				const before = await page.evaluate(
					() => window.__stageVisualTest!.getVisibilityStats().hero!
				);
				await page.waitForTimeout(600);
				const after = await page.evaluate(
					() => window.__stageVisualTest!.getVisibilityStats().hero!
				);
				expect(after.renderPasses).toBe(before.renderPasses);
				expect(after.bufferWidth).toBe(contentWidth);
				expect(after.bufferHeight).toBe(viewport.height);
			}
			await page.mouse.click(colorScheme === 'light' ? 16 : viewport.width / 2, 40);
			await expect(hero).toHaveAttribute('data-progress', '0.000');
			await expect(page.locator('h1')).toHaveCSS('user-select', 'text');
			await page.setViewportSize({ width: viewport.height, height: viewport.width });
			await expect.poll(async () => (await hero.boundingBox())!.height).toBe(viewport.width);
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
				true
			);
			expect(errors).toEqual([]);
		});
	}
}

test('hero fallback has native navigation, history, restoration and reduced motion', async ({
	page
}) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.setViewportSize({ width: 390, height: 844 });
	const engine: string[] = [];
	page.on('request', (request) => {
		if (/StageExperience|three_webgpu/.test(request.url())) engine.push(request.url());
	});
	await page.goto('/showcase/playground/');
	const title = page.locator('h1'),
		hero = page.locator('[data-spatial-hero]');
	await expect(hero).toHaveAttribute('data-ready', 'false');
	await expect
		.poll(() =>
			page
				.locator('[data-spatial-hero] img')
				.evaluate((image) => (image as HTMLImageElement).naturalWidth)
		)
		.toBeGreaterThan(0);
	// The static heading is visible before hydration has applied the reduced-motion size.
	await expect(title).toHaveCSS('font-size', '28px');
	const font = await title.evaluate((node) => getComputedStyle(node).fontSize);
	await expect(
		page.locator('[data-spatial-hero]').getByRole('link', { name: 'Small Police Pickup Truck', exact: true })
	).toHaveCount(0);
	await page.evaluate(() => scrollTo(0, innerHeight - 66));
	await expect(hero).toHaveAttribute('data-progress', '1.000');
	expect(await title.evaluate((node) => getComputedStyle(node).fontSize)).toBe(font);
	await page.getByRole('link', { name: 'Small Police Pickup Truck', exact: true }).click();
	await expect(page).toHaveURL(/brick-police-micro/);
	await page.goBack();
	await expect(hero).toHaveAttribute('data-progress', '1.000');
	await page.getByRole('button', { name: 'Back to top' }).press('Enter');
	await expect(hero).toHaveAttribute('data-progress', '0.000');
	expect(engine).toEqual([]);
});

test('hero scan replays once, respects focus, cancels and returns to idle', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/showcase/playground/?stage-test=1');
	const hero = page.locator('[data-spatial-hero]');
	const button = hero.getByRole('button', { name: 'Highlight interactive models' });
	const stats = () => page.evaluate(() => window.__stageVisualTest!.getVisibilityStats().hero!);
	await expect(button).toBeVisible({ timeout: 60000 });
	await expect.poll(async () => (await stats()).highlight.starts).toBe(1);
	await expect.poll(async () => (await stats()).highlight.active).toBe(false);
	const idle = await stats();
	expect(idle.outline.captures).toBe(6);
	await page.waitForTimeout(300);
	expect((await stats()).renderPasses).toBe(idle.renderPasses);
	await expect(hero.locator('h1')).toHaveCSS('text-shadow', 'none');
	await expect(button.locator('svg.lucide-scan-search')).toHaveCount(1);
	expect((await button.boundingBox())!.x).toBeLessThan(80);
	const surface = await button.evaluate((node) => {
		const style = getComputedStyle(node);
		return { background: style.backgroundColor, shadow: style.boxShadow };
	});
	expect(surface.background).not.toBe('rgba(0, 0, 0, 0)');
	expect(surface.shadow).not.toBe('none');
	await expect(hero.locator('.scroll')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
	await button.hover();
	await expect(page.getByRole('tooltip')).toHaveText('Highlight interactive models');
	await button.click();
	await page.keyboard.press('Space');
	await page.keyboard.press('Enter');
	await expect.poll(async () => (await stats()).highlight.starts).toBe(4);
	expect((await stats()).motion).toEqual(idle.motion);
	expect(await page.evaluate(() => window.scrollY)).toBe(0);
	await expect.poll(async () => (await stats()).highlight.active).toBe(false);
	expect((await stats()).outline.captures).toBe(idle.outline.captures);
	const link = hero.locator('[data-hero-link="0"]');
	await link.focus();
	await expect.poll(async () => (await stats()).focused).toBe(0);
	await button.evaluate((el) => (el as HTMLButtonElement).click());
	await expect.poll(async () => (await stats()).highlight.visible).toBe(5);
	await page.evaluate(() => scrollTo(0, 100));
	await expect.poll(async () => (await stats()).highlight.active).toBe(false);
	await page.evaluate(() => scrollTo(0, 400));
	await expect(hero.locator('.scan')).toBeHidden();
	await expect(hero.locator('.scan')).toHaveAttribute('inert', '');
	await page.evaluate(() => scrollTo(0, 0));
	await expect(button).toBeVisible();
	await page.waitForTimeout(700);
	expect((await stats()).highlight.starts).toBe(5);
});

test('manual scan stays static with reduced motion and yields to hover', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/showcase/playground/?stage-test=1');
	const hero = page.locator('[data-spatial-hero]');
	const stats = () => page.evaluate(() => window.__stageVisualTest!.getVisibilityStats().hero!);
	await expect(hero.locator('.scan')).toBeVisible({ timeout: 60000 });
	await page.waitForTimeout(650);
	expect((await stats()).highlight.starts).toBe(0);
	const anchor = (await hero.locator('[data-hero-link="0"]').boundingBox())!;
	await page.mouse.move(anchor.x, anchor.y + 55);
	await expect.poll(async () => (await stats()).hovered).toBe(0);
	await hero.locator('.scan').evaluate((el) => (el as HTMLButtonElement).click());
	await expect.poll(async () => (await stats()).highlight.visible).toBe(5);
	const still = await stats();
	await page.waitForTimeout(200);
	expect((await stats()).renderPasses).toBe(still.renderPasses);
	await expect.poll(async () => (await stats()).highlight.active).toBe(false);
	expect((await stats()).hovered).toBe(0);
});

test.describe('touch hero', () => {
	test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
	test('touch turns even over empty space, preserves vertical scrolling and supports a pinch', async ({
		page
	}) => {
		test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
		await page.goto('/showcase/playground/?stage-test=1');
		const hero = page.locator('[data-spatial-hero]');
		await expect(hero).toHaveAttribute('data-ready', 'true', { timeout: 60000 });
		const stats = () => page.evaluate(() => window.__stageVisualTest!.getVisibilityStats().hero!);
		const cdp = await page.context().newCDPSession(page);
		const gesture = async (
			x: number,
			y: number,
			dx: number,
			dy: number,
			pinch = false,
			hold = false
		) => {
			// A stalled GPU worker must not convert a simulated flick into
			// a long hold by delaying delivery of the final CDP command.
			const start = Date.now() / 1000;
			for (let i = 0; i <= 10; i++) {
				await cdp.send('Input.dispatchTouchEvent', {
					type: i ? 'touchMove' : 'touchStart',
					timestamp: start + i * 0.017,
					touchPoints: (pinch ? [-1, 1] : [0]).map((sign, id) => ({
						id,
						x: x + (dx * i) / 10 + sign * (34 + i * 4),
						y: y + (dy * i) / 10
					}))
				});
				await page.waitForTimeout(17);
			}
			if (hold) await page.waitForTimeout(110);
			await cdp.send('Input.dispatchTouchEvent', {
				type: 'touchEnd',
				touchPoints: [],
				timestamp: start + (hold ? 0.3 : 0.187)
			});
		};
		const baseline = (await stats()).orbit;
		await gesture(190, 510, 100, -15, false, true);
		await expect
			.poll(async () => (await stats()).orbit.yaw)
			.toBeCloseTo((-100 * Math.PI * 2) / 844, 1);
		await gesture(82, 465, 120, -28);
		// The second gesture is released in motion, so it travels past the direct 220px drag.
		await expect.poll(async () => (await stats()).orbit.yaw).toBeLessThan(-1.7);
		await gesture(180, 445, 20, 10, true);
		await expect.poll(async () => (await stats()).orbit.distance).toBeCloseTo(34 / 74, 1);
		expect(await page.evaluate(() => scrollY)).toBe(0);
		await page.evaluate(() => {
			document.addEventListener(
				'scrollend',
				() => (document.documentElement.dataset.swipeEnded = ''),
				{ once: true }
			);
		});
		await gesture(195, 570, 5, -210);
		await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
		await expect(page.locator('html')).toHaveAttribute('data-swipe-ended', '');
		await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
		await expect(hero).toHaveAttribute('data-progress', '1.000');
		await expect.poll(async () => (await stats()).orbit).toEqual(baseline);
		await page.evaluate(() => scrollTo(0, 0));
		await expect(hero).toHaveAttribute('data-progress', '0.000');
		expect((await stats()).orbit).toEqual(baseline);
	});
	test('a tap on Scan replays the hint while a product tap opens its detail', async ({ page }) => {
		test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
		await page.goto('/showcase/exclusive/?stage-test=1');
		const hero = page.locator('[data-spatial-hero]');
		const scan = hero.locator('.scan');
		await expect(scan).toBeVisible({ timeout: 60000 });
		const stats = () => page.evaluate(() => window.__stageVisualTest!.getVisibilityStats().hero!);
		await expect.poll(async () => (await stats()).highlight.starts).toBe(1);
		await scan.tap();
		await expect.poll(async () => (await stats()).highlight.starts).toBe(2);
		expect(await page.evaluate(() => scrollY)).toBe(0);
		await expect(scan).toHaveCSS('touch-action', 'pan-y');
		const watch = (await hero.locator('[data-hero-link="0"]').boundingBox())!;
		await page.touchscreen.tap(watch.x, watch.y + 75);
		await expect(page).toHaveURL(/exclusive\/chronograph\//);
	});
});

test('hero follows a stationary pointer on reveal, eases re-entry and hides the surface below', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/showcase/consumer/?stage-test=1');
	const hero = page.locator('[data-spatial-hero]');
	await expect(hero).toHaveAttribute('data-ready', 'true', { timeout: 60000 });
	const stats = () => page.evaluate(() => window.__stageVisualTest!.getVisibilityStats().hero!);
	await page.mouse.move(1320, 360);
	await expect.poll(async () => (await stats()).motion[0]).toBeGreaterThan(1.4);
	await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
	await expect(hero).toHaveAttribute('data-progress', '1.000');
	await page.mouse.move(90, 360);
	await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
	await expect.poll(async () => (await stats()).motion[0]).toBeLessThan(-1.4);
	await page.mouse.move(90, 795);
	await page.mouse.move(1330, 795);
	await page.mouse.move(1330, 360);
	expect((await stats()).motion[0]).toBeLessThan(0);
	await expect.poll(async () => (await stats()).motion[0]).toBeGreaterThan(1.4);
	await page.mouse.down();
	await page.mouse.move(1330, 135, { steps: 6 });
	await page.waitForTimeout(130);
	await page.mouse.up();
	await expect.poll(async () => (await stats()).orbit.pitch).toBeCloseTo(-Math.PI / 2, 2);
	expect((await stats()).support).toBe(0);
});

test('hero geometry shows the model tooltip, respects gestures and moves in both directions', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/showcase/playground/?stage-test=1');
	const hero = page.locator('[data-spatial-hero]');
	await expect(hero).toHaveAttribute('data-ready', 'true', { timeout: 90_000 });
	const canvas = hero.locator('canvas');
	const stats = () => page.evaluate(() => window.__stageVisualTest!.getVisibilityStats().hero!);
	const anchor = (await hero.locator('[data-hero-link="0"]').boundingBox())!;
	const point = { x: anchor.x, y: anchor.y + 55 };
	await page.mouse.move(point.x, point.y);
	await expect(page.getByRole('tooltip')).toHaveText('Small Police Pickup Truck');
	expect((await stats()).outline.captures).toBeGreaterThan(0);
	expect((await stats()).motion[0]).toBeLessThan(0);
	// On a busy GPU the camera can still be damping between two Playwright
	// commands. Compare the exact pose at pointerleave with the later pose.
	await canvas.evaluate((node) => {
		node.addEventListener(
			'pointerleave',
			() => {
				(window as any).leavePose = window.__stageVisualTest!.getVisibilityStats().hero!.motion;
			},
			{ capture: true, once: true }
		);
	});
	await page.mouse.move(30, 10);
	const leavePose = await page.evaluate(() => (window as any).leavePose);
	expect(leavePose[0]).toBeLessThan(0);
	await page.waitForTimeout(600);
	expect((await stats()).motion).toEqual(leavePose);
	await expect(page.getByRole('tooltip')).toHaveCount(0);
	await expect.poll(async () => (await stats()).hovered).toBeUndefined();
	await page.evaluate(() => {
		const seen = new Set<string>();
		(window as any).heroFlights = seen;
		const sample = () => {
			const capture = window.__stageVisualTest?.getSpatialCapture();
			const direction = document.querySelector<HTMLElement>('.stage')?.dataset.catalogDirection;
			if (direction && capture?.frames && capture.progress > 0 && capture.progress < 1)
				seen.add(direction);
			if (seen.size < 2) requestAnimationFrame(sample);
		};
		sample();
	});
	const flightEnded = async (direction: string) => {
		await expect
			.poll(() => page.evaluate((key) => (window as any).heroFlights.has(key), direction))
			.toBe(true);
		await expect(page.locator('[data-catalog-transition]')).toHaveCount(0);
		expect(await page.evaluate(() => window.__stageVisualTest!.getSpatialCapture())).toBeNull();
	};
	await page.mouse.move(point!.x, point!.y);
	await page.mouse.down();
	await page.mouse.move(point!.x + 25, point!.y + 25);
	await page.mouse.move(point!.x, point!.y);
	await page.mouse.up();
	await expect(page).toHaveURL(/playground\/\?/);
	await canvas.dispatchEvent('pointerdown', {
		pointerType: 'touch',
		clientX: point!.x,
		clientY: point!.y
	});
	await canvas.dispatchEvent('pointercancel', { pointerType: 'touch' });
	await canvas.dispatchEvent('click', { clientX: point!.x, clientY: point!.y });
	await expect(page).toHaveURL(/playground\/\?/);
	const startsBeforeNavigation = (await stats()).highlight.starts;
	const home = { yaw: 0, pitch: 0, distance: 1, x: 0, y: 0 };
	await page.mouse.down();
	await page.mouse.move(point.x + 82, point.y + 24, { steps: 8 });
	await page.mouse.up();
	await page.keyboard.down('Control');
	await page.mouse.wheel(0, -350);
	await page.keyboard.up('Control');
	await expect.poll(async () => (await stats()).orbit.distance).toBeLessThan(0.85);
	await page.mouse.down({ button: 'right' });
	await page.mouse.move(point.x + 147, point.y, { steps: 5 });
	await page.mouse.up({ button: 'right' });
	await expect.poll(async () => (await stats()).orbit.x).toBeLessThan(-0.03);
	expect((await stats()).orbit.yaw).toBeLessThan(-0.1);
	expect(await page.evaluate(() => scrollY)).toBe(0);
	// Use the projected link after orbit and dolly, not the original screenshot position.
	await page.waitForTimeout(400);
	const moved = (await hero.locator('[data-hero-link="0"]').boundingBox())!;
	await page.mouse.click(moved.x, moved.y + 66);
	await expect(page).toHaveURL(/brick-police-micro/);
	await expect(hero).toHaveCount(0);
	await flightEnded('forward');
	// Assembly controls are intentionally hidden until their content section is active.
	// Verify the detail's complete 3D sequence is ready before leaving the hero journey.
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest?.getSequence()?.effective?.ready), {
			timeout: 60_000
		})
		.toBe(true);
	await page.goBack();
	await expect(hero).toHaveAttribute('data-ready', 'true', { timeout: 90_000 });
	await flightEnded('return');
	await expect(hero.locator('h1')).toHaveCSS('outline-style', 'none');
	expect((await stats()).renderPasses).toBeGreaterThan(2);
	const returned = await stats();
	expect(returned.orbit).toEqual(home);
	expect(returned.highlight.pending).toBe(false);
	expect(returned.highlight.active).toBe(false);
	expect(returned.highlight.starts).toBe(startsBeforeNavigation);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.waitForTimeout(500);
	// Feed gradual orientation changes through the same filter as a physical phone.
	await page.evaluate(async () => {
		for (let gamma = 0; gamma <= 18; gamma += 2) {
			window.dispatchEvent(
				new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 40, gamma })
			);
			await new Promise((resolve) => setTimeout(resolve, 40));
		}
	});
	await expect.poll(async () => Math.abs((await stats()).motion[0])).toBeGreaterThan(0.1);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await expect.poll(async () => (await stats()).motion).toEqual([0, 0]);
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	const cdp = await page.context().newCDPSession(page);
	await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
	await cdp.send('Input.dispatchTouchEvent', {
		type: 'touchStart',
		touchPoints: [{ x: 195, y: 600 }]
	});
	for (let y = 560; y >= 300; y -= 40) {
		await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 195, y }] });
		await page.waitForTimeout(20);
	}
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
	await expect(page).toHaveURL(/playground\/\?/);
	expect(errors).toEqual([]);
});

test('history completes a partial assembly on its way back to a grid card', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/showcase/playground/?stage-test=1');
	const card = page.locator('[data-catalog-card][data-spatial-element-id="brick-police-micro"]');
	const stage = page.locator('.stage');
	await page.locator('[data-spatial-hero][data-ready=true]').waitFor({ timeout: 60000 });
	await card.evaluate((el) => scrollBy(0, el.getBoundingClientRect().top - 135));
	await expect(card).toHaveAttribute('data-catalog-model-ready', '', { timeout: 60000 });
	await card.locator('a.primary-link').click();
	await expect(page).toHaveURL(/brick-police-micro/);
	await expect(stage).not.toHaveAttribute('data-catalog-transition');
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest?.getSequence()?.effective?.ready))
		.toBe(true);
	await page
		.locator('#assembly-instructions')
		.evaluate((el) => scrollBy(0, el.getBoundingClientRect().top - 190));
	await expect(page.locator('[data-spatial-element-dock-active]')).toBeAttached();
	const slider = page.locator('#assembly-instructions-step');
	await expect(slider).toBeEnabled();
	const selected = await slider.evaluate((el: HTMLInputElement) => {
		el.value = String(Math.round(Number(el.max) / 2));
		el.dispatchEvent(new Event('input', { bubbles: true }));
		return Number(el.value);
	});
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest?.getSequence()?.effective?.step))
		.toBe(selected);
	await page.evaluate(() => {
		const progress = new Set<number>();
		const deadline = performance.now() + 10000;
		function sample() {
			const capture = window.__stageVisualTest?.getSpatialCapture();
			if (capture && capture.frames && capture.progress > 0 && capture.progress < 1)
				progress.add(capture.progress);
			if (progress.size > 1) document.documentElement.dataset.assemblyReturn = 'animated';
			else if (performance.now() < deadline) requestAnimationFrame(sample);
		}
		sample();
	});
	await page.goBack();
	await expect(page.locator('html')).toHaveAttribute('data-assembly-return', 'animated');
	await expect(stage).not.toHaveAttribute('data-catalog-transition');
	await expect(card).toBeInViewport();
});

test('history follows the large split model and falls back to the dock behind reading content', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/showcase/playground/?stage-test=1');
	const hero = page.locator('[data-spatial-hero][data-ready=true]');
	const detail = page.locator('[data-spatial-element-root]');
	await hero.waitFor({ timeout: 60_000 });
	await page.evaluate(() => {
		const recipes: string[] = [];
		(window as any).flightRecipes = recipes;
		const stage = document.querySelector<HTMLElement>('.stage')!;
		new MutationObserver(() => {
			if (stage.dataset.catalogTransition === 'animating' && stage.dataset.catalogRecipe)
				recipes.push(stage.dataset.catalogRecipe);
		}).observe(stage, { attributes: true, attributeFilter: ['data-catalog-transition'] });
	});
	const arrived = async (target: typeof hero, recipe: string) => {
		await target.waitFor();
		await expect(page.locator('[data-catalog-transition]')).toHaveCount(0);
		const recipes = await page.evaluate(() => (window as any).flightRecipes.splice(0));
		expect(recipes).toContain(recipe);
		await expect(page.locator('[data-spatial-motion]')).toHaveCount(0);
	};
	const pos = (await hero.locator('[data-hero-link="0"]').boundingBox())!;
	await page.mouse.click(pos.x, pos.y + 55);
	await arrived(detail, 'list-to-hero');
	for (const [section, endpoint] of [
		['assembly-instructions', 'hero'],
		['related', 'dock']
	]) {
		await expect
			.poll(() => page.evaluate(() => window.__stageVisualTest?.getSequence()?.effective?.ready))
			.toBe(true);
		await page
			.locator('#' + section)
			.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 190));
		await expect(page.locator('[data-spatial-element-dock-active]')).toBeAttached();
		await page.waitForTimeout(1200);
		const y = await page.evaluate(() => scrollY);
		expect(y).toBeGreaterThan(300);
		if (section === 'assembly-instructions') {
			const slider = page.locator('#assembly-instructions-step');
			await expect(slider).toBeEnabled();
			await slider.evaluate((node) => {
				(node as HTMLInputElement).value = '4';
				node.dispatchEvent(new Event('input', { bubbles: true }));
			});
			await expect
				.poll(() => page.evaluate(() => window.__stageVisualTest?.getSequence()?.effective?.step))
				.toBe(4);
		}
		await page.goBack();
		await arrived(hero, endpoint + '-to-list');
		await page.goForward();
		await arrived(detail, 'list-to-' + endpoint);
		await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(y, 0);
	}
});

test('hero text selection, scroll controls and WebGPU clipping at the sticky header', async ({
	page
}, info) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	await page.setViewportSize({ width: 1920, height: 620 });
	await page.goto('/showcase/playground/?stage-test=1');
	const hero = page.locator('[data-spatial-hero]');
	await expect(hero).toHaveAttribute('data-ready', 'true', { timeout: 90_000 });
	for (const text of [hero.locator('h1'), hero.locator('.support p')]) {
		// Select real glyphs on the first line, including centered multi-line paragraphs.
		const box = await text.evaluate((node) => {
			const range = document.createRange();
			range.selectNodeContents(node);
			return range.getClientRects()[0].toJSON();
		});
		await page.mouse.move(box.x + 2, box.y + box.height / 2);
		await page.mouse.down();
		await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 10 });
		await page.mouse.up();
		expect(await page.evaluate(() => getSelection()?.toString().length)).toBeGreaterThan(3);
		await page.evaluate(() => getSelection()?.removeAllRanges());
	}
	const down = hero.getByRole('button', { name: 'Explore the examples' });
	await expect(down.locator('svg')).toHaveCount(1);
	await expect(down).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
	await down.hover();
	await expect(down).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
	await down.click();
	await expect(hero).toHaveAttribute('data-progress', '1.000');
	await expect(down).toBeHidden();
	await expect(hero.getByRole('button', { name: 'Back to top' }).locator('svg')).toHaveCount(2);
	await page.mouse.move(10, 500);
	await page
		.locator('[data-catalog-card]')
		.first()
		.evaluate((card) => window.scrollBy(0, card.getBoundingClientRect().top + 85));
	await expect(page.locator('[data-catalog-model-ready]').first()).toBeAttached();
	await page.waitForTimeout(800);
	await page.screenshot({ path: info.outputPath('compact-over-grid.png') });
	const capture = (y: number, height: number) =>
		page.screenshot({ clip: { x: 0, y, width: 1920, height } });
	await expect(hero.locator('.scene')).toHaveCSS('visibility', 'hidden');
	await expect(hero).not.toHaveCSS('box-shadow', 'none');
	const header = await capture(0, 66),
		cards = await capture(66, 90);
	const hide = await page.addStyleTag({
		content: '.stage-webgpu-foreground {visibility:hidden!important}'
	});
	// Hiding the entire model layer must affect the cars, but no header pixel.
	expect((await capture(0, 66)).equals(header)).toBe(true);
	expect((await capture(66, 90)).equals(cards)).toBe(false);
	await hide.evaluate((style) => style.remove());

	// The docked heading must stay still as the document moves in both directions.
	const motion = await hero.evaluate(async (node) => {
		const title = node.querySelector('h1')!;
		const start = window.scrollY;
		const positions = new Set<number>();
		let styleChanges = 0;
		const observer = new MutationObserver((changes) => (styleChanges += changes.length));
		observer.observe(node, { attributes: true, attributeFilter: ['style'] });
		for (const delta of [0, -7, -15, -28, -43, -30, -19, -8]) {
			window.scrollTo(0, start + delta);
			await new Promise(requestAnimationFrame);
			await new Promise(requestAnimationFrame);
			positions.add(title.getBoundingClientRect().top);
		}
		observer.disconnect();
		return { distance: start - window.scrollY, positions: positions.size, styleChanges };
	});
	expect(motion.distance).toBeGreaterThan(0);
	expect(motion.positions).toBe(1);
	expect(motion.styleChanges).toBe(0);
	expect((await capture(0, 66)).equals(header)).toBe(true);
	await page.mouse.click(1880, 34);
	await expect(hero).toHaveAttribute('data-progress', '0.000');
});
