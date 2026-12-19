import { test, expect } from '@playwright/test';

for (const path of ['/features/', '/features/detail-pages/']) {
	test(
		path + ' loads only visible recordings, respects pause and works without GPU',
		async ({ page }) => {
			await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
			const downloads = new Set<string>();
			page.on('request', (req) => {
				if (req.url().endsWith('.mp4')) downloads.add(req.url());
			});
			await page.setViewportSize({ width: 1440, height: 900 });
			await page.goto(path);
			await expect(page.locator('h1')).toHaveCount(1);
			await expect(page.locator('canvas')).toHaveCount(0);
			const hero = page.locator('.ps-hero-section video');
			await expect
				.poll(() => hero.evaluate((v: HTMLVideoElement) => v.currentTime))
				.toBeGreaterThan(0);
			expect(downloads.size).toBeGreaterThan(0);
			expect(downloads.size).toBeLessThan(await page.locator('video').count());
			expect(await page.locator('video').last().getAttribute('src')).toBeNull();
			await page.locator('.ps-hero-section button[aria-label="Pause recording"]').click();
			for (const video of (await page.locator('video').all()).slice(1)) {
				await video.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
				await expect
					.poll(() =>
						video.evaluate((v: HTMLVideoElement) => v.muted && v.playsInline && v.currentTime > 0)
					)
					.toBe(true);
			}
			await hero.scrollIntoViewIfNeeded();
			await expect(page.locator('.ps-hero-section button')).toHaveAccessibleName('Play recording');
			expect(downloads.size).toBe(await page.locator('video').count());
		}
	);

	test(
		path + ' keeps both views and explicit video links in HTML',
		async ({ browser, baseURL }) => {
			const page = await browser.newPage({
				baseURL,
				javaScriptEnabled: false,
				viewport: { width: 390, height: 844 }
			});
			try {
				await page.goto(path);
				await expect(page.locator('.ps-comparison .layer img')).toHaveCount(4);
				for (const img of await page.locator('.ps-comparison .layer img').all()) {
					await img.scrollIntoViewIfNeeded();
					await expect
						.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth))
						.toBeGreaterThan(0);
				}
				await expect(page.locator('.ps-loop a[href$=".mp4"]')).toHaveCount(
					await page.locator('video').count()
				);
				expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
			} finally {
				await page.close();
			}
		}
	);
}

test('Feature topics, keyboard comparisons, chapters and history', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/features/');
	await expect(page.locator('.ps-hero-section button')).toHaveAccessibleName('Play recording');
	await expect(page.locator('video[src]')).toHaveCount(0);
	await page.locator('.ps-hero-section button').click();
	await expect(page.locator('.ps-hero-section video')).toHaveAttribute('src', /room-flight\.mp4/);
	const split = page.locator('#material-surfaces input[type=range]');
	await split.press('ArrowRight');
	await expect(split).toHaveValue('51');
	await page.getByRole('button', { name: 'JavaScript disabled' }).click();
	await expect(page.locator('#accessible-baseline .layer:not(.inactive) img')).toHaveAttribute(
		'src',
		/fallback.webp/
	);
	await page.locator('#explore a[href="#foundations"]').click();
	await expect(page.locator('#foundations article').first()).toBeVisible();
	await page.locator('#explore a[href="/features/detail-pages/"]').first().click();
	await expect(page.locator('.breadcrumbs')).toContainText('Detail pages');
	await page.locator('.chapters a[href="#guided-build"]').click();
	await expect(page.locator('#guided-build h2')).toBeInViewport();
	await expect
		.poll(() =>
			page.locator('.chapters').evaluate((e) => {
				const header = document.querySelector('.feature-header')!;
				return Math.abs(e.getBoundingClientRect().top - header.getBoundingClientRect().bottom);
			})
		)
		.toBeLessThan(1);
	await page.goBack();
	await page.goBack();
	await expect(page).toHaveURL(/features\/#foundations$/);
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
	await page.locator('.ps-hero-section button').waitFor();
	await page.locator('.ps-hero-section a[href="/showcase/consumer/"]').click();
	await expect(page.locator('.stage[data-stage-state=enhanced]')).toBeVisible({ timeout: 60000 });
	await expect(page.locator('[data-spatial-hero][data-ready=true]')).toBeVisible({
		timeout: 60000
	});
	await page.goBack();
	await expect(page.locator('.ps-hero-section button')).toBeVisible();
	await expect(page.locator('canvas')).toHaveCount(0);
});
