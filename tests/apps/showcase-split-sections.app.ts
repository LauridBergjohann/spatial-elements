import { expect, test, type Page } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

const path = '/showcase/workbench/zyklop-speed/?stage-test=1';
const ids = [
	'kugelarretierung',
	'schnelldreher',
	'schraubendreher',
	'frei-schwenkbar',
	'umschaltbar',
	'niedriger-rueckschwenkwinkel'
].map((id) => 'zyklop-' + id);

for (const viewport of [{ width: 2456, height: 1000 }, { width: 2990, height: 1664 }]) {
	test(`3XL starts with the whole product and approaches the first feature after an overview at ${viewport.width}px`, async ({ page }, info) => {
		test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU.');
		test.slow();
		await page.setViewportSize(viewport);
		await page.goto(path);
		await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
		const read = () => page.evaluate(() => {
			const pose = window.__stageVisualTest!.getDetailPose()!;
			return { ...pose, distance: Math.hypot(...pose.position.map((v, i) => v - pose.target![i])) };
		});
		const layout = await page.evaluate(id => {
			const top = parseFloat(getComputedStyle(document.querySelector('[data-spatial-detail-pane-body]')!).paddingTop);
			const bottom = innerHeight - parseFloat(getComputedStyle(document.querySelector('.spatial-element-pane-cover-bottom')!).height);
			return { top, height: bottom - top, featureTop: document.getElementById(id)!.getBoundingClientRect().top,
				model: window.__stageVisualTest!.getModelRect()!, paneLeft: document.querySelector('[data-spatial-detail-pane-body]')!.getBoundingClientRect().left };
		}, ids[0]);
		expect(layout.featureTop - layout.top).toBeLessThan(layout.height * 0.7);
		expect(layout.model.x).toBeGreaterThanOrEqual(0);
		expect(layout.model.x + layout.model.width).toBeLessThan(layout.paneLeft);
		expect(layout.model.y).toBeGreaterThanOrEqual(0);
		expect(layout.model.y + layout.model.height).toBeLessThan(viewport.height);
		const initial = await read();
		expect(initial.scrollY).toBe(0);
		const visible = () => page.evaluate(() => [...document.querySelectorAll<SVGElement>('[data-spatial-callout]')].filter(n => Number(n.style.opacity) > 0).map(n => n.dataset.spatialCallout));
		expect(await visible()).toEqual([]);
		await page.screenshot({ path: info.outputPath('overview.png') });
		await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), 20);
		await expect.poll(async () => (await read()).scrollY).toBeGreaterThan(19);
		expect((await read()).distance).toBeCloseTo(initial.distance, 6);
		expect((await read()).target).toEqual(initial.target);
		expect(await visible()).toEqual([]);
		await scrollCalloutPose(page, ids[0]);
		await expect.poll(visible).toEqual([ids[0]]);
		expect((await read()).distance).toBeLessThan(initial.distance * 0.7);
		await page.screenshot({ path: info.outputPath('first-feature.png') });
		await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
		await expect.poll(async () => (await read()).scrollY).toBe(0);
		await expect.poll(async () => (await read()).distance).toBeCloseTo(initial.distance, 6);
		expect(await visible()).toEqual([]);
		// Intentional navigation takes the direct leg, without stopping at the overview.
		await page.locator(`a[href="#${ids[0]}"]`).first().click();
		await expect.poll(visible).toEqual([ids[0]]);
		await expect.poll(async () => (await read()).distance).toBeLessThan(initial.distance * 0.7);
		await page.goto('about:blank');
		await page.goto(path + '#' + ids[2]);
		await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
		await expect.poll(visible).toEqual([ids[2]]);
	});
}

test('3XL keeps a compact document with square embedded surfaces', async ({ page }) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.setViewportSize({ width: 2990, height: 1664 });
	await page.goto(path);
	await expect(page.locator('#' + ids[0])).toHaveAttribute('data-composition', 'split');
	const root = page.locator('[data-spatial-element-root]');
	const focus = () => root.evaluate(node => parseFloat((node as HTMLElement).style.getPropertyValue('--spatial-split-focus-y')));
	await expect.poll(focus).toBeGreaterThan(182);
	const gap = await page.evaluate(() => document.getElementById('product')!.getBoundingClientRect().top - document.querySelector('[data-spatial-summary-aside]')!.getBoundingClientRect().bottom);
	expect(Math.abs(gap)).toBeLessThan(24);
	for (const selector of ['#product > .ps-section-surface', '[data-spatial-split-section]', '.spatial-split-content']) {
		const corners = await page.locator(selector).evaluateAll(nodes => nodes.map(node => {
			const s = getComputedStyle(node); return [s.borderTopLeftRadius,s.borderTopRightRadius,s.borderBottomLeftRadius,s.borderBottomRightRadius];
		}));
		expect(corners.length).toBeGreaterThan(0);
		for (const corner of corners.flat()) expect(corner).toBe('0px');
	}
	const readingCentre = await page.evaluate(() => {
		const top = parseFloat(getComputedStyle(document.querySelector('[data-spatial-detail-pane-body]')!).paddingTop);
		const bottom = innerHeight - parseFloat(getComputedStyle(document.querySelector('.spatial-element-pane-cover-bottom')!).height);
		return (top + bottom) / 2;
	});
	// Do not compare against the initial sample: layout can already place the
	// focus at its reading-centre cap. Exercise resize invalidation from a
	// deliberately short introduction, then verify the cap for long content.
	await page.locator('#product').evaluate(node => {
		node.style.height = '0px';
		node.style.minHeight = '0px';
		node.style.overflow = 'hidden';
	});
	await expect.poll(focus).toBeLessThan(readingCentre - 1);
	await page.locator('#product').evaluate(node => node.style.minHeight = '1400px');
	await expect.poll(focus).toBeCloseTo(readingCentre, 1);
	await page.locator('#product').evaluate(node => node.style.minHeight = '1800px');
	await expect.poll(focus).toBeCloseTo(readingCentre, 1);
	await page.setViewportSize({ width: 1440, height: 1000 });
	await expect(page.locator('#' + ids[0])).toHaveAttribute('data-composition', 'flow');
	await expect.poll(() => root.evaluate(node => (node as HTMLElement).style.getPropertyValue('--spatial-split-focus-y'))).toBe('');
});

for (const width of [1440, 1700, 1920, 2299]) {
	test('split panels share the summary viewport inset at ' + width + 'px', async ({ page }, info) => {
		await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
		await page.setViewportSize({ width, height: 1000 });
		await page.goto(path);
		const section = page.locator('#' + ids[0]);
		await expect(section).toHaveAttribute('data-composition', 'flow');
		const edges = () => page.evaluate(id => {
			const panel = document.querySelector('#' + id + ' .spatial-split-content')!.getBoundingClientRect();
			const summary = document.querySelector('[data-spatial-summary-aside]')!.getBoundingClientRect();
			return { right: panel.right, left: panel.left, summaryRight: summary.right, width: document.documentElement.clientWidth, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
		}, ids[0]);
		await expect.poll(async () => Math.abs((await edges()).right - (await edges()).summaryRight)).toBeLessThan(2);
		expect((await edges()).overflow).toBe(0);
		await section.evaluate(node => node.setAttribute('data-content-side', 'left'));
		await expect.poll(async () => { const e = await edges(); return Math.abs(e.left - (e.width - e.summaryRight)); }).toBeLessThan(2);
		await section.scrollIntoViewIfNeeded();
		await page.screenshot({ path: info.outputPath('left-panel.png') });
	});
}

test('only the dominant pose is highlighted and its line is below document surfaces', async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU.');
	test.slow();
	await page.setViewportSize({ width: 2754, height: 1554 });
	await page.goto(path);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	const inspect = () => page.evaluate(() => {
		const visible = [...document.querySelectorAll<SVGElement>('[data-spatial-callout]')]
			.filter(node => Number(node.style.opacity) > 0).map(node => node.dataset.spatialCallout);
		const highlighted = [...document.querySelectorAll<HTMLElement>('[data-spatial-split-section]')]
			.filter(node => node.hasAttribute('data-active')).map(node => node.id);
		return { visible, highlighted };
	});
	await scrollCalloutPose(page, ids[1]);
	await expect.poll(async () => (await inspect()).visible).toEqual([ids[1]]);
	const start = await page.evaluate(() => window.__stageVisualTest!.getDetailPose()!.scrollY);
	for (let offset = -150; offset <= 800; offset += 40) {
		await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), start + offset);
		await page.evaluate(() => window.__stageVisualTest!.settle(2));
		const state = await inspect();
		expect(state.visible.length).toBeLessThanOrEqual(1);
		expect(state.highlighted.length).toBeLessThanOrEqual(1);
		for (const id of state.visible) expect(state.highlighted).toContain(id);
	}
	await scrollCalloutPose(page, ids[1]);
	await page.screenshot({ path: info.outputPath('single-3xl-callout.png') });
	for (const width of [1440, 2754]) {
		await page.setViewportSize({ width, height: 1554 });
		await page.waitForTimeout(500);
		await scrollSection(page, ids[0], 300);
		const order = await page.evaluate(id => {
			const svg = document.querySelector<SVGElement>('[data-spatial-callouts]')!;
			svg.style.pointerEvents = 'all';
			const surfaces = [document.querySelector<HTMLElement>(`#${id} [data-spatial-split-content]`)!, document.querySelector<HTMLElement>('#product .ps-section-surface')!];
			const result = surfaces.map(panel => {
				const pointerEvents = panel.style.pointerEvents;
				panel.style.pointerEvents = 'auto';
				const rect = panel.getBoundingClientRect();
				const stack = document.elementsFromPoint(rect.left + 30, Math.max(1, rect.bottom - 30));
				panel.style.pointerEvents = pointerEvents;
				return { panel: stack.findIndex(node => node === panel || panel.contains(node)), line: stack.indexOf(svg), nativeParent: !!svg.closest('.stage-panel-native') };
			});
			svg.style.pointerEvents = 'none';
			return result;
		}, ids[0]);
		for (const surface of order) {
			expect(surface.nativeParent).toBe(false);
			expect(surface.panel).toBeGreaterThanOrEqual(0);
			expect(surface.line).toBeGreaterThan(surface.panel);
		}
	}
});

for (const width of [1440, 2456]) test(`model callouts follow rotation, fade with scroll and meet the heading at ${width}px`, async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU.');
	await page.setViewportSize({ width, height: 1000 });
	await page.goto(path);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	await scrollCalloutPose(page, ids[0]);
	const group = page.locator(`[data-spatial-callout="${ids[0]}"]`);
	await expect.poll(() => group.evaluate(node => Number((node as SVGElement).style.opacity))).toBeGreaterThan(0.5);
	const measure = () => group.evaluate((node, id) => {
		const line = node.querySelector('line')!;
		const panel = document.querySelector(`#${id} [data-spatial-split-content]`)!;
		const heading = panel.querySelector('h3')!.getBoundingClientRect();
		const rect = panel.getBoundingClientRect();
		const section = panel.closest<HTMLElement>('[data-spatial-split-section]')!;
		const edge = getComputedStyle(section.dataset.composition === 'split' ? section : panel, '::after');
		return { x: Number(line.getAttribute('x1')), y: Number(line.getAttribute('y1')),
			endX: Number(line.getAttribute('x2')), endY: Number(line.getAttribute('y2')),
			left: rect.left, headingY: heading.top + heading.height / 2,
			borders: [edge.borderTopWidth, edge.borderRightWidth, edge.borderBottomWidth, edge.borderLeftWidth],
			opacity: Number((node as SVGElement).style.opacity), highlight: Number(edge.opacity) };
	}, ids[0]);
	const before = await measure();
	expect(before.endX).toBeCloseTo(before.left, 0);
	expect(before.endY).toBeCloseTo(before.headingY, 0);
	await expect.poll(async () => (await measure()).highlight).toBe(1);
	expect(before.borders).toEqual(width > 2400 ? ['0px', '0px', '0px', '3px'] : ['2px', '2px', '2px', '2px']);
	await page.screenshot({ path: info.outputPath(`callout-initial-${width}.png`) });
	await page.mouse.move(300, 400); await page.mouse.down();
	await page.mouse.move(335, 415, { steps: 6 }); await page.mouse.up();
	await page.evaluate(() => window.__stageVisualTest!.settle(60));
	const rotated = await measure();
	expect(Math.hypot(rotated.x - before.x, rotated.y - before.y)).toBeGreaterThan(3);
	expect(rotated.endX).toBeCloseTo(before.endX, 0);
	expect(rotated.endY).toBeCloseTo(before.endY, 0);
	if (width > 2400) {
		const surfaces = await page.evaluate(ids => {
			const first = document.getElementById(ids[0])!, next = document.getElementById(ids[1])!;
			return { gap: next.getBoundingClientRect().top - first.getBoundingClientRect().bottom,
				colors: [first, next].map(node => getComputedStyle(node).backgroundColor),
				padding: getComputedStyle(first).paddingBottom };
		}, ids);
		expect(surfaces.gap).toBeCloseTo(0, 0);
		expect(surfaces.colors[0]).toBe(surfaces.colors[1]);
		expect(surfaces.colors[0]).not.toBe('rgba(0, 0, 0, 0)');
		expect(parseFloat(surfaces.padding)).toBeGreaterThan(0);
	}
	await page.screenshot({ path: info.outputPath(`callout-${width}.png`) });
	await page.evaluate(() => window.__stageVisualTest!.setView({ zoom: 0.95 }));
	await expect.poll(() => group.evaluate(node => Number((node as SVGElement).style.opacity))).toBe(0);
	await page.evaluate(() => window.__stageVisualTest!.setView({ zoom: 0 }));
	await expect.poll(() => group.evaluate(node => Number((node as SVGElement).style.opacity))).toBeGreaterThan(0.5);
	await scrollSection(page, ids[4], 190);
	await expect.poll(() => group.evaluate(node => Number((node as SVGElement).style.opacity))).toBe(0);
});

for (const viewport of [{ width: 2456, height: 1000 }, { width: 2754, height: 1554 }]) {
	test(`all six callouts have a sustained visible span in 3XL at ${viewport.width}px`, async ({ page }, info) => {
		test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU.');
		test.slow();
		await page.setViewportSize(viewport);
		await page.goto(path);
		await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
		for (const id of ids) {
			// Check both directions around the authored pose, not just a single lucky frame.
			// The first feature has a shorter preceding window for the product overview.
			for (const fraction of id === ids[0] ? [0, 0.15, 0] : [-0.15, 0, 0.15, 0]) {
				await scrollCalloutPose(page, id, fraction);
				await expect.poll(() => page.locator(`[data-spatial-callout="${id}"]`).evaluate(node => Number((node as SVGElement).style.opacity)), { message: `${id} at ${fraction} section heights from its pose` }).toBeGreaterThan(fraction === 0 ? 0.9 : 0.5);
				const visible = await page.evaluate(() => ({
					lines: [...document.querySelectorAll<SVGElement>('[data-spatial-callout]')].filter(n => Number(n.style.opacity) > 0).map(n => n.dataset.spatialCallout),
					panels: [...document.querySelectorAll<HTMLElement>('[data-spatial-split-section]')].filter(n => n.hasAttribute('data-active')).map(n => n.id)
				}));
				expect(visible).toEqual({ lines: [id], panels: [id] });
			}
			if (id === ids[2]) await page.screenshot({ path: info.outputPath('screwdriver-callout.png') });
		}
	});
}

async function scrollCalloutPose(page: Page, id: string, fraction = 0) {
	await page.evaluate(({ id, fraction }) => {
		const section = document.getElementById(id)!;
		const rect = section.getBoundingClientRect();
		const split = section.dataset.composition === 'split';
		const pane = getComputedStyle(document.querySelector('[data-spatial-detail-pane-body]')!);
		const root = document.querySelector('[data-spatial-element-root]')!;
		const top = split ? parseFloat(pane.paddingTop) : parseFloat(getComputedStyle(root).getPropertyValue('--spatial-element-section-scroll-offset')) || 24;
		const bottom = split ? innerHeight - parseFloat(getComputedStyle(document.querySelector('.spatial-element-pane-cover-bottom')!).height) : innerHeight;
		const focus = parseFloat(getComputedStyle(root).getPropertyValue('--spatial-split-focus-y'));
		scrollTo({ top: window.__stageVisualTest!.getDetailPose()!.scrollY + rect.top + rect.height * (0.5 + fraction) - (Number.isFinite(focus) ? focus : (top + bottom) / 2), behavior: 'instant' });
	}, { id, fraction });
	await expect.poll(() => page.evaluate(() => Math.abs(window.__stageVisualTest!.getDetailPose()!.scrollY - scrollY))).toBeLessThan(1);
	await page.evaluate(() => window.__stageVisualTest!.settle(2));
}

test('fallback header poster is loaded and painted above the sticky header', async ({ page }, info) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.setViewportSize({ width: 1920, height: 1000 });
	await page.goto(path);
	// Fallback content scrolls natively and does not own an active 3D pose.
	await page.locator('#' + ids[0]).evaluate(node =>
		scrollTo({ top: scrollY + node.getBoundingClientRect().top - 170, behavior: 'instant' })
	);
	await expect(page.locator('#' + ids[0])).toBeInViewport();
	const poster = page.locator('.sticky-minimap-poster');
	await expect(poster).toBeVisible();
	await expect.poll(() => poster.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
	expect(await poster.evaluate(node => {
		const image = node.getBoundingClientRect(), header = node.closest('header')!.getBoundingClientRect();
		return Math.abs(image.top + image.height / 2 - header.top - header.height / 2);
	})).toBeLessThan(1);
	expect(await poster.evaluate(node => {
		const rect = node.getBoundingClientRect();
		return node.closest('a') === document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)?.closest('a');
	})).toBe(true);
	await expect(page.locator('[data-spatial-callout]')).toHaveCount(0);
	await page.screenshot({ path: info.outputPath('fallback-header-poster.png') });
});

async function scrollSection(page: Page, id: string, top = 170) {
	await page.evaluate(
		({ id, top }) => {
			const node = document.getElementById(id)!;
			window.scrollTo({
				top:
					(window.__stageVisualTest?.getDetailPose()?.scrollY ?? window.scrollY) +
					node.getBoundingClientRect().top -
					top,
				behavior: 'instant'
			});
		},
		{ id, top }
	);
	await expect(page.locator('#' + id)).toHaveAttribute('data-active', 'true');
}

test('a rotated compact overview stays in its viewport slot on the first scroll', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU, 'requires the live detail stage');
	await page.setViewportSize({ width: 628, height: 726 });
	await page.goto('/showcase/playground/brick-police-medi/?stage-test=1');
	await page.waitForFunction(() =>
		window.__stageVisualTest?.getCatalogPresentation()?.representations.hero === 'high'
	);
	const read = () => page.evaluate(() => window.__stageVisualTest!.getDetailPose()!);
	await page.mouse.move(530, 480);
	await page.mouse.down();
	await page.mouse.move(457, 480, { steps: 10 });
	await page.mouse.up();
	await expect.poll(async () => (await read()).manual).toBe(true);
	const initial = (await read()).modelFrame!;
	expect(initial.top).toBeGreaterThan(0);
	for (const y of [240, 1080, 0, 240]) {
		await page.mouse.wheel(0, y - (await page.evaluate(() => scrollY)));
		await expect.poll(async () => (await read()).scrollY).toBeCloseTo(y, 0);
		if (y === 240) expect((await read()).modelFrame!.top).toBeCloseTo(initial.top, 0);
	}
});

test('manual hero pose keeps its focus with subtle parallax and eases directly into the first split pose', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU.');
	test.slow();
	await page.setViewportSize({ width: 1440, height: 1000 });
	await page.goto(path);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	// Exercise a long introduction, so the first split is well outside the viewport.
	await page.locator('#product').evaluate((node) => {
		node.style.minHeight = '900px';
	});
	const read = () => page.evaluate(() => window.__stageVisualTest!.getDetailPose()!);
	await page.waitForTimeout(600);
	const initial = await read();
	// Rotate and pan on the unobstructed hero background.
	await page.mouse.move(100, 300);
	await page.mouse.down();
	await page.mouse.move(300, 480, { steps: 10 });
	await page.mouse.up();
	await page.mouse.move(100, 300);
	await page.mouse.down({ button: 'right' });
	await page.mouse.move(170, 340, { steps: 10 });
	await page.mouse.up({ button: 'right' });
	await expect.poll(async () => (await read()).manual).toBe(true);
	// Pan damping is frame based. Wait for the settled pose on slower GPUs too.
	await page.evaluate(() => window.__stageVisualTest!.settle(120));
	const manual = await read();
	expect(manual.position).not.toEqual(initial.position);
	expect(manual.target).not.toEqual(initial.target);
	// The first section now reserves a reading margin before camera travel.
	// Use its authored interval, then verify every interpolated target independently.
	const station = manual.anchors![1];
	expect(station.id).toBe(ids[0]);
	const start = station.transitionStart!, end = station.scrollY;
	expect(end).toBeGreaterThan(start);
	expect(start).toBeGreaterThan(200);
	const at = async (y: number) => {
		const top = Math.round(y);
		await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), top);
		await expect.poll(async () => Math.abs((await read()).scrollY - top)).toBeLessThan(0.1);
		return read();
	};
	for (const y of [start / 4, start * 0.75, 0, start - 1]) {
		const held = await at(y);
		const direction = (pose: typeof held) => pose.position.map((v, i) => v - pose.target![i]);
		const a = direction(manual), b = direction(held);
		const length = (v: number[]) => Math.hypot(...v);
		const angle = Math.acos(Math.min(1, a.reduce((sum, v, i) => sum + v * b[i], 0) / length(a) / length(b)));
		// At this 1000 px viewport the 9° parallax approaches its limit over 400 px.
		const expectedPitch = 9 * (1 - Math.exp(-held.scrollY / 400));
		expect(angle).toBeCloseTo(expectedPitch * Math.PI / 180, 5);
		expect(length(b)).toBeCloseTo(length(a), 5);
		if (y > 0) expect(angle).toBeGreaterThan(0.001);
		for (let axis = 0; axis < 3; axis++) {
			if (y === 0) expect(held.position[axis]).toBeCloseTo(manual.position[axis], 5);
			expect(held.target![axis]).toBeCloseTo(manual.target![axis], 5);
		}
	}
	const samples = [];
	for (const fraction of [0.25, 0.5, 0.75])
		samples.push(await at(start + (end - start) * fraction));
	const destination = await at(end);
	for (const sample of samples) {
		const t = (sample.scrollY - start) / (end - start);
		const progress = t < 0.5 ? 2 * t ** 2 : 1 - (-2 * t + 2) ** 2 / 2;
		for (let axis = 0; axis < 3; axis++) {
			const expected =
				manual.target![axis] + (destination.target![axis] - manual.target![axis]) * progress;
			expect(sample.target![axis]).toBeCloseTo(expected, 4);
		}
	}
});

test('split content stays readable in fallback, both sides, 3XL and short-height flow', async ({
	page
}, info) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
	await page.goto(path);
	await expect(page.locator('[data-spatial-split-section]')).toHaveCount(6);
	for (const [width, height] of [
		[390, 844],
		[700, 900],
		[1000, 900],
		[1440, 1000],
		[1920, 1080],
		[2456, 1000],
		[2456, 480]
	]) {
		await page.setViewportSize({ width, height });
		await page.waitForTimeout(500); // Allow the existing reading-anchor restoration to finish before a new navigation.
		await scrollSection(page, ids[1], width > 2400 && height > 600 ? 220 : 170);
		await expect(page.locator('#' + ids[1])).toHaveAttribute(
			'data-composition',
			width > 2400 && height > 600 ? 'split' : 'flow'
		);
		await expect
			.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
			.toBe(true);
		const panel = page.locator('#' + ids[1] + ' .spatial-split-content');
		expect(await panel.evaluate((e) => e.scrollHeight <= e.clientHeight + 1)).toBe(true);
		await page.screenshot({ path: info.outputPath(`fallback-${width}-${height}.png`) });
	}
	for (const id of ids) {
		const image = page.locator('#' + id + ' .zyklop-feature img');
		await image.scrollIntoViewIfNeeded();
		await expect
			.poll(() => image.evaluate((e) => (e as HTMLImageElement).naturalWidth))
			.toBeGreaterThan(0);
	}
});

test('scroll poses, manual takeover, global wheel, fullscreen and end boundary use one document', async ({
	page
}, info) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU; fallback is tested separately.');
	test.slow();
	await page.setViewportSize({ width: 1440, height: 1000 });
	await page.goto(path);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	const initialCanvasCount = await page.locator('.stage canvas').count();
	const read = () => page.evaluate(() => window.__stageVisualTest!.getDetailPose()!);
	for (const id of ids) {
		await scrollSection(page, id);
		await expect.poll(async () => (await read()).activeId).toBe(id);
		await expect
			.poll(() => page.evaluate(() => window.__stageVisualTest!.getState().uiFocus))
			.toBe(0);
		await page.screenshot({ path: info.outputPath(id + '.png') });
	}
	await scrollSection(page, ids[0]);
	await page.mouse.move(1200, 400); // HTML content.
	const y = await page.evaluate(() => scrollY);
	await page.evaluate(() =>
		window.dispatchEvent(
			new WheelEvent('wheel', {
				ctrlKey: true,
				deltaY: -10,
				clientX: 1200,
				clientY: 400,
				bubbles: true,
				cancelable: true
			})
		)
	);
	await expect.poll(async () => (await read()).manual).toBe(true);
	await page.waitForTimeout(600);
	expect(await page.evaluate(() => scrollY)).toBe(y);
	const manual = await read();
	await page.waitForTimeout(400);
	expect((await read()).position).toEqual(manual.position);
	await page.mouse.wheel(0, 60);
	await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y);
	await expect.poll(async () => (await read()).manual).toBe(false);
	// The current scroll-owned zoom handoff spans up to 360px. Complete it
	// before requiring exact zero focus, rather than sampling its fading tail.
	await page.mouse.wheel(0, 360);
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getState().uiFocus))
		.toBe(0);
	// Start on empty model background, then cross the HTML panel with capture held.
	await page.mouse.move(100, 200);
	await page.mouse.down();
	await page.mouse.move(1200, 450, { steps: 12 });
	await page.mouse.up();
	await expect.poll(async () => (await read()).manual).toBe(true);
	await page.screenshot({ path: info.outputPath('manual-drag.png') });
	const fullscreen = page.getByRole('button', { name: 'Fullscreen', exact: true });
	// The hero view control is restored by returning to the top.
	await page.evaluate(() => scrollTo(0, 0));
	await fullscreen.click();
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-fullscreen', '');
	await page.mouse.move(500, 400);
	await page.mouse.wheel(0, 900);
	await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-fullscreen', '');
	await page.keyboard.press('Escape');
	await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
	await page.evaluate(() =>
		window.dispatchEvent(
			new WheelEvent('wheel', {
				ctrlKey: true,
				deltaY: -10,
				clientX: 500,
				clientY: 300,
				cancelable: true
			})
		)
	);
	await page.waitForTimeout(600);
	const end = await read();
	await page.mouse.wheel(0, 500);
	await page.waitForTimeout(300);
	expect((await read()).manual).toBe(true);
	expect((await read()).position).toEqual(end.position);
	expect(await page.locator('.stage canvas').count()).toBe(initialCanvasCount);
	expect(await page.locator('[data-spatial-split-section] canvas').count()).toBe(0);
});

test('WebGPU views fit XS, medium, large and the actual 3XL composition', async ({
	page
}, info) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU.');
	test.slow();
	await page.goto(path);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	for (const [width, height] of [
		[390, 844],
		[1000, 900],
		[1920, 1080],
		[2456, 1000],
		[2456, 480]
	]) {
		await page.setViewportSize({ width, height });
		await page.waitForTimeout(350); // Allow the existing reading-anchor restoration to finish before a new navigation.
		await scrollSection(page, ids[3], width > 2400 && height > 600 ? 220 : 170);
		await page.screenshot({ path: info.outputPath(`enhanced-${width}-${height}.png`) });
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
			true
		);
	}
});

test('direct 3XL entry retains its product minimap and reveals content after additional zoom', async ({
	page
}, info) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU.');
	test.slow();
	await page.setViewportSize({ width: 2456, height: 1000 });
	await page.goto(path + '#' + ids[4]);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	await expect(page.locator('#' + ids[4])).toHaveAttribute('data-active', 'true');
	const panel = page.locator('#' + ids[4] + ' .spatial-split-content');
	const before = await page.evaluate(() => ({
		y: scrollY,
		height: document.documentElement.scrollHeight,
		minimap: window.__stageVisualTest!.getMinimapOrientation()?.rest
	}));
	await panel.dispatchEvent('wheel', {
		ctrlKey: true,
		deltaY: -1200,
		clientX: 1800,
		clientY: 400,
		bubbles: true,
		cancelable: true
	});
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getState().uiFocus))
		.toBeGreaterThan(0.8);
	expect(await page.evaluate(() => scrollY)).toBe(before.y);
	expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(before.height);
	expect(
		await page.evaluate(() => window.__stageVisualTest!.getMinimapOrientation()?.rest)
	).toEqual(before.minimap);
	await page.mouse.move(1800, 400);
	// The close-up yields to actual document travel over up to 360 CSS px.
	// A partial scroll must reveal the panel gradually, even after input stops.
	const focus = () => page.evaluate(() => window.__stageVisualTest!.getState().uiFocus);
	await page.mouse.wheel(0, 180);
	await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before.y);
	await expect.poll(focus).toBeLessThan(0.8);
	expect(await focus()).toBeGreaterThan(0);
	await page.mouse.wheel(0, 240);
	await expect.poll(focus).toBe(0);
	expect(await page.evaluate(() => scrollY)).toBeGreaterThan(before.y);
	await page.screenshot({ path: info.outputPath('3xl-content-restored.png') });
});

test('browser touch pipeline claims multiple fingers before native scrolling starts', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU and Chromium touch dispatch.');
	test.slow();
	await page.setViewportSize({ width: 1440, height: 1000 });
	await page.goto(path);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	const cdp = await page.context().newCDPSession(page);
	const send = (type: string, points: number[][]) =>
		cdp.send('Input.dispatchTouchEvent', {
			type,
			touchPoints: points.map(([id, x, y]) => ({ id, x, y }))
		});
	await send('touchStart', [[1, 150, 600]]);
	await send('touchStart', [
		[1, 150, 600],
		[2, 400, 600]
	]);
	await send('touchMove', [
		[1, 130, 560],
		[2, 440, 560]
	]);
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getDetailPose()?.manual))
		.toBe(true);
	const y = await page.evaluate(() => scrollY);
	await send('touchStart', [
		[1, 130, 560],
		[2, 440, 560],
		[3, 300, 450]
	]);
	await send('touchMove', [
		[1, 140, 570],
		[2, 450, 570],
		[3, 310, 460]
	]);
	await send('touchEnd', [
		[1, 140, 570],
		[3, 310, 460]
	]);
	await send('touchEnd', [[1, 140, 570]]);
	await send('touchEnd', []);
	expect(await page.evaluate(() => scrollY)).toBe(y);
	await send('touchStart', [
		[1, 150, 600],
		[2, 400, 600]
	]);
	await send('touchCancel', []);
	await page.mouse.move(200, 300);
	await page.mouse.down();
	await page.mouse.move(260, 340);
	await page.mouse.up();
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getDetailPose()?.manual))
		.toBe(true);
});

test('late long content updates anchors and menu navigation resumes a manual pose', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU.');
	test.slow();
	await page.setViewportSize({ width: 1440, height: 1000 });
	await page.goto(path);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	await scrollSection(page, ids[1]);
	const before = await page
		.locator('#' + ids[2])
		.evaluate((e) => e.getBoundingClientRect().top + scrollY);
	await page.locator('#' + ids[1] + ' .spatial-split-content').evaluate((e) => {
		const content = document.createElement('p');
		content.textContent = 'Additional asynchronously loaded content. '.repeat(400);
		e.append(content);
	});
	await expect
		.poll(() => page.locator('#' + ids[2]).evaluate((e) => e.getBoundingClientRect().top + scrollY))
		.toBeGreaterThan(before + 500);
	expect(
		await page
			.locator('#' + ids[1] + ' .spatial-split-content')
			.evaluate((e) => e.scrollHeight <= e.clientHeight + 1)
	).toBe(true);
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	await page.evaluate(() =>
		window.dispatchEvent(
			new WheelEvent('wheel', {
				ctrlKey: true,
				deltaY: -10,
				clientX: 500,
				clientY: 300,
				cancelable: true
			})
		)
	);
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getDetailPose()?.manual))
		.toBe(true);
	await page.locator('#' + ids[1] + ' .spatial-split-content').evaluate((node, id) => {
		const link = document.createElement('a'); link.href = '#' + id; link.textContent = 'Next feature'; node.prepend(link); link.click();
	}, ids[3]);
	await expect(page.locator('#' + ids[3])).toHaveAttribute('data-active', 'true');
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getDetailPose()?.manual))
		.toBe(false);
	await expect(page.locator('[data-spatial-element-tab-navigation-active]')).toHaveCount(0);
	await page.evaluate(() => scrollTo(0, 0));
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getDetailPose()?.activeId))
		.toBe('overview');
	await expect
		.poll(() => page.evaluate(() => window.__stageVisualTest!.getState().uiFocus))
		.toBe(0);
});

test('panel drags stay native, background right drag pans and nested wheel scrolls its own content', async ({
	page
}) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU.');
	test.slow();
	await page.setViewportSize({ width: 1440, height: 1000 });
	await page.goto(path);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', {
		timeout: 60000
	});
	await scrollSection(page, ids[0]);
	await page.evaluate(() => window.__stageVisualTest!.settle(30));
	const panel = page.locator('#' + ids[0] + ' .spatial-split-content');
	const box = (await panel.boundingBox())!;
	const read = () => page.evaluate(() => window.__stageVisualTest!.getDetailPose()!);
	const start = await read();
	await page.mouse.move(box.x + 30, box.y + 35);
	await page.mouse.down();
	await page.mouse.move(150, 300, { steps: 8 });
	await page.mouse.up();
	expect((await read()).manual).toBe(false);
	expect((await read()).target).toEqual(start.target);
	const context = await panel.evaluate((e) => {
		const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
		e.dispatchEvent(event);
		return event.defaultPrevented;
	});
	expect(context).toBe(false);
	await page.mouse.move(100, 300);
	await page.mouse.down({ button: 'right' });
	await page.mouse.move(180, 340, { steps: 8 });
	const modelContext = await page.locator('.stage-webgpu-background').evaluate((e) => {
		const event = new MouseEvent('contextmenu', {
			bubbles: true,
			cancelable: true,
			clientX: 180,
			clientY: 340
		});
		e.dispatchEvent(event);
		return event.defaultPrevented;
	});
	expect(modelContext).toBe(true);
	await page.mouse.up({ button: 'right' });
	expect((await read()).manual).toBe(true);
	expect((await read()).target).not.toEqual(start.target);
	await panel.evaluate((e) => {
		const scroller = document.createElement('div');
		scroller.dataset.testWheelScroller = '';
		scroller.style.cssText = 'height:100px;overflow:auto';
		const child = document.createElement('div');
		child.style.height = '500px';
		scroller.append(child);
		e.prepend(scroller);
	});
	const scroller = panel.locator('[data-test-wheel-scroller]');
	const wheelBox = (await scroller.boundingBox())!;
	const documentY = await page.evaluate(() => scrollY);
	await page.mouse.move(wheelBox.x + wheelBox.width / 2, wheelBox.y + 50);
	// Only trusted wheel input exercises the browser's native scrolling default.
	await page.mouse.wheel(0, 120);
	await expect.poll(() => scroller.evaluate(e => e.scrollTop)).toBeGreaterThan(80);
	expect(await page.evaluate(() => scrollY)).toBe(documentY);
	await scroller.evaluate(e => e.remove());
});


test('h2 navigation and feature links animate directly between distant split poses', async ({ page }) => {
	test.slow();
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU.');
	await page.setViewportSize({ width: 1440, height: 1000 });
	await page.goto(path);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	await expect(page.locator('[data-spatial-split-section] h3')).toHaveCount(6);
	const tabs = page.locator('[data-spatial-element-tab-list]');
	await expect(tabs.locator('a')).toHaveCount(5);
	await expect(tabs.locator('[href^="#zyklop-"]')).toHaveCount(0);
	await expect(page.locator('.feature-list a[href^="#zyklop-"]')).toHaveCount(6);
	await page.locator('.feature-list a[href="#' + ids[0] + '"]').click();
	await page.waitForTimeout(1000);
	await expect(tabs.locator('[href="#product"]')).toHaveAttribute('aria-current', 'location');
	const samples = await page.evaluate(async (id) => {
		const link = document.createElement('a'); link.href = '#' + id; document.getElementById('zyklop-kugelarretierung')!.append(link);
		const positions: number[][] = [];
		const begin = performance.now();
		const done = new Promise<number[][]>(resolve => {
			const read = () => {
				const target = window.__stageVisualTest!.getDetailPose()!.target;
				if (target) positions.push(target);
				if (performance.now() - begin < 1000) requestAnimationFrame(read); else resolve(positions);
			}; read();
		});
		link.click(); link.remove(); return done;
	}, ids[4]);
	expect(samples.length).toBeGreaterThan(3);
	const first = samples[0], last = samples.at(-1)!;
	for (const sample of samples) for (let axis = 0; axis < 3; axis++) {
		expect(sample[axis]).toBeGreaterThanOrEqual(Math.min(first[axis], last[axis]) - 0.0001);
		expect(sample[axis]).toBeLessThanOrEqual(Math.max(first[axis], last[axis]) + 0.0001);
	}
	await expect(page.locator('#' + ids[4])).toHaveAttribute('data-active', 'true');
	// The final pose survives ordinary media/about sections.
	await scrollSection(page, ids[5]);
	await page.evaluate(() => scrollBy(0, 1000));
	await page.waitForTimeout(700);
	const before = await page.evaluate(() => window.__stageVisualTest!.getDetailPose()!);
	await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
	await page.waitForTimeout(700);
	const after = await page.evaluate(() => window.__stageVisualTest!.getDetailPose()!);
	expect(after.target).toEqual(before.target);
	expect(after.position).toEqual(before.position);
});

test('split zoom clears chrome and keeps the hero minimap scale and viewport ring', async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU.');
	test.slow();
	await page.setViewportSize({ width: 1440, height: 1000 });
	await page.goto(path);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	const zoom = async () => {
		await page.mouse.move(900, 600);
		await page.evaluate(() => window.dispatchEvent(new WheelEvent('wheel', { ctrlKey: true, deltaY: -2400, clientX: 900, clientY: 600, cancelable: true })));
		await expect.poll(() => page.evaluate(() => window.__stageVisualTest!.getState().uiFocus)).toBe(1);
		await page.waitForTimeout(600);
	};
	await zoom();
	const hero = await page.evaluate(() => window.__stageVisualTest!.getMinimapRenderStats());
	await scrollSection(page, ids[4]);
	await expect.poll(() => page.evaluate(() => window.__stageVisualTest!.getState().uiFocus)).toBe(0);
	await zoom();
	const split = await page.evaluate(() => window.__stageVisualTest!.getMinimapRenderStats());
	expect(split.modelScale).toBeCloseTo(hero.modelScale, 4);
	expect(split.viewportRingVisible).toBe(true);
	expect(split.viewportRingOpacity).toBeGreaterThan(0.9);
	const chrome = page.locator('[data-spatial-element-sticky-header]');
	await expect(chrome).toHaveCSS('opacity', '0');
	await expect(page.locator('[data-spatial-element-sticky-tabs]')).toHaveCSS('visibility', 'hidden');
	const panel = page.locator('#' + ids[4] + ' .spatial-split-content');
	await expect(panel).toHaveCSS('visibility', 'hidden');
	expect(await panel.evaluate(e => getComputedStyle(e).filter)).not.toBe('none');
	expect(await panel.evaluate(e => getComputedStyle(e).transform)).not.toBe('none');
	const mini = await page.evaluate(() => ({ panel: window.__stageVisualTest!.getMinimapRect()!, model: window.__stageVisualTest!.getMinimapModelRect()! }));
	expect(mini.model.width).toBeLessThan(mini.panel.width);
	expect(mini.model.height).toBeLessThan(mini.panel.height);
	await page.screenshot({ path: info.outputPath('split-zoom.png') });
});


for (const width of [1440, 2456]) test(`SpaceMouse and mouse zoom share UI clearance at ${width}px`, async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU; SpaceMouse transactions are simulated.');
	test.slow();
	await page.setViewportSize({ width, height: 1000 });
	await page.goto(path);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	const focus = () => page.evaluate(() => window.__stageVisualTest!.getState().uiFocus);
	for (const feature of [undefined, ids[4]]) {
		if (feature) await scrollSection(page, feature);
		await expect.poll(focus).toBe(0);
		const y = await page.evaluate(() => scrollY);
		await page.evaluate(() => {
			window.__stageVisualTest!.driveSpaceMouseZoom(0.99, 2);
			window.__stageVisualTest!.stopSpaceMouse();
		});
		await expect.poll(focus).toBe(1);
		if (width >= 2300) await expect(page.locator('[data-spatial-detail-pane-body]')).toHaveAttribute('inert', '');
		else if (feature) await expect(page.locator('#' + feature + ' .spatial-split-content')).toHaveCSS('visibility', 'hidden');
		await page.evaluate(() => {
			window.__stageVisualTest!.driveSpaceMouseZoom(0, 2);
			window.__stageVisualTest!.stopSpaceMouse();
		});
		await expect.poll(focus).toBeLessThan(0.001);
		if (feature) await expect(page.locator('#' + feature + ' .spatial-split-content')).toHaveCSS('visibility', 'visible');
		await page.evaluate(() => window.dispatchEvent(new WheelEvent('wheel', { ctrlKey: true, deltaY: -5000, clientX: 500, clientY: 400, cancelable: true })));
		await expect.poll(focus).toBe(1);
		await page.waitForTimeout(500);
		await page.evaluate(() => {
			window.__stageVisualTest!.driveSpaceMouseZoom(0, 2);
			window.__stageVisualTest!.stopSpaceMouse();
		});
		await expect.poll(focus).toBeLessThan(0.001);
		expect(await page.evaluate(() => scrollY)).toBe(y);
	}
});

test('server HTML contains h2 navigation and all six linked subfeatures without JavaScript', async ({ browser, baseURL }) => {
	const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
	try {
		const page = await context.newPage();
		await page.goto(path);
		const tabs = page.locator('[data-spatial-element-tab-list]');
		await expect(tabs.locator('a')).toHaveCount(5);
		await expect(tabs.locator('[href="#product"]')).toHaveText('Features');
		await expect(tabs.locator('[href^="#zyklop-"]')).toHaveCount(0);
		await expect(page.locator('[data-spatial-split-section] h3')).toHaveCount(6);
		await expect(page.locator('.feature-list a[href^="#zyklop-"]')).toHaveCount(6);
	} finally { await context.close(); }
});
