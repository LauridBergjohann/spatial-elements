import { expect, test, type Locator, type Page } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

const scenes = [
	['industrial', 'Built for Industry', 'item-introduction', 4],
	['workbench', 'Precision in Hand', 'collection', 4],
	['consumer', 'Everyday Tech', 'collection', 6],
	['exclusive', 'Beyond the Ordinary', 'chronograph-story', 2]
] as const;

async function expectPoster(hero: Locator) {
	const poster = hero.locator('picture img, .poster');
	await expect(poster).toBeVisible();
	const width = await poster.evaluate(async (node) => {
		const image = node instanceof HTMLImageElement ? node : new Image();
		if (image !== node) {
			const url = getComputedStyle(node).backgroundImage.match(/^url\("(.+)"\)$/)?.[1];
			if (!url) throw new Error('Missing themed hero poster');
			image.src = url;
		}
		await image.decode();
		return image.naturalWidth;
	});
	expect(width).toBeGreaterThan(0);
}

for (const [segment, title, next, count] of scenes) {
	test(`segment hero layout and reversal on ${segment}`, async ({ page }) => {
		if (!process.env.SPATIAL_GPU)
			await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
		await page.setViewportSize({ width: 1920, height: 900 });
		await page.goto('/showcase/' + segment + '/?stage-test=1');
		const hero = page.locator('[data-spatial-hero]');
		await expect(page.locator('.stage')).toHaveAttribute(
			'data-stage-state',
			process.env.SPATIAL_GPU ? 'enhanced' : 'fallback',
			{ timeout: 90000 }
		);
		await expect(hero).toHaveAttribute('data-ready', process.env.SPATIAL_GPU ? 'true' : 'false', {
			timeout: 90000
		});
		await expect(page.locator('h1')).toHaveText(title);
		await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toBeInViewport();
		await expect(hero.locator('[data-hero-link]')).toHaveCount(process.env.SPATIAL_GPU ? count : 0);
		if (segment === 'workbench') {
			await expect(hero).toHaveAttribute('data-overlay-tone', 'dark');
			const text = await hero.locator('h1').evaluate((node) => getComputedStyle(node).color);
			await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toHaveCSS('color', text);
		}
		if (segment === 'workbench' && process.env.SPATIAL_GPU) {
			const urls = await hero
				.locator('[data-hero-link]')
				.evaluateAll((nodes) => nodes.map((link) => link.getAttribute('href')?.split('/').at(-2)));
			expect(urls).toEqual(['kraftform-kompakt', 'zyklop-speed', 'kraftform-kompakt-20', 'joker']);
		}
		const order =
			segment === 'industrial'
				? [
						'item-introduction',
						'item-products',
						'example-products',
						'wurm-introduction',
						'wurm-products',
						'top-wurm-products'
					]
				: segment === 'exclusive'
					? ['chronograph-story', 'nocturne-story', 'collection']
					: ['collection', 'new-products'];
		await expect(page.locator('[data-carousel-section]')).toHaveCount(
			segment === 'exclusive' ? 0 : segment === 'industrial' ? 2 : 1
		);
		expect(
			await page
				.locator(order.map((id) => '#' + id).join(','))
				.evaluateAll((nodes) => nodes.map((n) => n.id))
		).toEqual(order);
		if (segment === 'exclusive') {
			for (const product of ['chronograph', 'nocturne']) {
				const story = page.locator('#' + product + '-story');
				await expect(story.locator('a')).toHaveAttribute(
					'href',
					'/showcase/exclusive/' + product + '/'
				);
				await story.locator('img').evaluate((node) => (node as HTMLImageElement).decode());
			}
		}
		await expect(hero.locator('.scan')).toHaveCount(process.env.SPATIAL_GPU ? 1 : 0);
		if (!process.env.SPATIAL_GPU) {
			await expectPoster(hero);
			await expect(hero.locator('.model-links')).toHaveCount(0);
		}
		const open = segment === 'exclusive' ? 900 : 600;
		await expect
			.poll(async () => (await page.locator('#' + next).boundingBox())!.y)
			.toBeCloseTo(open, 0);
		await hero.locator('.scroll').click();
		await expect(hero).toHaveAttribute('data-progress', '1.000');
		await expect
			.poll(async () => (await page.locator('#' + next).boundingBox())!.y)
			.toBeCloseTo(66, 0);
		await expect(hero.locator('.scan')).toBeHidden();
		for (const f of [0, 0.25, 0.5, 0.75, 1, 0.75, 0.5, 0.25, 0]) {
			const scroll = Math.round(f * (open - 66));
			await page.evaluate((y) => scrollTo(0, y), scroll);
			await expect(hero).toHaveAttribute('data-progress', (scroll / (open - 66)).toFixed(3));
			const box = (await hero.boundingBox())!,
				title = (await hero.locator('h1').boundingBox())!;
			expect(box.height).toBeCloseTo(open - scroll, 0);
			expect(title.x + title.width / 2).toBeCloseTo(960, 0);
			await expect
				.poll(async () => (await page.locator('#' + next).boundingBox())!.y)
				.toBeCloseTo(box.height, 0);
		}
		for (const [width, height] of [
			[1440, 1200],
			[390, 844],
			[1366, 768],
			[2560, 900]
		]) {
			await page.setViewportSize({ width, height });
			await expect
				.poll(async () => (await hero.boundingBox())!.height)
				.toBeCloseTo(segment === 'exclusive' ? height : Math.min(720, (height * 2) / 3), 0);
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
				true
			);
		}
		await page.evaluate((id) => {
			const link = document.createElement('a');
			link.href = '#' + id;
			document.querySelector('.stage-dom-layer')!.append(link);
			link.click();
			link.remove();
		}, next);
		await expect(hero).toHaveAttribute('data-progress', '1.000');
		await expect(hero).toHaveCSS('position', 'fixed');
		await page.mouse.click(15, 35);
		await expect(hero).toHaveAttribute('data-progress', '0.000');
	});
}

test('client navigation replaces the scene and shared section registrations', async ({ page }) => {
	if (!process.env.SPATIAL_GPU)
		await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.goto('/showcase/industrial/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute(
		'data-stage-state',
		process.env.SPATIAL_GPU ? 'enhanced' : 'fallback',
		{ timeout: 60000 }
	);
	for (const [segment, title, , count] of [...scenes.slice(1), scenes[0]]) {
		await page.evaluate((segment) => {
			const link = document.createElement('a');
			link.href = '/showcase/' + segment + '/?stage-test=1';
			document.body.append(link);
			link.click();
			link.remove();
		}, segment);
		await expect(page.locator('h1')).toHaveText([title]);
		await expect(page.locator('[data-spatial-hero]')).toHaveCount(1);
		if (!process.env.SPATIAL_GPU) {
			await expect(page.locator('[data-hero-link]')).toHaveCount(0);
			continue;
		}
		await expect(page.locator('[data-hero-link]')).toHaveCount(count);
		await expect(page.locator('[data-hero-link]').first()).toHaveAttribute(
			'href',
			new RegExp('/showcase/' + segment + '/')
		);
		if (process.env.SPATIAL_GPU)
			await expect(page.locator('[data-spatial-hero]')).toHaveAttribute('data-ready', 'true', {
				timeout: 60000
			});
	}
});

test('a failed hall model leaves an accessible poster and a live carousel', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	await page.route('**/assets/showcase/hero/assembly-hall.glb', (route) =>
		route.fulfill({ status: 404, body: '' })
	);
	const failed = page.waitForEvent('console', {
		predicate: (message) => message.text().includes('Spatial hero could not load'),
		timeout: 60000
	});
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/showcase/industrial/?stage-test=1');
	await failed;
	const hero = page.locator('[data-spatial-hero]');
	await expect(hero).toHaveAttribute('data-ready', 'false');
	await expectPoster(hero);
	await expect(hero.locator('.scan')).toHaveCount(0);
	expect((await hero.boundingBox())!.height).toBeCloseTo(600, 0);
	// The first carousel follows the four components. Its models load on approach.
	const selected = page.locator('[data-carousel-section] .selected').first();
	await page.locator('[data-carousel-section]').first().evaluate((section) => {
		window.scrollBy(0, section.getBoundingClientRect().top - 80);
	});
	await expect(selected).toBeInViewport();
	await expect(selected).toHaveAttribute('data-catalog-model-ready', '', { timeout: 60000 });
	await expect(hero.locator('.model-links')).toHaveCount(0);
	const card = page.locator(
		'#item-products [data-catalog-card][data-spatial-element-id="item-profile"]'
	);
	await page.mouse.wheel(0, (await card.boundingBox())!.y - 160);
	await expect(card).toBeInViewport({ ratio: 0.99 });
	await card.locator('a.primary-link').click();
	await expect(page).toHaveURL(/\/industrial\/item-profile\//);
});

// Sample the centre of the model frame in viewport pixels before it flies to the detail.
async function monitorFlight(page: Page) {
	await page.evaluate(() => {
		const trace: number[] = [];
		(window as any).flight = trace;
		const sample = () => {
			const pose = window.__stageVisualTest?.getSpatialCapture();
			const point = window.__stageVisualTest?.getCatalogPresentation()?.handoffPoint;
			if (pose && pose.projection[15] && pose.progress < 0.6)
				trace.push(((1 - pose.projection[13] / pose.projection[15]) * innerHeight) / 2);
			else if (point) trace.push(point.y);
			if (trace.length === 0) requestAnimationFrame(sample);
		};
		sample();
	});
}

for (const [segment, id, index] of [
	['industrial', 'item-workstation', 1],
	['workbench', 'joker', 3]
] as const) {
	test(`same product flies from the activated hero or carousel on ${segment}`, async ({ page }) => {
		test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
		test.setTimeout(150000);
		await page.setViewportSize({ width: 1920, height: 1200 });
		const url = '/showcase/' + segment + '/?stage-test=1';
		await page.goto(url);
		const hero = page.locator('[data-spatial-hero]');
		const ready = async () => {
			await expect(hero).toHaveAttribute('data-ready', 'true', { timeout: 60000 });
			await expect(page.locator('[data-catalog-transition]')).toHaveCount(0);
		};
		await ready();
		const cycle = async (y: number, activate: () => Promise<void>, origin: 'hero' | 'carousel') => {
			const scrollBefore = await page.evaluate(() => scrollY);
			await monitorFlight(page);
			await activate();
			await expect(page).toHaveURL(new RegExp('/' + id + '/'));
			await expect
				.poll(() => page.evaluate(() => (window as any).flight?.length ?? 0))
				.toBeGreaterThan(0);
			const start = await page.evaluate(() => (window as any).flight[0]);
			if (origin === 'hero') expect(start).toBeLessThan(y);
			else expect(start).toBeGreaterThan(y);
			await expect(page.locator('[data-catalog-transition]')).toHaveCount(0);
			await page.evaluate(() => {
				const stage = document.querySelector<HTMLElement>('.stage')!;
				const observer = new MutationObserver(() => {
					if (stage.dataset.catalogTransition !== 'animating') return;
					(window as any).returnRecipe = stage.dataset.catalogRecipe;
					observer.disconnect();
				});
				(window as any).returnRecipe = undefined;
				observer.observe(stage, { attributes: true, attributeFilter: ['data-catalog-transition'] });
			});
			await page.goBack();
			await ready();
			expect(await page.evaluate(() => (window as any).returnRecipe)).toBe(
				origin === 'hero' ? 'hero-to-list' : 'hero-to-carousel'
			);
			await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(scrollBefore, 0);
		};
		const link = hero.locator('[data-hero-link="' + index + '"]');
		const point = (await link.boundingBox())!;
		// The anchor sits above the projected bounds. Aim at the back panel or the Joker shaft.
		const xy = { x: point.x, y: point.y + (segment === 'industrial' ? 165 : 36) };
		await page.mouse.move(xy.x, xy.y);
		await expect
			.poll(() => page.evaluate(() => window.__stageVisualTest!.getVisibilityStats().hero?.hovered))
			.toBe(index);
		await cycle(720, () => page.mouse.click(xy.x, xy.y), 'hero');
		const carousel = page.locator('[data-carousel-section]').first();
		await carousel.evaluate((node) => scrollBy(0, node.getBoundingClientRect().top - 80));
		await expect(hero).toHaveAttribute('data-progress', '1.000');
		const selected = carousel.locator('.carousel-spatial-element.selected');
		await page.mouse.move(900, 900);
		const motion = () =>
			page.evaluate(() => window.__stageVisualTest!.getVisibilityStats().hero!.motion);
		const before = await motion();
		await page.mouse.move(580, 925);
		expect(await motion()).toEqual(before);
		await carousel
			.locator('.controls button')
			.nth(segment === 'industrial' ? 2 : 1)
			.evaluate((n) => (n as HTMLButtonElement).click());
		const summary = selected.locator('.panel-copy');
		await expect(summary).toHaveAttribute('href', new RegExp('/' + id + '/'));
		await expect(selected).toHaveAttribute('data-catalog-model-ready', '');
		await page.evaluate(() => window.__stageVisualTest!.settle(30));
		await cycle(80, () => summary.click(), 'carousel');
	});
}

test('open shelving gaps accept touch and the detail controls use Page Sections tips', async ({
	browser
}) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, hasTouch: true });
	try {
		await page.goto('/showcase/industrial/?stage-test=1');
		const hero = page.locator('[data-spatial-hero]');
		await expect(hero).toHaveAttribute('data-ready', 'true', { timeout: 60000 });
		const anchor = (await hero.locator('[data-hero-link="0"]').boundingBox())!;
		// In the opening between the top two shelves, clear of the vertical posts.
		await page.touchscreen.tap(anchor.x, anchor.y + 55);
		await expect(page).toHaveURL(/item-shelving/);
		await expect(page.locator('[data-catalog-transition]')).toHaveCount(0);
		const help = page.getByRole('button', { name: '3D controls', exact: true });
		const overview = page
			.locator('[data-spatial-element-tab-list="panel"] [href="#overview"]')
			.first();
		for (const [control, label] of [
			[help, '3D controls'],
			[overview, 'To overview']
		] as const) {
			await expect(control).toBeVisible();
			await expect(control).not.toHaveAttribute('title');
			await control.hover();
			await expect(page.getByRole('tooltip')).toHaveText(label);
		}
		await expect(page.locator('[data-spatial-element-help]')).not.toBeVisible();
	} finally {
		await page.close();
	}
});

test('direct industrial detail returns through the breadcrumb and menu without moving the trail', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	test.setTimeout(120000);
	await page.setViewportSize({ width: 1700, height: 1024 });
	await page.goto('/showcase/industrial/item-workstation/?stage-test=1');
	const stage = page.locator('.stage');
	await expect(stage).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	await page.evaluate(() => window.__stageVisualTest!.settle(16));
	const origin = () => page.locator('.breadcrumbs a').first().evaluate(el => {
		const { x, y } = el.getBoundingClientRect();
		return [x, y];
	});
	const home = await origin();
	await page.locator('.breadcrumbs a[href="/showcase/industrial/"]').click();
	await expect(stage).toHaveAttribute('data-catalog-transition-decision', 'animating');
	await expect(page.locator('[data-catalog-transition]')).toHaveCount(0);
	await expect(page.locator('[data-spatial-hero]')).toHaveAttribute('data-ready', 'true');
	expect(await origin()).toEqual(home);
	// A direct visit has no card occurrence in its history. The visible
	// destination must be resolved from the mounted collection.
	await page.evaluate(() => {
		const observer = new MutationObserver(() => {
			if (!document.querySelector('[data-scene-layer="flight"]')) return;
			observer.disconnect();
			document.documentElement.dataset.observedFlight = 'true';
		});
		observer.observe(document.body, { childList: true, subtree: true });
	});
	await page.locator('[data-spatial-shell-menu] a[href="/showcase/"]:visible').first().click();
	await expect(page.locator('html')).toHaveAttribute('data-observed-flight', 'true');
	await expect(page.locator('[data-scene-layer="flight"]')).toHaveCount(0);
	await expect(page.locator('.stage-webgpu-background')).toHaveCSS('visibility', 'hidden');
	expect(await origin()).toEqual(home);
});

test('portrait assembly uses stacked regions and reuses the current history entry', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	await page.setViewportSize({ width: 1024, height: 1366 });
	await page.goto('/showcase/industrial/item-workstation/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	const count = await page.evaluate(() => history.length);
	await page.locator('[data-spatial-element-tab-id="assembly-instructions"]:visible').first()
		.evaluate(el => (el as HTMLElement).click());
	await expect(page).toHaveURL(/#assembly-instructions$/);
	expect(await page.evaluate(() => history.length)).toBe(count);
	const section = page.locator('[data-spatial-split-compact] [data-spatial-assembly-section]');
	await expect(section).toBeInViewport();
	expect(await section.evaluate(el => {
		const model = el.querySelector('.spatial-split-model-region')!.getBoundingClientRect();
		const content = el.querySelector('.spatial-split-content')!.getBoundingClientRect();
		return model.height > 0 && model.bottom <= content.top;
	})).toBe(true);
});

test('consumer photo participates in discovery and follows a regular external link', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.setViewportSize({ width: 1920, height: 1000 });
	const url = 'https://www.bergjohann.com/';
	await page.route(url, route => route.fulfill({ contentType: 'text/html', body: 'Photo destination' }));
	const hero = page.locator('[data-spatial-hero]');
	const stats = () => page.evaluate(() => window.__stageVisualTest!.getVisibilityStats().hero!);
	const link = hero.getByRole('link', { name: 'Visit bergjohann.com' });
	await page.goto('/showcase/consumer/?stage-test=1');
	await expect(link).toBeVisible({ timeout: 60000 });
	await expect(link).toHaveAttribute('href', url);
	await hero.locator('.scan').click();
	await expect.poll(async () => (await stats()).highlight.visible).toBe(6);
	const pos = (await link.boundingBox())!;
	await page.mouse.move(pos.x, pos.y + 46);
	await expect(page.getByRole('tooltip')).toHaveText('Visit bergjohann.com');
	await expect.poll(async () => (await stats()).hovered).toBe(4);
	await page.mouse.click(pos.x, pos.y + 46);
	await expect(page).toHaveURL(url);
	await page.goBack();
	await expect(link).toBeVisible({ timeout: 60000 });
	await hero.locator('[data-hero-link="3"]').focus();
	await page.keyboard.press('Tab');
	await expect(link).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(url);
});

test('pickup links two open heroes and returns on Back without a detail or duplicate model', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	test.slow();
	await page.setViewportSize({ width: 1440, height: 900 });
	const events: string[] = [];
	page.on('pageerror', error => events.push(error.message));
	await page.goto('/showcase/consumer/?stage-test=1');
	const hero = page.locator('[data-spatial-hero]');
	const link = hero.getByRole('link', { name: /Big Police Pickup Truck/ });
	await expect(link).toBeVisible({ timeout: 90000 });
	await expect(link).toHaveAttribute('href', '/showcase/playground/');
	await expect(link).toHaveAttribute('data-hero-custom', 'true');
	const travel = page.locator('canvas[data-hero-journey="brick-police-maxi"]');
	const journey = async (target: string) => {
		await expect(travel).toBeAttached();
		await expect(travel).toHaveAttribute('data-hero-direction', target === 'Everyday Tech' ? 'in' : 'out');
		await expect.poll(async () => Number(await travel.getAttribute('data-progress'))).toBeGreaterThan(0);
		await expect(page.locator('[data-catalog-transition]')).toHaveCount(0);
		await expect(travel).toHaveCount(0);
		await expect(hero).toHaveAttribute('data-ready', 'true');
		await expect(page.locator('[data-scene-layer]')).toHaveCount(0);
		await expect(page.locator('h1')).toHaveText(target);
		expect(await page.evaluate(() => scrollY)).toBe(0);
	};
	const hit = (await link.boundingBox())!;
	await page.mouse.click(hit.x, hit.y + 36);
	await expect(page).toHaveURL(/\/showcase\/playground\/$/);
	await journey('Playground');
	await expect(hero.locator('a[href$="/brick-police-maxi/"]')).toHaveCount(1);
	await page.goBack();
	await journey('Everyday Tech');
	await page.goForward();
	await journey('Playground');
	await page.goBack();
	await journey('Everyday Tech');
	await expect(page.locator('[data-hero-loading]')).toHaveCount(0);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await link.focus();
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/\/showcase\/playground\/$/);
	await expect(travel).toHaveCount(0);
	await expect(hero).toHaveAttribute('data-ready', 'true');
	expect(events).toEqual([]);
});

for (const javaScriptEnabled of [true, false]) {
	test.describe(`desk poster (JavaScript ${javaScriptEnabled})`, () => {
		test.use({ javaScriptEnabled });
		test('omits the extra pickup link', async ({ page }) => {
			await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
			await page.setViewportSize({ width: 390, height: 844 });
			await page.goto('/showcase/consumer/');
			await expect(page.locator('h1')).toHaveText('Everyday Tech');
			await expect(page.locator('[data-spatial-hero] :is(nav, details, [data-hero-link])')).toHaveCount(0);
		});
	});
}

test('hover prepares the Playground once and hands the loaded scene to navigation', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	test.slow();
	await page.setViewportSize({ width: 1440, height: 900 });
	const requests: string[] = [];
	page.on('request', request => {
		const url = new URL(request.url());
		if (url.pathname.endsWith('/brick-firestation-scene.glb')) requests.push(url.pathname);
	});
	await page.goto('/showcase/consumer/?stage-test=1');
	const hero = page.locator('[data-spatial-hero]');
	const link = hero.locator('[data-hero-custom][href="/showcase/playground/"]');
	await expect(hero).toHaveAttribute('data-ready', 'true', { timeout: 90000 });
	const prepared = () => page.evaluate(() => {
		const stats = window.__stageVisualTest!.getVisibilityStats() as { heroPreload?: { id: string; prepared: boolean } };
		return stats.heroPreload;
	});
	expect(requests).toEqual([]);
	const hit = (await link.boundingBox())!;
	await page.mouse.move(hit.x, hit.y + 36);
	await expect.poll(prepared).toEqual({ id: 'playground', prepared: true });
	await expect(page).toHaveURL(/\/consumer\//);
	await expect(page.locator('[data-hero-journey]')).toHaveCount(0);
	await expect(page.locator('h1')).toHaveText('Everyday Tech');
	await page.mouse.move(10, 10);
	await link.focus();
	expect(await prepared()).toEqual({ id: 'playground', prepared: true });
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/\/showcase\/playground\/$/);
	await expect(page.locator('[data-hero-journey]')).toBeAttached();
	await expect(hero).toHaveAttribute('data-ready', 'true');
	await expect(page.locator('[data-hero-journey]')).toHaveCount(0);
	expect(await prepared()).toBeNull();
	expect(requests).toHaveLength(1);
});

test('pickup acknowledges a slow scene and loads the detailed hero only after arrival', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	test.slow();
	await page.setViewportSize({ width: 1440, height: 900 });
	let release!: () => void;
	const gate = new Promise<void>(resolve => { release = resolve; });
	const errors: string[] = [];
	page.on('pageerror', error => errors.push(error.message));
	let releaseDetail!: () => void;
	const detail = new Promise<void>(resolve => { releaseDetail = resolve; });
	let requested = false;
	await page.route('**/brick-firestation-high.glb', async route => {
		requested = true;
		await detail;
		await route.continue();
	});
	await page.route('**/brick-firestation-scene.glb', async route => {
		await gate;
		await route.continue();
	});
	await page.goto('/showcase/consumer/?stage-test=1');
	const hero = page.locator('[data-spatial-hero]');
	const link = hero.locator('[data-hero-custom][href="/showcase/playground/"]');
	await expect(hero).toHaveAttribute('data-ready', 'true', { timeout: 90000 });
	const hit = (await link.boundingBox())!;
	await page.mouse.move(hit.x, hit.y + 36);
	await page.mouse.click(hit.x, hit.y + 36);
	const wait = page.locator('[data-hero-loading]');
	try {
		await expect(wait).toHaveCSS('opacity', '1');
		await expect(page.locator('[data-navigation-feedback]')).toHaveCount(0);
		expect(requested).toBe(false);
	} finally {
		release();
	}
	await expect(page.locator('[data-hero-journey][data-progress]')).toBeAttached({ timeout: 45000 });
	await expect(wait).toHaveCount(0);
	await expect(page.locator('[data-hero-journey]')).toHaveCount(0);
	await expect.poll(() => requested).toBe(true);
	try {
		// Hover the last placement first. Its outline slot exists before
		// those of the intermediate models when the High meshes replace them.
		// The trailer is well below its roof antenna, which sets the top of
		// the projected link. Aim at its side in this fixed desktop viewport.
		await page.mouse.move(1100, 478);
		await expect.poll(() => page.evaluate(() =>
			window.__stageVisualTest!.getVisibilityStats().hero?.hovered
		)).toBe(5);
	} finally {
		releaseDetail();
	}
	await expect.poll(() => page.evaluate(() => {
		const stats = window.__stageVisualTest!.getVisibilityStats() as {
			hero?: { previewModels: number };
			heroRetained?: { id: string };
		};
		return [stats.hero?.previewModels, stats.heroRetained?.id, !!document.querySelector('[data-hero-preview]')];
	}), { timeout: 60000 }).toEqual([0, 'consumer', false]);
	expect(errors).toEqual([]);
});

test('main menu and ordinary links including breadcrumbs connect the open heroes on a direct visit', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	test.slow();
	await page.setViewportSize({ width: 1700, height: 900 });
	await page.addInitScript(() => sessionStorage.setItem('spatial-elements-theme', 'dark'));
	const errors: string[] = [];
	page.on('pageerror', error => errors.push(error.message));
	await page.goto('/showcase/playground/?stage-test=1');
	await expect(page.locator('[data-ps-theme=dark] .stage')).toBeVisible();
	const hero = page.locator('[data-spatial-hero]');
	const travel = page.locator('[data-hero-journey="brick-police-maxi"]');
	const ready = () => expect(hero).toHaveAttribute('data-ready', 'true', { timeout: 90000 });
	const cross = async (direction: 'in' | 'out', title: string) => {
		await expect(travel).toHaveAttribute('data-hero-direction', direction, { timeout: 30000 });
		await expect(travel).toHaveAttribute('data-progress', /0\.[0-9]+/);
		await expect(travel).toHaveCount(0, { timeout: 30000 });
		await expect(page.locator('h1')).toHaveText(title);
		await ready();
	};
	await ready();
	await page.locator('.desktop-menu [data-menu-id="showcase"]').hover();
	const desk = page.locator('a[href="/showcase/consumer/"]:visible').first();
	await desk.hover();
	await desk.click();
	await cross('in', 'Everyday Tech');
	// Both routes are siblings. Exercise a plain same-origin link without
	// changing the public breadcrumb hierarchy or adding hero data attributes.
	await page.evaluate(() => {
		const link = document.createElement('a');
		link.href = '/showcase/playground/';
		link.textContent = 'Playground link';
		link.style.cssText = 'position:fixed;top:110px;left:8px;z-index:10000';
		document.body.append(link);
	});
	const plain = page.getByRole('link', { name: 'Playground link', exact: true });
	await plain.focus();
	await page.keyboard.press('Enter');
	await cross('out', 'Playground');
	// Supply a hero destination to the real breadcrumb for this test only.
	const crumb = page.locator('.breadcrumbs').getByRole('link', { name: 'Showcase', exact: true });
	await crumb.evaluate(node => node.setAttribute('href', '/showcase/consumer/'));
	await crumb.click();
	await cross('in', 'Everyday Tech');
	expect(errors).toEqual([]);
});

test('optional frame diagnostics observe the live desk and keep the links usable', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	test.slow();
	const errors: string[] = [];
	page.on('pageerror', error => errors.push(error.message));
	await page.goto('/showcase/consumer/?diagnostics=1');
	await expect(page.locator('[data-spatial-hero]')).toHaveAttribute('data-ready', 'true', { timeout: 90000 });
	const meter = page.locator('[data-stage-diagnostics]');
	await page.mouse.move(700, 400);
	await page.mouse.move(900, 450, { steps: 12 });
	await expect(meter).toContainText('draws');
	await expect(meter).toContainText('brick-police-maxi');
	await expect(meter).toHaveCSS('pointer-events', 'none');
	await expect(page.locator('[data-hero-custom][href="/showcase/playground/"]')).toBeVisible();
	expect(errors).toEqual([]);
});
