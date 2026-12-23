import { test, expect, type Page } from '@playwright/test';
import sharp from 'sharp';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

const preview = (id: string) => '[data-scene-preview="' + id + '"][data-live]';
async function open(page: Page, url = '/showcase/') {
	await page.goto(url + '?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-page-ready', '', {
		timeout: 60000
	});
	await expect(page.locator(preview('consumer')).first()).toBeVisible({ timeout: 60000 });
}
async function checkPoster(page: Page, selector: string, width = 512) {
	const poster = page.locator(selector + ' img');
	await expect(poster).toBeVisible();
	await expect
		.poll(() =>
			poster.evaluate((node: HTMLImageElement) => [node.naturalWidth, node.naturalHeight])
		)
		.toEqual([width, 384]);
}
async function track(page: Page) {
	await page.evaluate(() => {
		const observer = new MutationObserver((records) => {
			for (const record of records)
				for (const node of record.addedNodes) {
					if (node instanceof HTMLCanvasElement && node.dataset.sceneEntrance) {
						document.documentElement.dataset.lastEntrance = node.dataset.sceneEntrance;
						if (node.hasAttribute('data-scene-return')) {
							const start = node.getBoundingClientRect().width;
							const measure = () => {
								if (!node.isConnected) return;
								const overlay = node.closest('[data-scene-layer=flight]');
								if (overlay && Math.abs(overlay.getBoundingClientRect().top) > 0.5)
									document.documentElement.dataset.flightDrift = 'true';
								if (node.getBoundingClientRect().width < start * 0.94)
									document.documentElement.dataset.lastReturn = node.dataset.sceneEntrance;
								else requestAnimationFrame(measure);
							};
							requestAnimationFrame(measure);
						}
					}
				}
		});
		observer.observe(document.body, { childList: true, subtree: true });
	});
}

test('hover leaves every card row fixed and pointer focus stays quiet across screenshot shortcuts', async ({
	page,
	browserName
}) => {
	await page.setViewportSize({ width: 1703, height: 1301 });
	await page.goto('/showcase/');
	const cards = page.locator('#areas .ps-card');
	await expect(cards).toHaveCount(5);
	await page.evaluate(() => document.fonts.ready.then(() => true));
	const rects = () =>
		cards.evaluateAll((nodes) =>
			nodes.map((node) => {
				const { x, y, width, height } = node.getBoundingClientRect();
				return [x, y, width, height];
			})
		);
	const before = await rects();
	expect(before[3][1]).toBeGreaterThan(before[0][1]);
	for (const [left, top, width] of before.slice(0, 3)) {
		await page.mouse.move(left + width / 2, top + 40);
		await page.evaluate(
			() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
		);
		expect(await rects()).toEqual(before);
	}
	const link = cards.first().locator('.copy-link');
	await link.evaluate((el) =>
		el.addEventListener('click', (event) => event.preventDefault(), { once: true })
	);
	await link.click();
	// WebKit does not always focus a clicked link. Reproduce the router's
	// explicit restoration as well, then switch to a real keyboard action.
	await link.focus();
	await page.mouse.move(10, 10);
	await page.keyboard.press('Shift+S');
	await expect(link).toBeFocused();
	const outline = () => link.evaluate((node) => getComputedStyle(node).outlineStyle);
	expect(await outline()).toBe('none');
	await page.keyboard.press('Tab');
	// WebKit can skip anchors in the system tab sequence.
	if (browserName === 'webkit') await link.focus();
	else await page.keyboard.press('Shift+Tab');
	await expect(link).toBeFocused();
	expect(await outline()).toBe('solid');
});

test('scene posters follow the selected theme independently of WebGPU and system mode', async ({
	page
}) => {
	await page.emulateMedia({ colorScheme: 'light' });
	await page.addInitScript(() => {
		Object.defineProperty(navigator, 'gpu', { value: undefined });
		sessionStorage.setItem('spatial-elements-theme', 'dark');
	});
	await page.goto('/showcase/');
	const cards = page.locator('#areas [data-scene-preview]');
	await expect(cards).toHaveCount(5);
	await expect(
		page.locator('#areas [data-content-placement=overlay][data-text-tone=light]')
	).toHaveCount(5);
	await expect(page.locator('#areas [data-ps-card-part=eyebrow]')).toHaveCount(0);
	for (const card of await cards.all()) {
		await card.scrollIntoViewIfNeeded();
		await expect(card.locator('img')).toHaveAttribute('src', /-dark\.webp$/);
		await checkPoster(
			page,
			'[data-scene-preview="' + (await card.getAttribute('data-scene-preview')) + '"]'
		);
	}
});

test('mixed cards keep native independent links and accessible copy without a GPU', async ({
	page
}) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.setViewportSize({ width: 360, height: 800 });
	await page.goto('/showcase/mixed/');
	await expect(page.locator('#below .ps-card')).toHaveCount(3);
	await expect(
		page.locator('#overlay [data-content-placement="overlay"][data-text-tone="light"]')
	).toHaveCount(3);
	await expect(page.locator('#dark-text [data-text-tone="dark"]')).toHaveCount(3);
	await expect(page.locator('#overlay a a')).toHaveCount(0);
	await expect(page.locator('[data-scene-preview] canvas')).toHaveCount(0);
	await checkPoster(page, '#below [data-scene-preview=consumer]', 576);
	await page.addStyleTag({ content: 'html {font-size: 150% !important;}' });
	const card = page.locator('#overlay .ps-card').first();
	await expect(card.locator('[data-ps-card-part="copy"]')).toHaveAttribute('tabindex', '0');
	const copy = card.locator('[data-ps-card-part="copy"]');
	await copy.evaluate((node) => {
		node.querySelector('.title-label')!.textContent = 'A longer collection title '.repeat(5);
		node.querySelector('.description')!.textContent = 'A longer description '.repeat(20);
	});
	const bounds = await card.boundingBox();
	expect(Math.abs(bounds!.width - bounds!.height)).toBeLessThan(2);
	expect(await copy.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
	await card.getByRole('link', { name: 'Browse all collections' }).click();
	await expect(page).toHaveURL(/\/showcase\/$/);
});

if (process.env.SPATIAL_GPU) {
	test.describe('touch grid', () => {
		test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
		test('a horizontal swipe turns either media type while a vertical swipe scrolls', async ({
			page,
			browserName
		}) => {
			test.skip(browserName !== 'chromium', 'Uses native Chromium touch input');
			const cdp = await page.context().newCDPSession(page);
			for (const scene of [true, false]) {
				if (scene) await open(page);
				else {
					await page.goto('/showcase/playground/?stage-test=1');
					await expect(page.locator('[data-spatial-hero]')).toHaveAttribute('data-ready', 'true');
					await expect(page.locator('.stage')).toHaveAttribute('data-stage-page-ready', '');
				}
				const media = page
					.locator(scene ? preview('consumer') : '[data-catalog-card] [data-object-frame]')
					.first();
				await media.evaluate((node) =>
					scrollBy({ top: node.getBoundingClientRect().top - 180, behavior: 'instant' })
				);
				if (!scene)
					await expect(page.locator('[data-catalog-card]').first()).toHaveAttribute(
						'data-catalog-model-ready',
						''
					);
				await expect.poll(async () => (await media.boundingBox())!.y).toBeCloseTo(180, 0);
				const rect = (await media.boundingBox())!;
				const start = await page.evaluate(() => scrollY);
				const swipe = async (dx: number, dy: number, originY = rect.y + rect.height * 0.35) => {
					for (let i = 0; i <= 10; i++) {
						const x = rect.x + rect.width * 0.3 + (dx * i) / 10;
						const y = originY + (dy * i) / 10;
						await cdp.send('Input.dispatchTouchEvent', {
							type: i ? 'touchMove' : 'touchStart',
							touchPoints: [{ x, y }]
						});
					}
					await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
				};
				await swipe(125, 12);
				await expect
					.poll(() =>
						page.evaluate((scene) => {
							const api = window.__stageVisualTest!;
							const pose = scene
								? api.getVisibilityStats().scenePreviews?.views[0].orbit
								: api.getCarouselStats()?.actors.find((a) => a.turn)?.turn;
							return Math.abs(pose?.yaw ?? 0);
						}, scene)
					)
					.toBeGreaterThan(0.15);
				expect(await page.evaluate(() => scrollY)).toBe(start);
				const caption = scene
					? await media.evaluate((node) => {
							const text = node
								.closest('.ps-card')!
								.querySelector('.description')!
								.getBoundingClientRect();
							return text.top + text.height / 2;
						})
					: undefined;
				await swipe(3, -120, caption);
				await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(start + 50);
			}
		});
	});

	test('a dragged scene flies from the card to the hero and resets on each change of page', async ({
		page
	}) => {
		await open(page);
		await track(page);
		const media = page.locator(preview('consumer')).first();
		const scene = () =>
			page.evaluate(() => window.__stageVisualTest!.getVisibilityStats().scenePreviews!.views[0]);
		const hero = () => page.evaluate(() => window.__stageVisualTest!.getVisibilityStats().hero!);
		const initial = { yaw: 0, pitch: 0, distance: 1, x: 0, y: 0 };
		const rect = (await media.boundingBox())!;
		const x = rect.x + rect.width * 0.3,
			y = rect.y + rect.height * 0.3;
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x + 110, y + 24, { steps: 8 });
		await page.mouse.up();
		await page.mouse.move(8, 8);
		await expect.poll(async () => (await scene()).orbit?.yaw).toBeLessThan(-0.2);
		await page.waitForTimeout(1350);
		const idle = await scene();
		await page.waitForTimeout(300);
		expect((await scene()).renderPasses).toBe(idle.renderPasses);
		await page.mouse.click(x, y);
		await expect(page.locator('html')).toHaveAttribute('data-last-entrance', 'consumer');
		await expect(page.locator('[data-spatial-hero]')).toHaveAttribute('data-ready', 'true');
		expect((await hero()).orbit).toEqual(initial);
		await page.mouse.move(710, 365);
		await page.mouse.down();
		await page.mouse.move(570, 405, { steps: 8 });
		await page.mouse.up();
		await expect.poll(async () => (await hero()).orbit.yaw).toBeGreaterThan(0.2);
		await page.goBack();
		await expect(page.locator('html')).toHaveAttribute('data-last-return', 'consumer');
		await expect(media).toBeVisible();
		await expect.poll(async () => (await scene()).orbit).toEqual(initial);
	});

	test('the first room frame and the resting frame after hover have identical framing', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1916, height: 906 });
		await open(page);
		const media = page.locator(preview('consumer'));
		await expect(media.locator('img')).toBeHidden();
		const rect = (await media.boundingBox())!;
		const clip = {
			x: Math.ceil(rect.x + 15),
			y: Math.ceil(rect.y + 4),
			width: Math.floor(rect.width) - 30,
			height: Math.floor(rect.height / 4)
		};
		const room = async () =>
			sharp(await page.screenshot({ clip }))
				.greyscale()
				.raw()
				.toBuffer();
		const motion = () =>
			page.evaluate(
				() => window.__stageVisualTest!.getVisibilityStats().scenePreviews!.views[0].motion?.[0]
			);
		const initial = await room();
		await page.mouse.move(rect.x + rect.width * 0.92, rect.y + rect.height * 0.44);
		await expect.poll(motion).toBeGreaterThan(1.5);
		await page.mouse.move(8, 8);
		await expect.poll(motion).toBe(0);
		const returned = await room();
		const change = returned.reduce((sum, pixel, i) => sum + Math.abs(pixel - initial[i]), 0);
		expect(change / initial.length).toBeLessThan(1);
	});

	for (const width of [1440, 390])
		test('live scene ownership, focus and history at ' + width, async ({ page }) => {
			await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
			await open(page);
			const card = page.locator('#areas .ps-card').first();
			const views = () =>
				page.evaluate(() => window.__stageVisualTest!.getVisibilityStats().scenePreviews!.views);
			const before = await card.boundingBox();
			const media = await page.locator(preview('consumer')).boundingBox();
			await page.mouse.move(before!.x + before!.width / 2, before!.y - 28);
			await expect.poll(async () => (await views())[0].motion?.[1] ?? 0).toBeGreaterThan(0.1);
			await page.mouse.move(before!.x + before!.width / 2, before!.y + before!.height - 20);
			await expect.poll(async () => (await views())[0].motion?.[1] ?? 0).toBeLessThan(-0.2);
			await page.mouse.move(media!.x + media!.width * 0.83, media!.y + media!.height * 0.23);
			await expect.poll(async () => (await views())[0].motion?.[0] ?? 0).toBeGreaterThan(0.1);
			expect(await card.boundingBox()).toEqual(before);
			await expect.poll(async () => (await views())[0].motion?.[0] ?? 0).toBeGreaterThan(1.46);
			await page.waitForTimeout(200);
			const settled = (await views())[0].renderPasses;
			await page.waitForTimeout(300);
			expect((await views())[0].renderPasses).toBe(settled);
			expect(
				await page.evaluate(() =>
					performance.getEntriesByType('resource').some((r) => r.name.includes('m750-high.glb'))
				)
			).toBe(false);
			const surfaces = await page.evaluate(() =>
				performance.getEntriesByType('resource').map((r) => new URL(r.name).pathname)
			);
			expect(surfaces).toContain('/assets/showcase/hero/cards/oak_veneer_03-diff.webp');
			expect(surfaces).not.toContain('/assets/showcase/hero/oak_veneer_03-diff.webp');
			const original = page.waitForRequest(/hero\/oak_veneer_03-diff\.webp/);
			const detail = page.waitForRequest(/m750-high\.glb/);
			await track(page);
			const link = card.locator('.copy-link');
			await link.focus();
			await link.press('Enter');
			await expect(page.locator('html')).toHaveAttribute('data-last-entrance', 'consumer');
			await expect(page.locator('[data-spatial-hero]')).toHaveAttribute('data-ready', 'true');
			await expect(page.locator('[data-scene-entrance]')).toHaveCount(0);
			await Promise.all([detail, original]);
			expect((await views()).length).toBe(0);
			await page.goBack();
			await expect(link).toBeFocused();
			await expect(page.locator('html')).toHaveAttribute('data-last-return', 'consumer');
			await expect(page.locator(preview('consumer'))).toBeVisible();
			await page.locator('html').evaluate((node) => node.removeAttribute('data-last-entrance'));
			await page.goForward();
			await expect(page.locator('html')).toHaveAttribute('data-last-entrance', 'consumer');
			await expect(page.locator('[data-spatial-hero]')).toHaveAttribute('data-ready', 'true');
			const product = page.locator('[data-catalog-card]').first();
			await product.scrollIntoViewIfNeeded();
			await expect(product).toHaveAttribute('data-catalog-model-ready', '');
		});
	test('wide breadcrumbs stay fixed through both directions of a scene flight', async ({ page }) => {
		await page.setViewportSize({ width: 1916, height: 904 });
		await open(page);
		await page.evaluate(() => {
			const root = document.documentElement;
			const positions = new Set<string>();
			const deadline = performance.now() + 10000;
			const sample = () => {
				const flight = document.querySelector('[data-scene-layer=trail]');
				const trail = flight ?? document.querySelector('.breadcrumbs');
				const home = trail?.querySelector('li.home a');
				const label = trail?.querySelector('li:nth-child(2) :is(a, span)');
				if (home && label) {
					const a = home.getBoundingClientRect();
					const b = label.getBoundingClientRect();
					positions.add([a.x, a.y, b.x, b.y].join(','));
					if (flight) root.dataset.trailSampled = 'true';
					if (positions.size > 1) root.dataset.trailMoved = [...positions].join(' / ');
				}
				if (performance.now() < deadline) requestAnimationFrame(sample);
			};
			sample();
		});
		const root = page.locator('html');
		const link = page.locator('#areas .copy-link[href="/showcase/industrial/"]').first();
		await link.click();
		await expect(root).toHaveAttribute('data-trail-sampled', 'true');
		await expect(page.locator('[data-spatial-hero]')).toHaveAttribute('data-ready', 'true');
		await expect(page.locator('[data-scene-layer]')).toHaveCount(0);
		await root.evaluate((el) => el.removeAttribute('data-trail-sampled'));
		await page.goBack();
		await expect(root).toHaveAttribute('data-trail-sampled', 'true');
		await expect(link).toBeVisible();
		await expect(page.locator('[data-scene-layer]')).toHaveCount(0);
		await expect(root).not.toHaveAttribute('data-trail-moved');
	});

	test('a mobile return keeps the navigation, fades only the trail suffix and preserves caption lines', async ({
		page
	}) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await open(page);
		const link = page.locator('#areas .copy-link').first();
		await link.click();
		await expect(page.locator('[data-spatial-hero]')).toHaveAttribute('data-ready', 'true');
		await expect(page.locator('[data-scene-entrance]')).toHaveCount(0);
		await page.evaluate(() => {
			const lines = (el: HTMLElement) => {
				const range = document.createRange();
				const text = el.firstChild!;
				const rows: Record<string, string[]> = {};
				for (const match of text.textContent!.matchAll(/\S+/g)) {
					range.setStart(text, match.index);
					range.setEnd(text, match.index + match[0].length);
					const key = range.getBoundingClientRect().top.toFixed(1);
					(rows[key] ??= []).push(match[0]);
				}
				return Object.values(rows);
			};
			const root = document.documentElement;
			const nav = document.querySelector<HTMLElement>('[data-spatial-navigation-shell]')!;
			const deadline = performance.now() + 10000;
			const sample = () => {
				const layer = document.querySelector<HTMLElement>('[data-scene-layer=flight]');
				if (
					layer &&
					layer.parentNode === nav.parentNode &&
					Number(getComputedStyle(nav).zIndex) > Number(layer.style.zIndex)
				) {
					const hero = layer.querySelector<HTMLElement>('[data-scene-layer=hero]');
					const items = layer.querySelectorAll<HTMLElement>('[data-scene-layer=trail] li');
					if (
						hero?.querySelector('.scan') &&
						Number(hero.style.opacity) > 0 &&
						Number(hero.style.opacity) < 1 &&
						items.length === 3 &&
						getComputedStyle(items[1]).opacity === '1' &&
						Number(items[2].style.opacity) > 0 &&
						Number(items[2].style.opacity) < 1
					)
						root.dataset.trailFade = 'true';
					const caption = layer.querySelector<HTMLElement>('[data-scene-layer=caption]');
					if (caption && Number(caption.style.opacity) > 0) {
						const real = document.querySelector<HTMLElement>('#areas .description')!;
						const flight = caption.querySelector<HTMLElement>('.description')!;
						if (JSON.stringify(lines(real)) !== JSON.stringify(lines(flight)))
							root.dataset.rewrapped = 'true';
						root.dataset.captionShown = 'true';
					}
				}
				if (performance.now() < deadline && (layer || !root.dataset.captionShown))
					requestAnimationFrame(sample);
			};
			sample();
		});
		await page.goBack();
		await expect(link).toBeVisible();
		await expect(page.locator('[data-scene-layer]')).toHaveCount(0);
		const root = page.locator('html');
		await expect(root).toHaveAttribute('data-trail-fade', 'true');
		await expect(root).toHaveAttribute('data-caption-shown', 'true');
		await expect(root).not.toHaveAttribute('data-rewrapped');
		await expect(page.locator('.breadcrumbs [aria-current=page]')).toHaveText('Showcase');
		await expect(page.locator('.breadcrumbs')).toHaveCSS('opacity', '1');
	});

	test('a breadcrumb returns to the same scene even when it omits the test query', async ({
		page
	}) => {
		await open(page);
		await track(page);
		await page.locator('#areas .copy-link').first().click();
		await expect(page.locator('[data-spatial-hero]')).toHaveAttribute('data-ready', 'true');
		await page.locator('.breadcrumbs a[href="/showcase/"]').first().click();
		await expect(page.locator('html')).toHaveAttribute('data-last-return', 'consumer');
		await expect(page.locator(preview('consumer'))).toBeVisible();
	});
	test('reduced motion navigates without a flight', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await open(page);
		await track(page);
		await page.locator('#areas .copy-link').first().click();
		await expect(page.locator('[data-spatial-hero]')).toHaveAttribute('data-ready', 'true');
		expect(await page.locator('html').getAttribute('data-last-entrance')).toBeNull();
	});
	test('a mixed carousel opens a live scene and restores its selected seat', async ({ page }) => {
		await open(page, '/showcase/mixed/');
		const ring = page.locator('#mixed-carousel');
		await page.mouse.move(8, 300);
		await page.mouse.wheel(0, (await ring.boundingBox())!.y - 95);
		const seat = ring.locator('a.scene-seat').first();
		await expect(seat.locator(preview('consumer'))).toBeInViewport();
		await track(page);
		await seat.click();
		await expect(page.locator('html')).toHaveAttribute('data-last-entrance', 'consumer');
		await expect(page.locator('[data-spatial-hero]')).toHaveAttribute('data-ready', 'true');
		await page.goBack();
		await expect(seat).toBeFocused();
		await expect(page.locator('html')).toHaveAttribute('data-last-return', 'consumer');
		await expect(seat).toBeInViewport();
	});
	for (const area of ['consumer', 'workbench', 'industrial', 'exclusive', 'playground']) {
		test('collection to ' + area + ' hero to product and back', async ({ page }) => {
			const errors: string[] = [];
			page.on('pageerror', (error) => errors.push(error.message));
			await open(page);
			const card = page.locator('#areas .copy-link[href="/showcase/' + area + '/"]');
			await card.evaluate((node) =>
				scrollBy(0, node.closest('.ps-card')!.getBoundingClientRect().top - 135)
			);
			const media = page.locator(preview(area));
			await expect(media).toBeInViewport();
			await track(page);
			await card.click();
			await expect(page.locator('html')).toHaveAttribute('data-last-entrance', area);
			const hero = page.locator('[data-spatial-hero][data-ready=true]');
			await expect(hero).toBeVisible();
			await expect(page.locator('[data-scene-entrance]')).toHaveCount(0);
			const link = hero.locator('[data-hero-link]').first();
			const href = await link.getAttribute('href');
			await page.evaluate(() => {
				const root = document.documentElement;
				root.dataset.liveFlights = '0';
				new MutationObserver((records) => {
					for (const record of records)
						for (const node of record.addedNodes) {
							if (
								node instanceof HTMLCanvasElement &&
								node.hasAttribute('data-environment-flight')
							) {
								root.dataset.liveFlights = String(Number(root.dataset.liveFlights) + 1);
								if (node.clientWidth !== innerWidth || node.clientHeight !== innerHeight)
									root.dataset.wrongFlightSize = 'true';
							}
						}
				}).observe(document.body, { childList: true, subtree: true });
			});
			await link.evaluate((el) => (el as HTMLAnchorElement).click());
			await page.waitForURL((u) => u.pathname === href);
			await expect(page.locator('.stage')).toHaveAttribute('data-stage-page-ready', '');
			await expect(page.locator('[data-catalog-transition]')).toHaveCount(0);
			await page.goBack();
			await expect(hero).toBeVisible();
			await expect(page.locator('[data-catalog-transition]')).toHaveCount(0);
			await expect(page.locator('html')).toHaveAttribute('data-live-flights', '2');
			await expect(page.locator('html')).not.toHaveAttribute('data-wrong-flight-size', 'true');
			await page.goBack();
			await expect(card).toBeFocused();
			await expect(page.locator('html')).toHaveAttribute('data-last-return', area);
			await expect(page.locator('html')).not.toHaveAttribute('data-flight-drift');
			await expect(media).toBeInViewport();
			expect(errors).toEqual([]);
		});
	}
	test('an overlay scene survives a resize during handoff and returns to the caption', async ({
		page
	}) => {
		await open(page, '/showcase/mixed/');
		const section = page.locator('#overlay');
		await section.evaluate((node) => scrollBy(0, node.getBoundingClientRect().top - 95));
		await expect(section.locator(preview('workbench'))).toBeInViewport();
		const link = section.locator('.copy-link').first();
		await link.focus();
		await link.press('Enter');
		await page.locator('[data-scene-entrance=workbench]').waitFor({ state: 'attached' });
		await page.setViewportSize({ width: 390, height: 844 });
		await expect(page.locator('[data-spatial-hero]')).toHaveAttribute('data-ready', 'true');
		await expect(page.locator('[data-scene-entrance]')).toHaveCount(0);
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goBack();
		await expect(link).toBeFocused();
		await expect(section.locator(preview('workbench'))).toBeInViewport();
	});
	test('an object inside the mixed overlay still uses its product route and flight', async ({
		page
	}) => {
		await open(page, '/showcase/mixed/');
		const section = page.locator('#overlay');
		await section.evaluate((node) => scrollBy(0, node.getBoundingClientRect().top - 95));
		const card = section.locator('[data-catalog-card][data-catalog-model-ready]').first();
		await expect(card).toBeInViewport();
		const link = card.locator('a.media-link');
		const id = await card.getAttribute('data-spatial-element-id');
		const scale = () =>
			page.evaluate(
				(id) =>
					window
						.__stageVisualTest!.getCarouselStats()
						?.actors.find((a) => a.spatialElementId === id && a.band === undefined)?.modelScale,
				id
			);
		const turn = () =>
			page.evaluate(
				(id) =>
					window
						.__stageVisualTest!.getCarouselStats()
						?.actors.find((a) => a.spatialElementId === id && a.turn)?.turn,
				id
			);
		const rect = (await card.locator('[data-object-frame]').boundingBox())!;
		const restScale = await scale();
		expect(restScale).toBeGreaterThan(0);
		await page.mouse.move(rect.x + 60, rect.y + 48);
		await page.mouse.down();
		await page.mouse.move(rect.x + 215, rect.y + 84, { steps: 10 });
		await page.mouse.up();
		await page.mouse.move(4, 18);
		await expect.poll(async () => (await turn())?.yaw).toBeGreaterThan(1);
		expect(await scale()).toBe(restScale);
		const href = await link.getAttribute('href');
		await track(page);
		await page.evaluate(() => {
			const root = document.querySelector<HTMLElement>('.stage')!;
			const observer = new MutationObserver(() => {
				if (root.dataset.catalogTransition === 'animating')
					document.documentElement.dataset.lastRecipe = root.dataset.catalogRecipe;
			});
			observer.observe(root, { attributes: true, attributeFilter: ['data-catalog-transition'] });
		});
		await link.click({ position: { x: 80, y: 80 } });
		await page.waitForURL((u) => u.pathname === href);
		await expect(page.locator('html')).toHaveAttribute('data-last-recipe', 'list-to-hero');
		await expect(page.locator('[data-catalog-transition]')).toHaveCount(0);
		expect(await page.locator('html').getAttribute('data-last-entrance')).toBeNull();
		await page.goBack();
		await expect(page.locator('html')).toHaveAttribute('data-last-recipe', 'hero-to-list');
		await expect(card).toBeInViewport();
		await expect(page.locator('[data-catalog-transition]')).toHaveCount(0);
		expect(await turn()).toBeUndefined();
	});
	test('object and scene cards fade in the outline and glow over the same short approach', async ({
		page
	}) => {
		await open(page, '/showcase/mixed/');
		for (const selector of [
			'[data-catalog-card][data-catalog-model-ready]',
			'.spatial-scene-card'
		]) {
			const card = page.locator('#below ' + selector).first();
			await expect(card).toBeVisible();
			await expect(card).toBeInViewport();
			const rect = (await card.boundingBox())!;
			const reach = Math.min(76, Math.max(34, rect.width * 0.17));
			const read = () =>
				card.evaluate((node) => ({
					opacity: Number(
						getComputedStyle(node.querySelector('[data-ps-card-part="surface"]')!, '::after')
							.opacity
					),
					border: getComputedStyle(node, '::after').borderTopColor
				}));
			const sample = async (distance: number, weight: number) => {
				await page.mouse.move(rect.x + rect.width / 2, rect.y - distance);
				await expect.poll(async () => Math.abs((await read()).opacity - weight)).toBeLessThan(0.04);
				await card.evaluate(async (node) => {
					await Promise.allSettled(
						node
							.getAnimations({ subtree: true })
							.filter(
								(a) => a instanceof CSSTransition && a.transitionProperty.startsWith('border-')
							)
							.map((a) => a.finished)
					);
				});
				return (await read()).border;
			};
			const rest = await sample(reach + 5, 0);
			const midway = await sample(reach / 2, 0.5);
			const hover = await sample(-rect.height / 2, 1);
			expect(new Set([rest, midway, hover]).size).toBe(3);
			expect(await sample(reach + 5, 0)).toBe(rest);
		}
	});

	test('a simulated hybrid sensor moves live media without moving the card or its copy', async ({
		page
	}) => {
		await open(page, '/showcase/mixed/');
		const object = page.locator('#below [data-catalog-card][data-catalog-model-ready]').first();
		await expect(object).toBeVisible();
		const read = () =>
			page.evaluate(() => {
				const api = window.__stageVisualTest!;
				const actor = api
					.getRenderActivity()
					?.catalog?.actors.find((a) => a.spatialElementId === 'logitech-m750' && a.visible);
				return {
					tilt: actor?.deviceYaw,
					pitch: actor?.rotationX,
					scene: api.getVisibilityStats().scenePreviews?.views[0].motion?.[0]
				};
			});
		const title = object.locator('.title-label');
		const before = [await object.boundingBox(), await title.boundingBox()];
		const rect = before[0]!;
		await page.mouse.move(rect.x + rect.width * 0.6, rect.y - 28);
		await expect.poll(async () => (await read()).pitch ?? 0).toBeLessThan(-0.2);
		await title.hover();
		await expect.poll(async () => (await read()).pitch ?? 0).toBeGreaterThan(0.2);
		await page.mouse.move(0, 0);
		await page.evaluate(async () => {
			for (let i = 0; i < 35; i++) {
				dispatchEvent(
					new DeviceOrientationEvent('deviceorientation', {
						alpha: 0,
						beta: 40,
						gamma: Math.min(20, Math.max(0, i - 8))
					})
				);
				await new Promise(requestAnimationFrame);
			}
		});
		await expect.poll(async () => Math.abs((await read()).scene ?? 0)).toBeGreaterThan(0.1);
		await expect.poll(async () => Math.abs((await read()).tilt ?? 0)).toBeGreaterThan(0.1);
		expect([await object.boundingBox(), await title.boundingBox()]).toEqual(before);
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await expect.poll(async () => Math.abs((await read()).scene ?? 1)).toBe(0);
	});
	test('history interruption discards a scene entrance and restores interactive previews', async ({
		page
	}) => {
		await open(page);
		await page.locator('#areas .copy-link').first().click({ noWaitAfter: true });
		await page.locator('[data-scene-entrance]').waitFor({ state: 'attached' });
		await page.goBack();
		await expect(page.locator('[data-scene-entrance]')).toHaveCount(0);
		await expect(page.locator(preview('consumer'))).toBeVisible();
		await expect(page.locator('#areas .copy-link').first()).toBeFocused();
	});
	test('failed preview keeps its poster and native destination', async ({ page }) => {
		await page.route('**/*m750*.glb*', (route) => route.abort());
		await page.goto('/showcase/?stage-test=1');
		await expect(page.locator(preview('industrial'))).toBeVisible({ timeout: 60000 });
		await checkPoster(page, '[data-scene-preview=consumer]');
		await expect(page.locator(preview('consumer'))).toHaveCount(0);
		await page.unrouteAll({ behavior: 'wait' });
		await page.locator('#areas .copy-link').first().click();
		await expect(page.locator('[data-spatial-hero]')).toHaveAttribute('data-ready', 'true', {
			timeout: 60000
		});
	});
}
