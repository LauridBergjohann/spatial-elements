import { test, expect, type Page } from '@playwright/test';

const chapters = {
	'/features/':
		'room-flight focus-zoom material-surfaces comparison-rail build-return accessible-baseline',
	'/features/foundations/':
		'shared-stage adaptive-layout lighting material-surfaces live-interaction input-ownership made-for-everyone',
	'/features/content-pages/': 'composition room-hero comparison-rail spatial-card-grid',
	'/features/detail-pages/':
		'media-switch focus-zoom adaptive-minimap guided-features guided-build build-return part-history linked-inventory part-outlines section-fullscreen'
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
					? 7
					: ids.length;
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
			await expect(
				page.locator('video:not([controls]), video[autoplay],.ps-comparison .inactive')
			).toHaveCount(0);
			await expect(page.locator('.ps-comparison .layer img')).toHaveCount(
				path === '/features/'
					? 4
					: path.endsWith('foundations/')
						? 6
						: path.endsWith('detail-pages/')
							? 2
							: 0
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
				await expect(page.locator('#shared-stage .links a[href^="/showcase/"]')).toHaveCount(2);
				await expect(page.locator('#lighting .links a[href^="/docs/"]')).toHaveCount(2);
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
		await expect(page.locator('#offline .ps-document-preview img')).toHaveCount(5);
		await expect(page.locator('#offline a[download]')).toHaveAttribute(
			'href',
			'/assets/assembly/item-workstation.pdf'
		);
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
	await expect(page.locator('#composition img')).toHaveAttribute(
		'src',
		'/assets/features/section-layouts.svg'
	);
	await expect(page.locator('#room-hero h3')).toHaveText([
		'Explore the scene from different angles',
		'Discover interactive products',
		'Compact scroll header'
	]);
	await expect(page.locator('#hero-interaction video')).toHaveAttribute(
		'src',
		'/assets/features/hover.mp4'
	);
	await expect(page.locator('#model-hints video')).toHaveAccessibleName(
		/Chronograph and Nocturne Reserve/
	);
	await expect(page.locator('#model-hints a[href="/showcase/exclusive/"]')).toHaveCount(1);
	await expect(page.locator('#spatial-card-grid h3')).toHaveText(['Product cards', 'Scene cards']);
	await expect(
		page.locator(
			'#spatial-card-grid a[href="https://page-sections.bergjohann.com/sections/card-grid/"]'
		)
	).toHaveCount(1);
	await expect(page.locator('#room-flight')).toHaveCount(0);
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

test('The home page and docs share the getting started steps', async ({ page }) => {
	await page.setViewportSize({ width: 1920, height: 940 });
	for (const path of ['/', '/docs/']) {
		await page.goto(path);
		const intro = page.locator('#getting-started');
		await expect(intro.locator('h3')).toHaveText(['1. Install', '2. Compose', '3. Explore']);
		await expect(intro).toContainText('npm install @spatial-elements/sveltekit');
		if (path === '/') await expect(page.locator('#getting-started ~ #references')).toHaveCount(1);
	}
	await page.goto('/getting-started/');
	await expect(page).toHaveURL(/\/docs\/#getting-started$/);
	await expect(page.locator('#getting-started h2')).toBeInViewport();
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
	await expect(
		page.locator('.ps-left-sidebar nav[aria-label="Documentation chapters"]')
	).toBeVisible();
	await expect(page.locator(sidebar)).toHaveCount(0);
	const frame = await edges();
	for (const path of Object.keys(chapters)) {
		await page.goto(path);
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
		await expect(page).toHaveURL(/\/features\/detail-pages\/#guided-build$/);
		await expect(page.locator(toc + ' [aria-current=location]')).toHaveAttribute(
			'href',
			'#guided-build'
		);
		await expect(page.locator('#guided-build h2')).toBeInViewport();
	};
	await waitForStage(page);
	await page.locator(toc + ' a[href="#guided-build"]').press('Enter');
	await expectBuild();
	await page.reload();
	// The static heading can be visible before the menu has restored the fragment.
	await expectBuild();
	await page.locator(sidebar + ' a[href="/features/foundations/"]').click();
	await expect(page.locator('h1')).toHaveText('Foundations');
	await expect(page.locator(toc + ' [aria-current=location]')).toHaveAttribute(
		'href',
		'#shared-stage'
	);
	await page.goBack();
	await waitForStage(page);
	await expectBuild();
});

test('Foundations groups interactions by purpose and links all four input diagrams', async ({
	page
}) => {
	await page.goto('/features/foundations/');
	await expect(page.locator('video').first()).toBeVisible();
	await expect(page.getByText(/Video demo ·|Interactive ·/)).toHaveCount(0);
	for (const [id, children] of Object.entries({
		'live-interaction': ['mouse-hover', 'device-motion'],
		'input-ownership': ['touchscreen', 'trackpad', 'mouse-keyboard', 'space-mouse'],
		'made-for-everyone': ['accessible-baseline', 'accessibility']
	})) {
		expect(
			await page
				.locator('#' + id + ' h3')
				.evaluateAll((nodes) => nodes.map((el) => el.closest('section')?.id))
		).toEqual(children);
	}
	await expect(page.locator('#adaptive-layout img')).toHaveCount(4);
	const links = page.locator('#input-ownership nav a');
	await expect(links).toHaveCount(4);
	for (const link of await links.all()) {
		const href = await link.getAttribute('href');
		await expect(page.locator(href + ' video')).toHaveCount(1);
	}
	await page.setViewportSize({ width: 1920, height: 940 });
	await page.goto('/features/foundations/#input-ownership');
	await expect(page.locator('#input-ownership h2')).toBeInViewport();
	await links.nth(1).click();
	await expect(page.locator('#trackpad h3')).toBeInViewport();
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
	await page.goto('/features/foundations/#trackpad');
	await expect(page.locator('.stage-virtual-scroll-active')).toBeVisible({ timeout: 60000 });
	await expect(page.locator('#trackpad h3')).toBeInViewport();
	await page.goto('/features/foundations/#input-ownership');
	await expect(page.locator('#input-ownership')).toBeFocused();
	await expect(page.locator('#input-ownership h2')).toBeInViewport();
	await expect(page.locator('#input-ownership nav a').last()).toBeInViewport();
});

test('Visible demos loop silently, suspend offscreen and remember a deliberate pause', async ({
	page
}) => {
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.goto('/features/');
	const video = page.locator('#room-flight video');
	const last = page.locator('#build-return video');
	// The enhanced stage translates a fixed layer. Native scrollIntoView cannot move it.
	async function scrollToDemo(target: typeof video) {
		const delta = await target.evaluate((el) => {
			const rect = el.getBoundingClientRect();
			return rect.top + rect.height / 2 - window.innerHeight / 2;
		});
		await page.mouse.move(650, 400);
		await page.mouse.wheel(0, Math.round(delta));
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
test('Every recorded example has a playable video, a poster and an accessible name', async ({
	page
}) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	const movies = new Set<string>();
	for (const path of Object.keys(chapters)) {
		await page.goto(path);
		await expect(page.getByText(/Planned video/)).toHaveCount(0);
		await page.locator('button[aria-label^="Play video"]').first().waitFor();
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
		for (const v of info) {
			movies.add(v.src);
			expect(v.paused).toBe(true);
			expect([String(v.width), String(v.height)]).toEqual(v.frame);
			expect(v.label).toBeTruthy();
			expect(v.duration).toBeGreaterThan(1);
			expect(v.poster).toBe(v.src.replace('.mp4', '.webp'));
		}
	}
	expect(movies.size).toBe(21);
});

test('Explicit video start, offscreen pause and keyboard comparisons without GPU', async ({
	page
}) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/features/');
	const video = page.locator('#room-flight video');
	await page.locator('#room-flight button[aria-label^="Play video"]').press('Enter');
	await expect
		.poll(() =>
			video.evaluate((v: HTMLVideoElement) => v.controls && !v.paused && v.currentTime > 0)
		)
		.toBe(true);
	const split = page.locator('#material-surfaces input[type=range]');
	await split.press('ArrowRight');
	await expect(split).toHaveValue('51');
	const js = page.locator('#accessible-baseline input[type=range]');
	await js.press('ArrowLeft');
	await expect(js).toHaveValue('49');
	await expect(page.locator('#accessible-baseline img[src$="fallback.webp"]')).toHaveCount(1);
	await expect(video).toHaveJSProperty('paused', true);
	await video.scrollIntoViewIfNeeded();
	await expect(video).toHaveJSProperty('paused', true);
});

test('Compact navigation reaches the last chapter and search focuses a deep link', async ({
	page
}) => {
	await page.addInitScript(() => localStorage.setItem('spatial-elements-theme', 'dark'));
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
	await expect(page).toHaveURL(/features\/detail-pages\/#adaptive-minimap$/);
	await expect(page.locator('#adaptive-minimap:focus, #adaptive-minimap h2:focus')).toHaveCount(1);
	await expect(page.locator('#adaptive-minimap h2')).toBeInViewport();
	for (const width of [1440, 820, 390]) {
		await page.setViewportSize({ width, height: 900 });
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
		const column = await page.locator('#focus-zoom .row').evaluate((e) => {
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

test('All four assembly PDFs have a single download target with three real pages', async ({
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
			'item-workstation': [1, 10, 20],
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
	await page.goto('/features/');
	await page.locator('#room-flight video').waitFor();
	await page.locator('#room-flight a[href="/showcase/consumer/"]').click();
	await expect(page.locator('.stage[data-stage-state=enhanced]')).toBeVisible({ timeout: 60000 });
	await expect(page.locator('[data-spatial-hero][data-ready=true]')).toBeVisible({
		timeout: 60000
	});
	await page.goBack();
	await expect(page.locator('#room-flight video')).toBeVisible();
	await expect(page.locator('[data-spatial-hero]')).toHaveCount(0);
});
