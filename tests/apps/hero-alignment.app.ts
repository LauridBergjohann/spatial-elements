import { expect, test, type Page } from '@playwright/test';

const playground = '/docs/sections/playground/';
const hero = '[data-spatial-hero]';
const sizes = [
	{ width: 1440, height: 900 },
	{ width: 390, height: 844 },
	{ width: 844, height: 390 }
];

async function layout(page: Page) {
	return page.locator(hero).evaluate((node) => {
		const box = (selector: string) => node.querySelector(selector)!.getBoundingClientRect();
		const title = box('h1'),
			copy = box('.copy'),
			block = box('.block');
		const inset = getComputedStyle(node.querySelector('.copy')!);
		const left = copy.left + parseFloat(inset.paddingLeft);
		const top = copy.top + parseFloat(inset.paddingTop);
		const right = copy.right - parseFloat(inset.paddingRight);
		const bottom = copy.bottom - parseFloat(inset.paddingBottom);
		return {
			x: title.left + title.width / 2,
			y: title.top + title.height / 2,
			titleHeight: title.height,
			height: node.getBoundingClientRect().height,
			width: node.getBoundingClientRect().width,
			left,
			top,
			right,
			bottom,
			block: block.toJSON(),
			edges: ['.eyebrow', 'h1', '.support p', '.actions'].map((selector) => box(selector).toJSON()),
			trail: document.querySelector('.breadcrumbs')!.getBoundingClientRect().bottom,
			button: box('.scroll').top
		};
	});
}

async function open(page: Page) {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.goto(playground);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'fallback');
	await page.evaluate(() => document.fonts.ready);
	await expect(page.locator('h1')).toHaveCount(1);
	await expect(page.locator(hero + ' .model-links')).toHaveCount(0);
}

async function position(page: Page, horizontal: string, vertical: string) {
	await page.getByRole('combobox', { name: 'Horizontal', exact: true }).selectOption(horizontal);
	await page.getByRole('combobox', { name: 'Vertical', exact: true }).selectOption(vertical);
	await page.evaluate(() => window.scrollTo(0, 0));
	await expect(page.locator(hero)).toHaveAttribute('data-progress', '0.000');
	await page.evaluate(() => new Promise(requestAnimationFrame));
}

async function checkPath(page: Page) {
	const start = await layout(page);
	const range = start.height - 66;
	for (const f of [0.5, 0.99, 1, 0.5, 0]) {
		const scroll = f === 1 ? Math.ceil(range) : Math.round(f * range);
		await page.evaluate((y) => window.scrollTo(0, y), scroll);
		const progress = Math.min(1, scroll / range);
		await expect(page.locator(hero)).toHaveAttribute('data-progress', progress.toFixed(3));
		const frame = await layout(page);
		const dx = frame.x - (start.x + (start.width / 2 - start.x) * progress);
		const dy = frame.y - (start.y + (33 - start.y) * progress);
		expect(Math.abs(dx)).toBeLessThan(1);
		expect(Math.abs(dy)).toBeLessThan(1);
		if (f === 1) {
			await expect(page.locator(hero)).toHaveCSS('position', 'fixed');
			await expect(page.locator(hero + ' .support')).toHaveAttribute('inert', '');
			expect(frame.titleHeight).toBeLessThan(60);
			const ink = (await page.locator(hero + ' h1 span').boundingBox())!;
			expect(Math.abs(ink.x + ink.width / 2 - frame.width / 2)).toBeLessThan(1);
		}
	}
}

for (const viewport of sizes) {
	test(
		'measures all nine text positions and reverses the collapse at ' + viewport.width,
		async ({ page }) => {
			test.slow();
			await page.setViewportSize(viewport);
			await open(page);
			for (const trail of [true, false]) {
				await page.getByRole('checkbox', { name: 'Breadcrumbs', exact: true }).setChecked(trail);
				for (const h of ['left', 'center', 'right']) {
					for (const v of ['top', 'center', 'bottom']) {
						await test.step([h, v, trail].join(' '), async () => {
							await position(page, h, v);
							const {
								left,
								right,
								top,
								bottom,
								block,
								edges,
								button,
								trail: trailBottom
							} = await layout(page);
							if (trail) expect(block.top).toBeGreaterThanOrEqual(trailBottom);
							expect(block.bottom).toBeLessThanOrEqual(button);
							const y =
								v === 'top'
									? top
									: v === 'bottom'
										? bottom - block.height
										: (top + bottom - block.height) / 2;
							expect(block.top).toBeCloseTo(y, 0);
							for (const edge of edges) {
								const x =
									h === 'left'
										? left
										: h === 'right'
											? right - edge.width
											: (left + right - edge.width) / 2;
								expect(edge.left).toBeCloseTo(x, 0);
								expect(edge.height).toBeGreaterThan(0);
							}
							if (viewport.width >= 840 && h !== 'center')
								expect(block.width / (right - left)).toBeCloseTo(0.44, 2);
							await checkPath(page);
						});
					}
				}
			}
		}
	);
}

test('independent axes, legacy layout, keyboard access and disabled header', async ({ page }) => {
	await page.setViewportSize(sizes[0]);
	await open(page);
	await position(page, '', '');
	const legacy = await layout(page);
	expect(legacy.y).toBeCloseTo(136, 0);
	expect(legacy.x).toBeCloseTo(legacy.width / 2, 0);
	await position(page, '', 'bottom');
	const bottom = await layout(page);
	expect(bottom.x).toBeCloseTo(bottom.width / 2, 0);
	expect(bottom.block.bottom).toBeCloseTo(bottom.bottom, 0);
	await position(page, 'left', '');
	const left = await layout(page);
	expect(left.block.left).toBeCloseTo(left.left, 0);
	expect(left.block.top + left.block.height / 2).toBeCloseTo((left.top + left.bottom) / 2, 0);
	await page.getByRole('link', { name: 'Try the controls' }).press('Enter');
	await expect(page).toHaveURL(/#settings$/);
	await page.getByRole('button', { name: 'Back to top' }).press('Enter');
	await expect(page.locator(hero)).toHaveAttribute('data-progress', '0.000');
	await page.getByRole('checkbox', { name: 'Scroll header', exact: true }).uncheck();
	await position(page, 'right', 'bottom');
	const before = await layout(page);
	await page.evaluate(() => window.scrollTo(0, 110));
	await expect.poll(async () => (await layout(page)).y).toBeCloseTo(before.y - 110, 0);
	await expect(page.locator(hero)).toHaveAttribute('data-progress', '0.000');
});

test('poster layout survives hydration, reduced motion and orientation changes', async ({
	browser,
	page,
	baseURL
}) => {
	const poster = await browser.newPage({ baseURL, javaScriptEnabled: false, viewport: sizes[1] });
	await poster.goto(playground);
	await poster.evaluate(() => document.fonts.ready);
	await expect(poster.locator(hero + ' img')).toBeVisible();
	await expect(poster.locator(hero + ' nav')).toHaveCount(0);
	const initial = await layout(poster);
	await poster.close();
	await page.setViewportSize(sizes[1]);
	await open(page);
	const hydrated = await layout(page);
	expect(hydrated.x).toBeCloseTo(initial.x, 0);
	expect(hydrated.y).toBeCloseTo(initial.y, 0);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.setViewportSize(sizes[2]);
	await expect(page.locator('h1')).toHaveCSS('font-size', '28px');
	await checkPath(page);
	await page.setViewportSize(sizes[1]);
	await expect.poll(async () => (await layout(page)).width).toBe(sizes[1].width);
	await checkPath(page);
});

test('the page menus start below the poster and stay clear of the compact title', async ({
	page
}) => {
	await page.setViewportSize({ width: 1720, height: 840 });
	await open(page);
	const panels = page.locator(
		'.ps-left-sidebar > .sidebar-panel, .ps-content-menu-slot > .desktop'
	);
	await expect(panels).toHaveCount(2);
	const clear = async () => {
		const bottom = await page.locator(hero).evaluate((node) => node.getBoundingClientRect().bottom);
		const tops = await panels.evaluateAll((nodes) =>
			nodes.map((node) => node.getBoundingClientRect().top)
		);
		return Math.min(...tops) - bottom;
	};
	await expect.poll(clear).toBeGreaterThanOrEqual(0);
	await page.evaluate(() => window.scrollTo(0, 800));
	await expect(page.locator(hero)).toHaveAttribute('data-progress', '1.000');
	await expect.poll(clear).toBeGreaterThanOrEqual(0);
});

test('the first live frame and both return paths keep the desk title on the left', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU');
	test.slow();
	await page.setViewportSize(sizes[0]);
	await page.goto(playground + '?stage-test=1');
	const desk = page.locator(hero + '[data-align=left]');
	const ready = () => expect(desk).toHaveAttribute('data-ready', 'true', { timeout: 90000 });
	await page.evaluate(() => document.fonts.ready);
	await ready();
	const original = await layout(page);
	await expect(desk.locator('.scan')).toBeVisible();
	await expect(desk.locator('[data-hero-link]')).toHaveCount(6);
	await page.evaluate(() => {
		const samples: number[] = [];
		Object.assign(window, { deskPositions: samples });
		function frame() {
			const heading = document.querySelector<HTMLElement>('[data-align=left] h1');
			if (heading && heading.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }))
				samples.push(heading.getBoundingClientRect().left);
			requestAnimationFrame(frame);
		}
		frame();
	});
	for (const destination of ['playground', 'consumer/logitech-ergo-k860']) {
		const link = desk.locator('[data-hero-link][href="/showcase/' + destination + '/"]');
		await link.focus();
		await page.keyboard.press('Enter');
		await page.waitForURL('**/showcase/' + destination + '/');
		if (destination === 'playground') {
			await expect(page.locator('[data-hero-journey]')).toBeAttached();
			await expect(page.locator('[data-hero-journey]')).toHaveCount(0);
			await expect(page.locator(hero)).toHaveAttribute('data-ready', 'true');
		} else {
			await expect(page.locator('[data-catalog-transition]')).toHaveCount(0);
			await expect(page.locator('h1').first()).toContainText(/K860/i);
		}
		await page.goBack();
		await ready();
		await expect(page.locator('[data-hero-journey],[data-catalog-transition]')).toHaveCount(0);
		expect((await layout(page)).x).toBeCloseTo(original.x, 0);
	}
	const positions = await page.evaluate(
		() => (window as Window & { deskPositions?: number[] }).deskPositions
	);
	expect(positions?.length).toBeGreaterThan(1);
	expect(positions?.every((x) => Math.abs(x - original.left) < 1)).toBe(true);
});
