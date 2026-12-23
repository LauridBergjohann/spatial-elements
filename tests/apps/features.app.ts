import { test, expect, type Page } from '@playwright/test';

const chapters = {
	'/features/': 'foundations content-pages detail-pages explore',
	'/features/foundations/':
		'one-journey-across-multiple-pages made-for-every-screen light-and-dark-right-into-the-scene materials-down-to-the-finest-detail a-scene-that-responds-to-you multiple-devices-multiple-inputs made-for-everyone',
	'/features/content-pages/':
		'page-sections spatial-hero-section spatial-carousel-section spatial-card-grid-section',
	'/features/detail-pages/':
		'product-overview submenu-and-scroll-header spatial-feature-sections spatial-assembly-section spatial-inspection-section'
};
const tours = {
	foundations: [0, 26, 52, 68, 89, 105],
	'content-pages': [0, 21, 37, 63, 89, 115],
	'detail-pages': [0, 16, 27, 43, 59, 75]
};
const sidebar = '.ps-left-sidebar nav[aria-label="Feature pages"]';
const toc = '.ps-content-menu-slot .desktop nav';

// The menu is already in the static HTML before scroll restoration switches to the stage.
async function waitForStage(page: Page) {
	if (process.env.SPATIAL_GPU)
		await expect(page.locator('.stage[data-stage-state=enhanced]')).toBeVisible({ timeout: 60000 });
}

test('Static feature pages expose the catalogue, actions, comparisons and native playback', async ({
	browser,
	baseURL
}) => {
	const page = await browser.newPage({
		baseURL,
		javaScriptEnabled: false,
		viewport: { width: 390, height: 844 }
	});
	const targets = new Set<string>();
	try {
		for (const [path, list] of Object.entries(chapters)) {
			const response = await page.goto(path);
			expect(response?.status()).toBe(200);
			const ids = list.split(' ');
			const examples = path.endsWith('foundations/')
				? 12
				: path.endsWith('content-pages/')
					? 8
					: path.endsWith('detail-pages/')
						? 13
						: 0;
			await expect(page.locator('h1')).toHaveCount(1);
			expect(
				await page
					.locator('.ps-page-content section:has(h2)')
					.evaluateAll((rows) => rows.map((r) => r.id))
			).toEqual(ids);
			const all = await page.locator('[id]').evaluateAll((nodes) => nodes.map((n) => n.id));
			expect(all.filter((id, i) => all.indexOf(id) !== i)).toEqual([]);
			const hrefs = await page
				.locator(sidebar + ' a')
				.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('href')));
			expect(hrefs).toEqual(Object.keys(chapters));
			await expect(page.locator(sidebar + ' [aria-current=page]')).toHaveAttribute('href', path);
			if (path === '/features/') {
				for (const [id, times] of Object.entries(tours)) {
					const links = page.locator('#' + id + ' .ps-video-chapters a[href*=".mp4#t="]');
					expect(
						await links.evaluateAll((nodes) =>
							nodes.map((n) => new URL((n as HTMLAnchorElement).href).hash)
						)
					).toEqual(times.slice(0, -1).map((time) => '#t=' + time));
				}
				for (const url of Object.keys(chapters).slice(1)) {
					await expect(page.locator('.ps-page-content a[href="' + url + '"]')).toHaveCount(1);
				}
			}
			await expect(
				page.locator('video:not([controls]), video[autoplay],.ps-comparison .inactive')
			).toHaveCount(0);
			await expect(page.locator('.ps-comparison .layer img')).toHaveCount(
				path.endsWith('foundations/') ? 6 : path.endsWith('detail-pages/') ? 2 : 0
			);
			const actions = page.locator('.row > .actions > .links');
			await expect(actions).toHaveCount(examples);
			for (const links of await actions.all()) {
				await expect(
					links
						.locator(
							'a[href^="/showcase/"],a[href="https://page-sections.bergjohann.com/sections/"]'
						)
						.first()
				).toBeVisible();
				await expect(links.locator('a[href^="/docs/"] svg.lucide-book-text').first()).toBeVisible();
				const labels = (await links.locator('a').allTextContents()).map((text) => text.trim());
				expect(
					labels.every((label) => label && !/^(try in showcase|documentation)$/i.test(label))
				).toBe(true);
				expect(new Set(labels).size).toBe(labels.length);
			}
			if (path.endsWith('foundations/')) {
				await expect(
					page.locator('#one-journey-across-multiple-pages .links a[href^="/showcase/"]')
				).toHaveCount(2);
				await expect(
					page.locator('#light-and-dark-right-into-the-scene .links a[href^="/docs/"]')
				).toHaveCount(2);
			}
			expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
			for (const href of await page
				.locator('.ps-page-content')
				.evaluate((el) =>
					Array.from(el.querySelectorAll('a,img,video')).flatMap((n) =>
						['href', 'src', 'poster'].map((a) => n.getAttribute(a) ?? '')
					)
				)) {
				if (href.startsWith('/')) targets.add(href);
			}
		}
		await expect(page.locator('#offline, .ps-document-preview')).toHaveCount(0);
		const html = new Map<string, string>();
		for (const target of targets) {
			const [path, id] = target.split('#');
			if (path.startsWith('/assets/')) {
				expect((await page.request.head(path)).ok(), target).toBe(true);
				continue;
			}
			if (!html.has(path)) {
				const res = await page.request.get(path);
				expect(res.ok(), target).toBe(true);
				html.set(path, await res.text());
			}
			if (id) expect(html.get(path), target).toContain('id="' + id + '"');
		}
	} finally {
		await page.close();
	}
});

test('The content chapter separates the hero and card types and continues the reading path', async ({
	page
}) => {
	const next = page.getByRole('navigation', { name: 'Continue reading' });
	await page.goto('/features/foundations/');
	await expect(next.locator('a strong')).toHaveText(['Content pages', 'Detail pages']);
	await page.goto('/features/content-pages/');
	await expect(page.locator('#page-heading nav a')).toHaveCount(2);
	await expect(page.locator('#page-heading nav a').first()).toHaveAttribute('href', '/showcase/');
	await expect(page.locator('#page-heading nav a').last()).toHaveAttribute(
		'href',
		'/showcase/industrial/'
	);
	await expect(page.locator('#page-sections img')).toHaveAttribute(
		'src',
		'/assets/features/section-layouts.svg'
	);
	await expect(page.locator('#spatial-hero-section h3')).toHaveText([
		'Explore the scene from different angles',
		'Move between two scenes',
		'Discover interactive products',
		'Compact scroll header'
	]);
	await expect(page.locator('#explore-the-scene-from-different-angles video')).toHaveAttribute(
		'src',
		'/assets/features/hover.mp4'
	);
	const flight = page.locator('#move-between-two-scenes');
	await expect(flight.locator('video')).toHaveAttribute('src', '/assets/features/hero-journey.mp4');
	await expect(flight.locator('a[href="/showcase/consumer/"]')).toHaveCount(1);
	await expect(flight.locator('a[href="/docs/sections/hero/#reusable-scenes"]')).toHaveCount(1);
	await expect(page.locator('#discover-interactive-products video')).toHaveAccessibleName(
		/Chronograph and Nocturne Reserve/
	);
	await expect(
		page.locator('#discover-interactive-products a[href="/showcase/exclusive/"]')
	).toHaveCount(1);
	await expect(page.locator('#spatial-card-grid-section h3')).toHaveText([
		'Product cards',
		'Scene cards'
	]);
	await expect(
		page.locator(
			'#spatial-card-grid-section a[href="https://page-sections.bergjohann.com/sections/card-grid/"]'
		)
	).toHaveCount(1);
	await expect(page.locator('#from-collection-to-detail')).toHaveCount(0);
	await expect(next.locator('a strong')).toHaveText(['Foundations', 'Detail pages']);
	await waitForStage(page);
	// The fixed stage translates the document, so native scrollIntoView cannot reach the last row.
	const detail = next.locator('a').last();
	await page.mouse.move(650, 400);
	await page.mouse.wheel(
		0,
		await detail.evaluate((el) => el.getBoundingClientRect().top - innerHeight / 2)
	);
	await expect(detail).toBeInViewport({ ratio: 0.99 });
	await detail.click();
	await expect(page.locator('h1')).toHaveText('Detail pages');
});

test('Detail pages group the product overview, assembly and inspection and align the demos', async ({
	page
}) => {
	await page.setViewportSize({ width: 1920, height: 940 });
	await page.goto('/features/detail-pages/');
	for (const [id, topics] of Object.entries({
		'product-overview': [
			'media-rail-and-views',
			'properties-panel',
			'zoom-and-adaptive-controls',
			'interactive-minimap'
		],
		'spatial-assembly-section': [
			'step-by-step',
			'focus-on-new-parts',
			'find-a-parts-assembly-step',
			'leave-and-resume-a-build'
		],
		'spatial-inspection-section': [
			'from-connections-to-part-lists',
			'outlines-and-hidden-parts',
			'fullscreen-exploration'
		]
	})) {
		expect(
			await page
				.locator('#' + id + ' h3')
				.evaluateAll((nodes) => nodes.map((el) => el.closest('section')?.id))
		).toEqual(topics);
	}
	await expect(
		page.locator('#properties-panel a[href="/features/content-pages/#spatial-carousel-section"]')
	).toHaveCount(1);
	const focus = page.locator('#focus-on-new-parts .ps-comparison input[type=range]');
	await expect(focus).toHaveValue('64');
	await focus.press('ArrowRight');
	await expect(focus).toHaveValue('65');
	await expect(page.locator('#from-connections-to-part-lists a[href^="/showcase/"]')).toHaveCount(
		3
	);
	const demos = page.locator('.row .visual video,.row .visual .ps-comparison');
	await expect(demos).toHaveCount(13);
	for (const width of [1920, 1280, 390]) {
		await page.setViewportSize({ width, height: 940 });
		const sizes = await demos.evaluateAll((nodes) =>
			nodes.map((el) => el.getBoundingClientRect().width)
		);
		expect(Math.min(...sizes)).toBeGreaterThan(240);
		expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThan(2);
	}
});

test('The home page links a quick install to the complete getting started guide', async ({
	page
}) => {
	await page.setViewportSize({ width: 1920, height: 940 });
	await page.goto('/');
	const intro = page.locator('#getting-started');
	await expect(intro.locator('h3')).toHaveCount(0);
	await expect(intro).toContainText('npm install @spatial-elements/sveltekit');
	await expect(intro.locator('a[href="/docs/getting-started/diy/"]')).toHaveCount(1);
	await expect(page.locator('#techstack .ps-feature[href]')).toHaveCount(9);
	await page.goto('/getting-started/');
	await expect(page).toHaveURL(/\/docs\/getting-started\/$/);
	await page.getByRole('link', { name: 'Build it yourself', exact: true }).click();
	await expect(page).toHaveURL(/\/docs\/getting-started\/diy\/$/);
	await expect(page.locator('#install')).toContainText('npx sv create');
	await expect(page.locator('#detail')).toContainText('SpatialElementPage');
	await expect(page.locator('#collection')).toContainText('SpatialCardGridSection');
	await expect(page.locator('#assets a[download]')).toHaveCount(4);
});

test('Feature navigation follows Docs and registers only this chapter in reading order', async ({
	page
}) => {
	await page.setViewportSize({ width: 1920, height: 900 });
	const edges = () =>
		page.locator('.ps-left-sidebar,.ps-page-content,.ps-content-menu-slot').evaluateAll((nodes) =>
			nodes.map((n) => {
				const r = n.getBoundingClientRect();
				return [r.left, r.right];
			})
		);
	await page.goto('/docs/');
	await expect(page.locator(toc)).toHaveCount(0);
	const overviewFrame = await edges();
	await page.goto('/docs/getting-started/diy/');
	await expect(page.locator(toc)).toBeVisible();
	await expect(
		page.locator('.ps-left-sidebar nav[aria-label="Documentation chapters"]')
	).toBeVisible();
	await expect(page.locator(sidebar)).toHaveCount(0);
	const frame = await edges();
	for (const path of Object.keys(chapters)) {
		await page.goto(path);
		if (path === '/features/') {
			await expect(page.locator(toc)).toHaveCount(0);
			expect(await edges()).toEqual(overviewFrame);
			await expect(page.locator(sidebar + ' [aria-current=page]')).toHaveText('Overview');
			await expect(page.locator('video')).toHaveCount(3);
			continue;
		}
		await expect(page.locator(toc)).toBeVisible();
		expect(await edges()).toEqual(frame);
		expect(
			await page
				.locator(toc + ' a')
				.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('href')))
		).toEqual(
			await page
				.locator('.ps-page-content h2, .ps-page-content h3')
				.evaluateAll((headings) => headings.map((h) => '#' + h.closest('section')?.id))
		);
		await expect(page.locator(sidebar + ' summary')).toHaveCount(0);
	}
	const expectBuild = async () => {
		await expect(page).toHaveURL(/\/features\/detail-pages\/#step-by-step$/);
		await expect(page.locator(toc + ' [aria-current=location]')).toHaveAttribute(
			'href',
			'#step-by-step'
		);
		await expect(page.locator('#step-by-step h3')).toBeInViewport();
	};
	await waitForStage(page);
	await page.locator(toc + ' a[href="#step-by-step"]').press('Enter');
	await expectBuild();
	await page.reload();
	// The static heading can be visible before the menu has restored the fragment.
	await expectBuild();
	await page.locator(sidebar + ' a[href="/features/foundations/"]').click();
	await expect(page.locator('h1')).toHaveText('Foundations');
	await expect(page.locator(toc + ' [aria-current=location]')).toHaveAttribute(
		'href',
		'#one-journey-across-multiple-pages'
	);
	await page.goBack();
	await waitForStage(page);
	await expectBuild();
	await page.locator(sidebar + ' a[href="/features/"]').click();
	await expect(page.locator(sidebar + ' [aria-current=page]')).toHaveText('Overview');
	await expect(page.locator(sidebar)).toBeVisible();
	await expect(page.locator(toc)).toHaveCount(0);
});

test('Foundations groups interactions by purpose and links all four input diagrams', async ({
	page
}) => {
	await page.goto('/features/foundations/');
	await expect(page.locator('video').first()).toBeVisible();
	await expect(page.getByText(/Video demo ·|Interactive ·/)).toHaveCount(0);
	for (const [id, children] of Object.entries({
		'a-scene-that-responds-to-you': ['mouse-hover', 'device-orientation'],
		'multiple-devices-multiple-inputs': [
			'touchscreen',
			'multitouch-trackpad',
			'mouse-and-keyboard',
			'spacemouse'
		],
		'made-for-everyone': ['progressive-enhancement', 'accessibility']
	})) {
		expect(
			await page
				.locator('#' + id + ' h3')
				.evaluateAll((nodes) => nodes.map((el) => el.closest('section')?.id))
		).toEqual(children);
	}
	await expect(page.locator('#made-for-every-screen img')).toHaveCount(4);
	const links = page.locator('#multiple-devices-multiple-inputs nav a');
	await expect(links).toHaveCount(4);
	for (const link of await links.all()) {
		const href = await link.getAttribute('href');
		await expect(page.locator(href + ' video')).toHaveCount(1);
	}
	await page.setViewportSize({ width: 1920, height: 940 });
	await page.goto('/features/foundations/#multiple-devices-multiple-inputs');
	await expect(page.locator('#multiple-devices-multiple-inputs h2')).toBeInViewport();
	await links.nth(1).click();
	await expect(page.locator('#multitouch-trackpad h3')).toBeInViewport();
	const nested = page.locator(toc + ' li[data-heading-level="3"]');
	await expect(nested).toHaveCount(8);
	expect(
		await nested.first().evaluate((li) => parseFloat(getComputedStyle(li).marginInlineStart))
	).toBeGreaterThan(0);
	await nested.locator('a[href="#mouse-hover"]').press('Enter');
	await expect(page.locator('#mouse-hover h3')).toBeInViewport();
});

test('A mobile fragment change exposes the input heading and all four links', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/features/foundations/#multitouch-trackpad');
	await expect(page.locator('.stage-virtual-scroll-active')).toBeVisible({ timeout: 60000 });
	await expect(page.locator('#multitouch-trackpad h3')).toBeInViewport();
	await page.goto('/features/foundations/#multiple-devices-multiple-inputs');
	await expect(page.locator('#multiple-devices-multiple-inputs')).toBeFocused();
	await expect(page.locator('#multiple-devices-multiple-inputs h2')).toBeInViewport();
	await expect(page.locator('#multiple-devices-multiple-inputs nav a').last()).toBeInViewport();
});

test('Visible demos loop silently, suspend offscreen and remember a deliberate pause', async ({
	page
}) => {
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.goto('/features/');
	await waitForStage(page);
	const video = page.locator('#foundations video');
	const last = page.locator('#detail-pages video');
	// The enhanced stage translates a fixed layer. Native scrollIntoView cannot move it.
	async function scrollToDemo(target: typeof video) {
		await page.mouse.move(650, 400);
		// Avoid sending another large delta while the preceding scroll is settling.
		const distance = () =>
			target.evaluate((el) => {
				const rect = el.getBoundingClientRect();
				return Math.round(rect.top + rect.height / 2 - window.innerHeight / 2);
			});
		await page.mouse.wheel(0, await distance());
		await expect.poll(async () => Math.abs(await distance())).toBeLessThan(4);
		await expect(target).toBeInViewport({ ratio: 0.9 });
	}
	await expect
		.poll(() =>
			video.evaluate(
				(v: HTMLVideoElement) => !v.paused && v.currentTime > 0 && v.muted && v.loop && v.controls
			)
		)
		.toBe(true);
	await expect(last).toHaveJSProperty('paused', true);
	await scrollToDemo(last);
	await expect(last).toHaveJSProperty('paused', false);
	await expect(video).toHaveJSProperty('paused', true);
	await last.evaluate((v: HTMLVideoElement) => v.pause());
	await scrollToDemo(video);
	await expect(video).toHaveJSProperty('paused', false);
	await scrollToDemo(last);
	await expect(video).toHaveJSProperty('paused', true);
	await expect(last).toHaveJSProperty('paused', true);
});
test('Overview pairs a prominent guide link with each film and stacks on small screens', async ({
	page
}) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.setViewportSize({ width: 1920, height: 1080 });
	await page.goto('/features/');
	await page.locator('.ps-video-chapters button').first().waitFor();
	for (const width of [1920, 390]) {
		await page.setViewportSize({ width, height: width === 390 ? 844 : 1080 });
		for (const key of Object.keys(tours)) {
			const section = page.locator('#' + key);
			const button = section.locator('a[href="/features/' + key + '/"]');
			await expect(button).toBeVisible();
			const cta = (await button.boundingBox())!;
			const movie = (await section.locator('video').boundingBox())!;
			const heading = (await section.locator('h2').boundingBox())!;
			const rail = (await section.locator('.ps-video-chapters').boundingBox())!;
			expect(heading.y + heading.height).toBeLessThanOrEqual(cta.y);
			expect(rail.y).toBeGreaterThanOrEqual(movie.y + movie.height - 1);
			expect(rail.width).toBeCloseTo(movie.width, 0);
			if (width === 1920) {
				expect(cta.x + cta.width).toBeLessThan(movie.x);
				expect(cta.y).toBeLessThan(movie.y + movie.height);
				expect(movie.height).toBeLessThan(600);
			} else {
				expect(cta.y + cta.height).toBeLessThan(movie.y);
				expect(movie.width).toBeGreaterThan(340);
			}
		}
	}
});

test('Chapter controls start a chosen sequence with reduced motion and track native seeks', async ({
	page
}) => {
	await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/features/');
	await waitForStage(page);
	const root = page.locator('#foundations');
	const movie = root.locator('video');
	const controls = root.locator('.ps-video-chapters button');
	await expect(controls).toHaveCount(5);
	await expect(page.locator('.ps-video-chapters button')).toHaveCount(15);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
	await expect(movie).toHaveJSProperty('paused', true);
	await controls.last().press('Enter');
	await expect(controls.last()).toHaveAttribute('aria-current', 'step');
	await expect
		.poll(() =>
			movie.evaluate(
				(v: HTMLVideoElement) => !v.paused && v.currentTime >= 89 && v.currentTime < 92
			)
		)
		.toBe(true);
	await movie.evaluate((v: HTMLVideoElement) => {
		v.pause();
		v.currentTime = 33;
	});
	await expect(controls.nth(1)).toHaveAttribute('aria-current', 'step');
	await expect(controls.last()).not.toHaveAttribute('aria-current', 'step');
	await expect
		.poll(() =>
			controls.nth(1).evaluate((b) => Number(getComputedStyle(b).getPropertyValue('--progress')))
		)
		.toBeGreaterThan(0);
	await controls.first().press('Space');
	await expect(controls.first()).toHaveAttribute('aria-current', 'step');
	await expect.poll(() => movie.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeLessThan(3);
});

test('Every recorded example has a playable video, a poster and an accessible name', async ({
	page
}) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	const movies = new Set<string>();
	for (const path of Object.keys(chapters)) {
		await page.goto(path);
		await expect(page.getByText(/Planned video/)).toHaveCount(0);
		await page
			.locator(
				path === '/features/' ? '.ps-video-chapters button' : 'button[aria-label^="Play video"]'
			)
			.first()
			.waitFor();
		const info = await page.evaluate(() =>
			Promise.all(
				Array.from(document.querySelectorAll('video'), async (video) => {
					if (!video.readyState)
						await new Promise<void>((resolve, reject) => {
							video.onloadedmetadata = () => resolve();
							video.onerror = () => reject(video.src);
							video.preload = 'metadata';
						});
					return {
						src: video.src,
						width: video.videoWidth,
						height: video.videoHeight,
						paused: video.paused,
						label: video.getAttribute('aria-label'),
						poster: video.poster,
						duration: video.duration,
						frame: [video.getAttribute('width'), video.getAttribute('height')]
					};
				})
			)
		);
		for (const [i, v] of info.entries()) {
			movies.add(v.src);
			expect(v.paused).toBe(true);
			expect([String(v.width), String(v.height)]).toEqual(v.frame);
			expect(v.label).toBeTruthy();
			expect(v.duration).toBeGreaterThan(1);
			if (path === '/features/') {
				expect(v.width * 9).toBe(v.height * 16);
				expect(v.duration).toBeCloseTo(Object.values(tours)[i].at(-1)!, 1);
			}
			expect(v.poster).toBe(v.src.replace('.mp4', '.webp'));
		}
	}
	expect(movies.size).toBe(28);
});

test('Explicit video start, offscreen pause and keyboard comparisons without GPU', async ({
	page
}) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/features/foundations/');
	const video = page.locator('#one-journey-across-multiple-pages video');
	await page
		.locator('#one-journey-across-multiple-pages button[aria-label^="Play video"]')
		.press('Enter');
	await expect
		.poll(() =>
			video.evaluate((v: HTMLVideoElement) => v.controls && !v.paused && v.currentTime > 0)
		)
		.toBe(true);
	const split = page.locator('#materials-down-to-the-finest-detail input[type=range]');
	await split.press('ArrowRight');
	await expect(split).toHaveValue('51');
	const js = page.locator('#progressive-enhancement input[type=range]');
	await js.press('ArrowLeft');
	await expect(js).toHaveValue('49');
	await expect(page.locator('#progressive-enhancement img[src$="fallback.webp"]')).toHaveCount(1);
	await expect(video).toHaveJSProperty('paused', true);
	await video.scrollIntoViewIfNeeded();
	await expect(video).toHaveJSProperty('paused', true);
});

test('Compact navigation reaches the last chapter and search focuses a deep link', async ({
	page
}) => {
	await page.addInitScript(() => sessionStorage.setItem('spatial-elements-theme', 'dark'));
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/features/foundations/');
	await page.locator('.ps-comparison.enhanced').first().waitFor();
	await waitForStage(page);
	await page.locator('.ps-content-menu-slot summary').press('Enter');
	const link = page.locator('a[href="#made-for-everyone"]:visible').last();
	await expect(link).toBeInViewport({ ratio: 0.99 });
	await link.press('Enter');
	await expect(page.locator('#made-for-everyone h2')).toBeInViewport();
	await page.setViewportSize({ width: 1920, height: 900 });
	await expect(page.locator(toc)).toBeVisible();
	const search = page.getByRole('combobox');
	await expect(page.locator('.site-search input')).toBeAttached();
	await page.keyboard.press('Control+k');
	await expect(search).toBeFocused();
	await search.fill('Interactive minimap');
	const result = page.getByRole('option').first();
	await expect(result).toContainText('Interactive minimap');
	await search.press('ArrowDown');
	await expect(result).toHaveAttribute('aria-selected', 'true');
	await search.press('Enter');
	await expect(page).toHaveURL(/features\/detail-pages\/#interactive-minimap$/);
	await expect(
		page.locator('#interactive-minimap:focus, #interactive-minimap h3:focus')
	).toHaveCount(1);
	await expect(page.locator('#interactive-minimap h3')).toBeInViewport();
	for (const width of [1440, 820, 390]) {
		await page.setViewportSize({ width, height: 900 });
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
		const column = await page.locator('#zoom-and-adaptive-controls .row').evaluate((e) => {
			const [copy, media, actions] = Array.from(e.children, (n) => n.getBoundingClientRect());
			return {
				stacked: copy.bottom <= media.top && media.bottom <= actions.top,
				sideBySide: copy.right < media.left
			};
		});
		expect(column.stacked).toBe(width < 930);
		expect(column.sideBySide).toBe(width >= 930);
	}
});

test('All four assembly PDFs have one download with three preview pages without JavaScript', async ({
	browser,
	baseURL
}) => {
	const page = await browser.newPage({
		baseURL,
		javaScriptEnabled: false,
		viewport: { width: 390, height: 844 }
	});
	try {
		for (const [doc, sheets] of Object.entries({
			'item-workstation': [1, 9, 23],
			'police-car-micro': [1, 13, 20],
			'police-car-medi': [1, 21, 36],
			'police-car-maxi': [1, 19, 40]
		})) {
			const path = doc.startsWith('item')
				? 'industrial/' + doc
				: 'playground/brick-' + doc.replace('police-car-', 'police-');
			await page.goto('/showcase/' + path + '/');
			const link = page.locator('.guide a[download]');
			await expect(link).toHaveAttribute('href', '/assets/assembly/' + doc + '.pdf');
			await link.scrollIntoViewIfNeeded();
			const pdf = await page.request.get('/assets/assembly/' + doc + '.pdf');
			expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');
			await expect(link.locator('a,button')).toHaveCount(0);
			const images = link.locator('.ps-document-preview img');
			await expect(images).toHaveCount(3);
			for (const [i, num] of sheets.entries()) {
				await expect(images.nth(i)).toHaveAttribute(
					'src',
					'/assets/assembly/previews/' + doc + '-' + num + '.webp'
				);
				await expect
					.poll(() => images.nth(i).evaluate((el: HTMLImageElement) => el.naturalWidth))
					.toBeGreaterThan(0);
			}
			for (const width of [240, 320]) {
				const guide = page.locator('.guide');
				await guide.evaluate((el, w) => (el.style.width = w + 'px'), width);
				expect(await guide.evaluate((el) => el.scrollWidth)).toBeLessThanOrEqual(width + 1);
			}
		}
	} finally {
		await page.close();
	}
});

test('Assembly previews adapt to the panel, fan out on entry and respond to the download link', async ({
	page
}) => {
	test.setTimeout(120000);
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	for (const route of [
		'industrial/item-workstation',
		'playground/brick-police-micro',
		'playground/brick-police-medi',
		'playground/brick-police-maxi'
	]) {
		await page.setViewportSize({ width: 2754, height: 1250 });
		await page.goto('/showcase/' + route + '/');
		const link = page.locator('.guide a[download]');
		const sheets = link.locator('.ps-document-preview [data-count]');
		await link.scrollIntoViewIfNeeded();
		await expect(sheets).toHaveAttribute('data-enter', 'playing');
		await expect(sheets.locator('img')).toHaveCount(7);
		expect(
			await sheets.evaluate(
				(el) => new Set(Array.from(el.querySelectorAll('img'), (img) => img.src)).size
			)
		).toBe(7);
		const caption = link.locator(':scope > span');
		const stacked = () =>
			link.evaluate((el) => {
				const fan = el.querySelector('.ps-document-preview')!.getBoundingClientRect();
				const label = el.querySelector(':scope > span')!.getBoundingClientRect();
				return fan.width >= el.clientWidth - 2 && label.top >= fan.bottom - 1;
			});
		expect(await stacked()).toBe(true);
		const lift = () =>
			sheets.evaluate((el) => Number(getComputedStyle(el).getPropertyValue('--doc-lift')));
		await caption.hover();
		await expect.poll(lift).toBe(1);
		await page.mouse.move(0, 0);
		await expect.poll(lift).toBe(0);
		await page.setViewportSize({ width: 1440, height: 1000 });
		await expect(sheets.locator('img')).toHaveCount(5);
		expect(await stacked()).toBe(true);
		await page.setViewportSize({ width: 390, height: 844 });
		await expect(sheets.locator('img')).toHaveCount(3);
		expect(await stacked()).toBe(false);
	}
});

test('Ultrawide assembly keeps the build action beside the PDF', async ({ page }) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.setViewportSize({ width: 2560, height: 1080 });
	for (const route of [
		'industrial/item-workstation',
		'playground/brick-police-micro',
		'playground/brick-police-medi',
		'playground/brick-police-maxi'
	]) {
		await page.goto('/showcase/' + route + '/');
		await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'fallback');
		const panel = page.locator('.guide .actions');
		await panel.scrollIntoViewIfNeeded();
		const box = await panel.boundingBox();
		const button = await panel.locator('button').boundingBox();
		const text = await panel.locator('p').boundingBox();
		const link = await panel.locator('a[download]').boundingBox();
		expect(button!.x + button!.width).toBeLessThan(link!.x);
		expect(button!.y).toBeGreaterThan(text!.y + text!.height);
		expect(button!.y + button!.height).toBeLessThanOrEqual(link!.y + link!.height);
		expect(link!.width / box!.width).toBeCloseTo(2 / 3, 1);
	}
});

test.describe('Assembly preview on touch', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
	test('The guide returns in fullscreen without replacing the active parts tray', async ({
		page
	}, info) => {
		test.skip(!process.env.SPATIAL_GPU);
		await page.goto('/showcase/playground/brick-police-maxi/?stage-test=1');
		await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
			timeout: 60000
		});
		await page
			.locator('a[href="#assembly-instructions"]')
			.last()
			.evaluate((n) => (n as HTMLElement).click());
		const link = page.locator('.guide a[download]');
		await expect(link).toBeInViewport();
		await link.focus();
		await expect(link).toBeFocused();
		await expect
			.poll(() =>
				link
					.locator('img')
					.evaluateAll((imgs) => imgs.every((el) => (el as HTMLImageElement).naturalWidth > 0))
			)
			.toBe(true);
		await link
			.locator('img')
			.evaluateAll((imgs) => Promise.all(imgs.map((el) => (el as HTMLImageElement).decode())));
		await page.screenshot({ path: info.outputPath('compact-guide.png') });
		await page.getByRole('button', { name: 'Start interactive build' }).tap();
		const slider = page.locator('#assembly-instructions-step');
		await expect(slider).toHaveValue('1');
		await slider.fill('22');
		const door = page.locator('[data-build-part]').first();
		await door.tap();
		await expect(door).toHaveAttribute('aria-pressed', 'true');
		await page.getByRole('button', { name: 'Fullscreen', exact: true }).last().tap();
		await expect(page.locator('[data-assembly-fullscreen-panel]')).toBeVisible();
		await expect(slider).toHaveValue('22');
		await expect(door).toHaveAttribute('aria-pressed', 'true');
		await expect(link).toHaveCount(0);
		await page.getByRole('button', { name: 'Back to overview' }).tap();
		await expect(
			page.locator('[data-assembly-fullscreen-panel] .ps-document-preview')
		).toBeVisible();
		await page.getByRole('button', { name: 'Detail view', exact: true }).last().tap();
		await expect(link).toBeVisible();
	});
});

test('The desk link enters the live stage and Back restores the recorded page', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU);
	await page.goto('/features/foundations/#mouse-hover');
	await page.locator('#mouse-hover video').waitFor();
	await page.locator('#mouse-hover a[href="/showcase/consumer/"]').click();
	await expect(page.locator('.stage[data-stage-state=enhanced]')).toBeVisible({ timeout: 60000 });
	await expect(page.locator('[data-spatial-hero][data-ready=true]')).toBeVisible({
		timeout: 60000
	});
	await page.goBack();
	await expect(page.locator('#mouse-hover video')).toBeVisible();
	await expect(page.locator('[data-spatial-hero]')).toHaveCount(0);
});
