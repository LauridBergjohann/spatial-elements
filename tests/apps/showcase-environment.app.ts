import { expect, test, type Page } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
const stats = (page: Page) =>
	page.evaluate(() => window.__stageVisualTest?.getVisibilityStats().environment);
const settled = async (page: Page) => {
	await expect(page.locator('[data-catalog-transition],[data-environment-flight]')).toHaveCount(0);
	await expect
		.poll(
			() =>
				page.evaluate(
					() => window.__stageVisualTest?.getCatalogPresentation()?.representations.hero
				),
			{ timeout: 45000 }
		)
		.toBe('high');
	await expect.poll(async () => (await stats(page))?.ready).toBe(true);
	await page.evaluate(() => window.__stageVisualTest!.settle(16));
};

test('industrial resolves the current shell while loading and relights without resetting the hero', async ({
	page
}) => {
	await page.setViewportSize({ width: 1895, height: 900 });
	await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
	await page.addInitScript(() => sessionStorage.setItem('spatial-elements-theme', 'system'));
	const requests: string[] = [];
	page.on('request', (request) => {
		if (request.url().includes('/assets/showcase/hero/')) requests.push(request.url());
	});
	let resume!: () => void;
	const paused = new Promise<void>((resolve) => {
		resume = resolve;
	});
	await page.route('**/assembly-hall.glb', async (route) => {
		await paused;
		await route.continue();
	});
	const loading = page.waitForRequest('**/assembly-hall.glb');
	await page.goto('/showcase/industrial/?stage-test=1', { waitUntil: 'domcontentloaded' });
	const hero = page.locator('[data-spatial-hero]');
	await loading;
	try {
		await expect(hero.locator('.poster')).toHaveCSS('background-image', /industrial-dark.webp/);
		expect(requests.some((r) => r.endsWith('/industrial.webp'))).toBe(false);
		await page.emulateMedia({ colorScheme: 'light' });
		await expect(hero.locator('.poster')).toHaveCSS('background-image', /industrial.webp/);
	} finally {
		resume();
	}
	await expect(hero).toHaveAttribute('data-ready', 'true', { timeout: 60000 });
	const snapshot = () => page.evaluate(() => window.__stageVisualTest!.getVisibilityStats().hero!);
	const original = await snapshot();
	const change = async (colorScheme: 'dark' | 'light') => {
		await page.emulateMedia({ colorScheme });
		await expect(
			page.locator('[data-ps-theme="' + colorScheme + '"] [data-spatial-hero]')
		).toBeAttached();
		await page.evaluate(() => window.__stageVisualTest!.settle(8));
	};
	// Hover the open space, then keep the pointer stationary through the mode switch.
	await page.mouse.move(601, 303);
	await expect.poll(async () => (await snapshot()).hovered).toBe(0);
	for (const name of ['dark', 'light'] as const) {
		await change(name);
		const state = await snapshot();
		expect(state.hovered).toBe(0);
		expect(state.orbit).toEqual(original.orbit);
		const image = await page.screenshot({ clip: { x: 445, y: 242, width: 313, height: 343 } });
		const rgb = await sharp(image).removeAlpha().raw().toBuffer();
		let accent = 0;
		for (let i = 0; i < rgb.length; i += 3)
			if (rgb[i] === 19 && rgb[i + 1] === 90 && rgb[i + 2] === 119) accent++;
		expect(accent).toBeGreaterThan(3000);
		const wall = await page.screenshot({ clip: { x: 40, y: 272, width: 90, height: 45 } });
		const mean = (await sharp(wall).stats()).channels[0].mean;
		if (name === 'dark') expect(mean).toBeLessThan(95);
		else expect(mean).toBeGreaterThan(160);
	}
	await page.evaluate(() => scrollTo(0, 568));
	await expect(hero).toHaveAttribute('data-progress', '1.000');
	const y = await page.evaluate(() => scrollY);
	await change('dark');
	expect(await page.evaluate(() => scrollY)).toBe(y);
	expect((await hero.boundingBox())!.height).toBeCloseTo(66, 0);
	for (const file of ['assembly-floor.webp', 'assembly-hall.glb', 'assembly-shadows.webp'])
		expect(requests.filter((r) => r.includes(file))).toHaveLength(1);
});

test('industrial keeps both yellow aisle edges in place through a theme change and orbit', async ({
	page
}) => {
	await page.setViewportSize({ width: 1920, height: 900 });
	await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
	await page.addInitScript(() => sessionStorage.setItem('spatial-elements-theme', 'system'));
	await page.goto('/showcase/industrial/?stage-test=1');
	await page.locator('[data-spatial-hero][data-ready=true]').waitFor({ timeout: 60000 });

	// Clear of the workstation and the junction at both poses. Check the two
	// centre lines rather than matching brightness or anti-aliased edges.
	const read = async (colorScheme: 'light' | 'dark', y: number) => {
		await page.emulateMedia({ colorScheme });
		await expect(
			page.locator('[data-ps-theme="' + colorScheme + '"] [data-spatial-hero]')
		).toBeAttached();
		await page.evaluate(() => window.__stageVisualTest!.settle(10));
		const clip = { x: 1510, y, width: 160, height: 110 };
		const pixels = await sharp(await page.screenshot({ clip, scale: 'css' }))
			.removeAlpha()
			.raw()
			.toBuffer();
		const centres: number[] = [];
		for (let x = 0; x < clip.width; x++) {
			const stripes: number[][] = [];
			for (let row = 0; row < clip.height; row++) {
				const i = 3 * (row * clip.width + x);
				const r = pixels[i],
					g = pixels[i + 1],
					b = pixels[i + 2];
				if (r <= g || g <= b || r + g - 2 * b <= 30) continue;
				const last = stripes.at(-1);
				if (last && last[1] === row - 1) last[1] = row;
				else stripes.push([row, row]);
			}
			if (stripes.length !== 2)
				throw Error(`Expected two yellow stripes at x=${x + clip.x} in ${colorScheme}`);
			for (const [first, last] of stripes) centres.push(y + (first + last) / 2);
		}
		return centres;
	};
	const maxShift = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
	const initial = await read('light', 420);
	expect(maxShift(initial, await read('dark', 420))).toBeLessThanOrEqual(1);
	await page.evaluate(() => window.__stageVisualTest!.setHeroOrbit(-0.36, 0.24, 1, 0, 0));
	const turned = await read('dark', 310);
	expect(maxShift(initial, turned)).toBeGreaterThan(50);
	expect(maxShift(turned, await read('light', 310))).toBeLessThanOrEqual(1);
});

// Compare the room itself. Matching camera poses cannot catch a projection
// rebuilt by the GPU renderer or a different exposure during presentation.
async function sampleReturnWall(page: Page) {
	const clip = { x: 200, y: 130, width: 230, height: 190 };
	const gray = (image: Buffer) => sharp(image).removeAlpha().greyscale().raw().toBuffer();
	const stationary = await gray(await page.screenshot({ clip, scale: 'css' }));
	await page.evaluate(({ x, y, width, height }) => {
		// Copy the stationary first frame before the compositor releases the
		// WebGPU drawing buffer. A later screenshot would race the camera arc.
		const observer = new MutationObserver(() => {
			const view = document.querySelector<HTMLCanvasElement>('[data-environment-flight]');
			if (!view) return;
			observer.disconnect();
			const wall = document.createElement('canvas');
			wall.width = width;
			wall.height = height;
			const sx = view.width / innerWidth;
			const sy = view.height / innerHeight;
			wall.getContext('2d')!.drawImage(
				view, x * sx, y * sy, width * sx, height * sy, 0, 0, width, height
			);
			Object.assign(window, { firstFlightWall: wall.toDataURL() });
		});
		observer.observe(document.documentElement, { childList: true, subtree: true });
	}, clip);
	return async () => {
		const png = await page.evaluate(() => (window as Window & { firstFlightWall?: string }).firstFlightWall);
		expect(png).toBeTruthy();
		const moving = await gray(Buffer.from(png!.split(',')[1], 'base64'));
		const total = moving.reduce((sum, pixel, i) => sum + Math.abs(pixel - stationary[i]), 0);
		expect(total / stationary.length).toBeLessThan(2);
	};
}

for (const [product, index] of [
	['shelving', 0],
	['workstation', 1]
] as const)
	test(`industrial ${product} keeps a single live world through binding in both directions`, async ({
		page
	}) => {
		test.setTimeout(120000);
		const root = '/showcase/industrial/';
		if (product === 'workstation')
			await page.addInitScript(() => sessionStorage.setItem('spatial-elements-theme', 'dark'));
		const hero = page.locator('[data-spatial-hero][data-ready=true]');
		await page.goto(root + '?stage-test=1');
		await hero.waitFor({ timeout: 60000 });
		await page.evaluate(() => window.__stageVisualTest!.settle(16));
		const link = hero.locator('[data-hero-link="' + index + '"]');
		const destination = await link.getAttribute('href');
		expect(destination).toBe(root + 'item-' + product + '/');
		let checkWall = true;
		for (const forward of [true, false, true, false]) {
			await page.evaluate(() => {
				const frames: number[] = [];
				const camera = new Set<string>();
				let maxScroll = 0;
				let revealed = false;
				const sample = () => {
					const capture = window.__stageVisualTest?.getSpatialCapture();
					maxScroll = Math.max(maxScroll, scrollY);
					const views = document.querySelectorAll('[data-environment-flight]');
					if (capture && (capture.progress > 0 || views.length)) {
						const active =
							capture.live &&
							views.length === 1 &&
							getComputedStyle(views[0]).visibility === 'visible';
						// An exiting section cannot cover the bottom of the moving product.
						const copy = document.querySelector<HTMLElement>('[data-catalog-exit-copy].ps-section');
						const list = document.querySelector<HTMLElement>('[data-catalog-list]');
						const covered =
							active &&
							capture.progress > 0 &&
							((copy &&
								Number(getComputedStyle(copy).zIndex) >=
									Number(getComputedStyle(views[0]).zIndex)) ||
								(list && !copy && list.style.clipPath === ''));
						if (active && capture.eye) camera.add(capture.eye.map((v) => v.toFixed(3)).join(','));
						if (active && !revealed) {
							const summary = document.querySelector('[data-spatial-element-hero-panel-content]');
							const surface = summary?.closest('[data-stage-panel-css-surface]');
							const help = document.querySelector('.spatial-icon-button[aria-label="3D controls"]');
							if (surface && summary && help) {
								const opacity = Number(getComputedStyle(surface, '::before').opacity);
								revealed = opacity > 0.1 && opacity < 0.99 &&
									surface.clientHeight >= summary.scrollHeight &&
									getComputedStyle(help).visibility === 'visible';
							}
						}
						frames.push(active && !covered ? capture.progress : -1);
					}
					id = requestAnimationFrame(sample);
				};
				let id = requestAnimationFrame(sample);
				Object.assign(window, {
					endFlightSample: () => {
						cancelAnimationFrame(id);
						return { frames, poses: camera.size, maxScroll, revealed };
					}
				});
			});
			if (forward) {
				await link.evaluate((el) => (el as HTMLElement).click());
				await page.waitForURL((u) => u.pathname === destination);
				await settled(page);
				const heading = page.locator('h1').first();
				await expect(heading).toBeFocused();
				await expect(heading).toHaveCSS('outline-style', 'none');
			} else {
				const compare = checkWall ? await sampleReturnWall(page) : undefined;
				checkWall = false;
				await page.goBack();
				await hero.waitFor();
				await expect(
					page.locator('[data-catalog-transition],[data-environment-flight]')
				).toHaveCount(0);
				await compare?.();
				await page.evaluate(() => window.__stageVisualTest!.settle(12));
				await expect(page.locator('[data-catalog-list]')).toHaveCSS('clip-path', 'none');
			}
			const { frames, poses, maxScroll, revealed } = await page.evaluate(() =>
				(
					window as Window & {
						endFlightSample?: () => { frames: number[]; poses: number; maxScroll: number; revealed: boolean };
					}
				).endFlightSample!()
			);
			if (forward) expect(revealed).toBe(true);
			expect(maxScroll).toBeLessThan(2);
			expect(poses).toBeGreaterThan(2);
			expect(frames).not.toContain(-1);
			expect(new Set(frames).size).toBeGreaterThan(2);
			expect(frames).toEqual([...frames].sort((a, b) => a - b));
		}
	});

test('Joker ends at the same camera and pixels via hero, card, carousel, direct and reload', async ({
	page
}, info) => {
	test.setTimeout(180000);
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.addInitScript(() =>
		window.addEventListener('deviceorientation', (e) => e.stopImmediatePropagation(), true)
	);
	const root = '/showcase/workbench/',
		id = 'joker';
	const hero = page.locator('[data-spatial-hero][data-ready=true]');
	const dest = root + id + '/';
	const images: Buffer[] = [];
	const eyes: number[][] = [];
	const sample = async (name: string) => {
		await settled(page);
		eyes.push((await stats(page))!.eye);
		const file = await page.screenshot({
			clip: { x: 130, y: 190, width: 790, height: 490 },
			path: info.outputPath(name + '.png')
		});
		images.push(await sharp(file).removeAlpha().raw().toBuffer());
	};
	await page.goto(root + '?stage-test=1');
	for (const entry of ['card', 'hero', 'carousel', 'hero']) {
		await hero.waitFor({ timeout: 60000 });
		if (entry === 'carousel') {
			const carousel = page.locator('[data-carousel-section]');
			await carousel.evaluate((node) => scrollBy(0, node.getBoundingClientRect().top - 80));
			await carousel
				.locator('.controls button')
				.nth(1)
				.evaluate((n) => (n as HTMLButtonElement).click());
			await expect(carousel.locator('.selected .panel-copy')).toHaveAttribute('href', /\/joker\//);
		}
		const item =
			entry === 'card'
				? page.locator('[data-catalog-card][data-spatial-element-id="' + id + '"]').first()
				: entry === 'carousel'
					? page.locator('[data-carousel-section] .carousel-spatial-element.selected').first()
					: hero;
		if (entry === 'hero') await page.evaluate(() => scrollTo(0, 0));
		else await item.evaluate((node) => scrollBy(0, node.getBoundingClientRect().top - 135));
		await expect(hero).toHaveAttribute('data-progress', entry === 'hero' ? '0.000' : '1.000');
		if (entry !== 'hero') await expect(item).toHaveAttribute('data-catalog-model-ready', '');
		await page.evaluate(() => window.__stageVisualTest!.settle(20));
		const y = await page.evaluate(() => scrollY);
		await page.evaluate(() => {
			(window as any).flightCameras = [];
			const loop = () => {
				if (!(window as any).flightCameras) return;
				const capture = window.__stageVisualTest?.getSpatialCapture();
				if (capture?.live) (window as any).flightCameras.push(capture.eye);
				if ((window as any).flightCameras) requestAnimationFrame(loop);
			};
			loop();
		});
		const link = item
			.locator(
				entry === 'hero'
					? '[data-hero-link="3"]'
					: entry === 'card'
						? 'a.primary-link'
						: '.panel-copy'
			)
			.first();
		await expect(link).toHaveAttribute('href', /\/joker\//);
		await link.evaluate((node) => (node as HTMLElement).click());
		await page.waitForURL((u) => u.pathname === dest);
		await sample(entry + images.length);
		const live = await page.evaluate(() => {
			const a = (window as any).flightCameras;
			(window as any).flightCameras = null;
			return new Set(a.map(JSON.stringify)).size;
		});
		if (entry === 'hero') expect(live).toBeGreaterThan(1);
		else expect(live).toBe(0);
		await page.goBack();
		await hero.waitFor();
		await expect(page.locator('[data-catalog-transition],[data-environment-flight]')).toHaveCount(
			0
		);
		await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(y, 0);
	}
	await page.goto(dest + '?stage-test=1');
	await sample('direct');
	await page.reload();
	await sample('reload');
	for (const [index, image] of images.entries()) {
		const mae = image.reduce((sum, n, i) => sum + Math.abs(n - images[0][i]), 0) / image.length;
		console.log('Joker', index, 'mean channel difference', mae, 'eye', eyes[index]);
		expect(mae).toBeLessThan(3);
		eyes[index].forEach((value, i) => expect(value).toBeCloseTo(eyes[0][i], 4));
	}
});

test('direct split link suppresses the workbench, all stations hold isolation and overview restores it', async ({
	page
}) => {
	await page.goto('/showcase/workbench/zyklop-speed/?stage-test=1#zyklop-kugelarretierung');
	await settled(page);
	for (const id of [
		'zyklop-kugelarretierung',
		'zyklop-schnelldreher',
		'zyklop-schraubendreher',
		'zyklop-frei-schwenkbar',
		'zyklop-umschaltbar',
		'zyklop-niedriger-rueckschwenkwinkel'
	]) {
		await page
			.locator('#' + id)
			.first()
			.evaluate((n) => n.scrollIntoView({ block: 'center' }));
		await page.waitForTimeout(600);
		await expect.poll(async () => (await stats(page))?.background).toBe(0);
	}
	await page.evaluate(() => window.__stageVisualTest!.previewEnvironmentMode!('background'));
	await expect.poll(async () => (await stats(page))?.background).toBe(1);
	expect((await stats(page))?.support).toBe(0);
	await page.screenshot({ path: test.info().outputPath('background-only.png') });
	await page.evaluate(() => window.__stageVisualTest!.previewEnvironmentMode!('isolate'));
	await page.evaluate(() => scrollTo(0, 0));
	await expect.poll(async () => (await stats(page))?.support).toBe(1);
});

test('direct desk excludes unowned accessories and legacy pages keep their own presentation', async ({
	page
}) => {
	const requests: string[] = [];
	page.on('request', (req) => requests.push(req.url()));
	await page.goto('/showcase/consumer/logitech-m750/?stage-test=1');
	await settled(page);
	expect(requests.some((url) => url.includes('/desk-frame.glb'))).toBe(true);
	expect(requests.some((url) => url.includes('/home-office.glb'))).toBe(false);
	await page.goto('/showcase/consumer/logitech-brio-500/?stage-test=1');
	await settled(page);
	expect(requests.some((url) => url.includes('/home-office.glb'))).toBe(true);
	await page.goto('/showcase/industrial/wurm-asv101/?stage-test=1');
	await expect
		.poll(() =>
			page.evaluate(() => window.__stageVisualTest?.getCatalogPresentation()?.representations.hero)
		)
		.toBe('high');
	expect(await stats(page)).toBeUndefined();
	expect(requests.some((url) => /\/(?:hall|industrial)\.(?:hdr|loghdr\.webp)/.test(url))).toBe(
		false
	);
});
test('industrial direct dark detail keeps an adjusted camera and the static shadow atlas', async ({
	page
}, info) => {
	await page.addInitScript(() => sessionStorage.setItem('spatial-elements-theme', 'dark'));
	await page.goto('/showcase/industrial/item-workstation/?stage-test=1');
	await settled(page);
	await page.evaluate(() => window.__stageVisualTest!.setView({ azimuth: 35 }));
	const start = (await stats(page))!;
	expect(start.shadows).toBe(0);
	await expect(page.locator('[data-ps-theme="dark"]').first()).toBeAttached();
	for (const theme of ['Light', 'Dark']) {
		await page.getByRole('button', { name: theme, exact: true }).first().click();
		await expect(
			page.locator('[data-ps-theme="' + theme.toLowerCase() + '"]').first()
		).toBeAttached();
		await page.evaluate(() => window.__stageVisualTest!.settle(16));
		const current = (await stats(page))!;
		expect(current.shadows).toBe(0);
		current.eye.forEach((value, i) => expect(value).toBeCloseTo(start.eye[i], 4));
		await page.screenshot({ path: info.outputPath('desk-' + theme + '.png') });
	}
});

test('shelf settles at rest and keeps the modelled hall throughout a full orbit', async ({
	page
}, info) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.addInitScript(() =>
		window.addEventListener('deviceorientation', (e) => e.stopImmediatePropagation(), true)
	);
	const requests: string[] = [];
	page.on('request', (req) => requests.push(req.url()));
	await page.goto('/showcase/industrial/item-shelving/?stage-test=1');
	await settled(page);
	await expect.poll(async () => (await stats(page))?.support).toBe(1);
	await expect
		.poll(() =>
			page.evaluate(() => {
				const activity = window.__stageVisualTest!.getRenderActivity();
				return activity && !activity.animationActive && !activity.pendingRenderFrame;
			})
		)
		.toBe(true);
	const initial = (await stats(page))!;
	await page.waitForTimeout(500);
	expect(await stats(page)).toMatchObject({ passes: initial.passes, shadows: initial.shadows });
	expect(requests.some((url) => url.endsWith('/assembly-hall.glb'))).toBe(true);
	expect(requests.some((url) => url.endsWith('/assembly-floor.webp'))).toBe(true);
	expect(requests.some((url) => url.endsWith('/environments/industrial.loghdr.webp'))).toBe(true);
	// An older atlas has a different projection centre. Keep the URL tied to
	// the bytes even across visits with a populated browser cache.
	const atlas = await readFile('apps/website/static/assets/showcase/hero/assembly-shadows.webp');
	const revision = createHash('sha256').update(atlas).digest('hex').slice(0, 16);
	expect(
		requests
			.filter((url) => url.includes('/assembly-shadows.webp'))
			.map((url) => new URL(url).search)
	).toEqual(['?v=' + revision]);
	expect(initial.shadows).toBe(0);
	expect(requests.some((url) => url.endsWith('/hall.webp'))).toBe(false);
	for (const azimuth of [45, 90, 135, 180, 225, 270, 315, 360]) {
		await page.evaluate((azimuth) => window.__stageVisualTest!.setView({ azimuth }), azimuth);
		expect(await stats(page)).toMatchObject({ support: 1, background: 1, validity: 1 });
		if (azimuth === 180) await page.screenshot({ path: info.outputPath('hall-reverse.png') });
	}
	await page.evaluate(() => window.__stageVisualTest!.setView({ polar: 55 }));
	expect(await stats(page)).toMatchObject({ support: 0, background: 1 });
	await page.screenshot({ path: info.outputPath('hall-underneath.png') });
	await page.evaluate(() => window.__stageVisualTest!.setView({ zoom: 1 }));
	await page.screenshot({ path: info.outputPath('hall-close.png') });
	await page.evaluate(() => window.__stageVisualTest!.setView({}));
	const restored = (await stats(page))!;
	expect(restored.support).toBe(1);
	restored.eye.forEach((value, i) => expect(value).toBeCloseTo(initial.eye[i], 4));
});

test('the watch keeps its studio light and green backdrop while only the hero needs the tray', async ({
	page
}) => {
	const requests: string[] = [];
	page.on('request', (request) => requests.push(request.url()));
	const tray = () => requests.some((url) => url.includes('black_walnut_veneer_01'));
	await page.goto('/showcase/exclusive/chronograph/?stage-test=1');
	await settled(page);
	expect(await stats(page)).toMatchObject({ support: 0, background: 1 });
	expect(requests.some((url) => url.endsWith('/environments/studio.loghdr.webp'))).toBe(true);
	expect(tray()).toBe(false);
	await page.goto('/showcase/exclusive/?stage-test=1');
	const hero = page.locator('[data-spatial-hero][data-ready=true]');
	await hero.waitFor({ timeout: 45000 });
	expect(tray()).toBe(true);
	await hero
		.locator('[data-hero-link="0"]')
		.evaluate((node) => (node as HTMLAnchorElement).click());
	await page.waitForURL((u) => u.pathname.endsWith('/chronograph/'));
	await settled(page);
	expect(await stats(page)).toMatchObject({ support: 0, background: 1 });
	await page.goBack();
	await hero.waitFor();
	await expect(page.locator('[data-environment-flight]')).toHaveCount(0);
});

test('all three tabletops retain their modelled room from below and recover on return', async ({
	page
}) => {
	const resources = new Set<string>();
	page.on('request', (request) => resources.add(new URL(request.url()).pathname));
	for (const [product, room] of [
		['playground/brick-police-maxi', 'living-room'],
		['workbench/zyklop-speed', 'workshop'],
		['consumer/logitech-brio-500', 'study']
	]) {
		await page.goto('/showcase/' + product + '/?stage-test=1');
		await settled(page);
		expect(resources.has('/assets/showcase/hero/' + room + '.glb')).toBe(true);
		expect(resources.has('/assets/playground/hero/room.loghdr.webp')).toBe(false);
		expect(await stats(page)).toMatchObject({ support: 1, background: 1 });
		await page.evaluate(() => window.__stageVisualTest!.setView({ polar: 60, azimuth: 140 }));
		expect(await stats(page)).toMatchObject({ support: 0, background: 1 });
		await page.evaluate(() => window.__stageVisualTest!.setView({}));
		expect(await stats(page)).toMatchObject({ support: 1, background: 1 });
	}
});

test('failed optional tabletop leaves the model usable', async ({ page }) => {
	await page.route('**/wood.webp', (route) => route.abort());
	await page.goto('/showcase/playground/brick-police-maxi/?stage-test=1');
	await expect
		.poll(
			() =>
				page.evaluate(
					() => window.__stageVisualTest?.getCatalogPresentation()?.representations.hero
				),
			{ timeout: 45000 }
		)
		.toBe('high');
	expect((await stats(page))?.ready).toBe(false);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced');
});

test('the studio decanter opens from its tray and returns without losing its companion', async ({
	page
}) => {
	await page.goto('/showcase/exclusive/?stage-test=1');
	const hero = page.locator('[data-spatial-hero][data-ready=true]');
	await hero.waitFor({ timeout: 45000 });
	await expect(hero.locator('[data-hero-link]')).toHaveCount(2);
	await hero
		.locator('[data-hero-link="1"]')
		.evaluate((node) => (node as HTMLAnchorElement).click());
	await page.waitForURL(/\/showcase\/exclusive\/nocturne\/$/);
	await settled(page);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nocturne Reserve');
	await expect(page.locator('.webgpu-notice')).toBeHidden();
	await expect(page.locator('body')).not.toContainText('NaN');
	await page.goBack();
	await hero.waitFor();
	await expect(page.locator('[data-environment-flight]')).toHaveCount(0);
	await expect(hero.locator('[data-hero-link="0"]')).toHaveAttribute('href', /chronograph\/$/);
});
