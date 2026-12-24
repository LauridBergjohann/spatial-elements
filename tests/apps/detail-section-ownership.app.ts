import { expect, test, type Page } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

const pose = (page: Page) => page.evaluate(() => window.__stageVisualTest!.getDetailPose()!);
const currentTab = (page: Page) => page.locator('[data-spatial-element-tab-list] a[aria-current="location"]');

async function open(page: Page, path: string, width: number) {
	await page.setViewportSize({ width, height: 910 });
	await page.goto(path + '?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	await expect.poll(async () => (await pose(page)).anchors?.length ?? 0).toBeGreaterThan(2);
	await expect(page.locator('[data-spatial-element-tab-indicator-ready]')).toBeVisible();
	await page.mouse.move(width / 2, 20);
}

async function station(page: Page, index: number) {
	const y = (await pose(page)).anchors![index].scrollY;
	await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y);
	// Document scrolling rounds fractional station coordinates to CSS pixels.
	await expect.poll(async () => Math.abs((await pose(page)).scrollY - y)).toBeLessThan(1);
	await expect.poll(async () => (await pose(page)).story?.position).toBe(index);
	return y;
}

/** Record painted ownership, not only the eventual endpoint after a delay. */
const sweep = (page: Page, from: number, to: number, duration = 0) => page.evaluate(async ({ from, to, duration }) => {
	const samples = [];
	const start = performance.now();
	for (let step = 0; step <= 20 || performance.now() - start < duration; step++) {
		scrollTo({ top: from + (to - from) * Math.min(1, step / 20), behavior: 'instant' });
		for (let frame = 0; frame < 2; frame++) {
			// Let the shared scroll clock and Svelte's same-frame DOM writes finish.
			await new Promise<void>(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
			const state = window.__stageVisualTest!.getDetailPose()!, story = state.story!;
			const list = document.querySelector<HTMLElement>('[data-spatial-element-tab-links]')!;
			const selection = list.querySelector<HTMLElement>('[data-spatial-element-tab-selection]')!;
			const links = [...list.querySelectorAll<HTMLElement>('[data-spatial-element-tab-id]')]
				.map(link => ({ id: link.dataset.spatialElementTabId!, left: link.offsetLeft, width: link.offsetWidth }));
			const emphasis = [...document.querySelectorAll<HTMLElement>('[data-spatial-split-section]')]
				.map(section => ({ id: section.id, opacity: Number.parseFloat(getComputedStyle(section).getPropertyValue('--spatial-section-emphasis')) || 0 }));
			const rail = document.querySelector<HTMLElement>('[data-spatial-element-media-rail]')!;
			samples.push({ time: performance.now(), y: state.scrollY, nativeY: scrollY, story, railHidden: rail.inert, content: state.contentPresentation,
				from: state.anchors![story.from].id, to: state.anchors![story.to].id,
				current: list.querySelector<HTMLElement>('[aria-current="location"]')?.dataset.spatialElementTabId,
				indicator: new DOMMatrixReadOnly(getComputedStyle(selection).transform).m41,
				indicatorWidth: Number.parseFloat(getComputedStyle(selection).width), links, emphasis });
		}
	}
	return samples;
}, { from, to, duration });

type Samples = Awaited<ReturnType<typeof sweep>>;
function synchronized(samples: Samples, parent = (id: string) => id) {
	expect(samples.length).toBeGreaterThan(20);
	const range = [samples[0], samples.at(-1)!].map(({ y, nativeY, story }) => ({ y, nativeY, story }));
	expect(samples.some(frame => frame.story.progress > 0.1 && frame.story.progress < 0.9), JSON.stringify(range)).toBe(true);
	let since = samples[0].time;
	let current = samples[0].current;
	for (const frame of samples) {
		if (frame.current !== current) { since = frame.time; current = frame.current; }
		const diagnostic = JSON.stringify(frame);
		expect(frame.content, diagnostic).toBeDefined();
		if (frame.content?.ownerId) expect(frame.current, diagnostic).toBe(parent(frame.content.ownerId));
		const highlights = frame.emphasis.filter(section => section.opacity > 0.001);
		expect(highlights.length, diagnostic).toBeLessThanOrEqual(1);
		if (frame.content && frame.content.opacity > 0.001) {
			expect(highlights.map(section => section.id), diagnostic).toEqual([frame.content.ownerId]);
			expect(highlights[0].opacity, diagnostic).toBeCloseTo(frame.content.opacity, 5);
		} else expect(highlights, diagnostic).toEqual([]);
		// The highlight finishes on its own clock even when the document stops.
		if (frame.time - since < 220) continue;
		const active = frame.links.find(link => link.id === frame.current)!;
		expect(Math.abs(frame.indicator - active.left), diagnostic).toBeLessThan(0.1);
		expect(Math.abs(frame.indicatorWidth - active.width), diagnostic).toBeLessThan(0.1);
	}
}

async function expectOrdinarySection(page: Page, id: string) {
	await expect(currentTab(page)).toHaveAttribute('href', '#' + id);
	await expect.poll(async () => (await pose(page)).contentPresentation?.ownerId).toBeUndefined();
	await expect.poll(async () => page.locator('[data-spatial-split-section]').evaluateAll(nodes => nodes
		.filter(node => Number.parseFloat(getComputedStyle(node).getPropertyValue('--spatial-section-emphasis')) > 0.001).length)).toBe(0);
	await expect.poll(() => page.evaluate(id => {
		const links = document.querySelector<HTMLElement>('[data-spatial-element-tab-links]')!;
		const link = links.querySelector<HTMLElement>(`[data-spatial-element-tab-id="${id}"]`)!;
		const selection = links.querySelector<HTMLElement>('[data-spatial-element-tab-selection]')!;
		const marker = getComputedStyle(selection);
		return Math.max(Math.abs(new DOMMatrixReadOnly(marker.transform).m41 - link.offsetLeft),
			Math.abs(parseFloat(marker.width) - link.offsetWidth));
	}, id)).toBeLessThan(0.1);
}

for (const width of [1918, 2754]) test(`Assembly and Inspection share panel, submenu and indicator ownership in both directions at ${width}`, async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU.'); test.slow();
	await open(page, '/showcase/playground/brick-police-micro/', width);
	await expectOrdinarySection(page, 'overview');
	await page.locator('[data-spatial-element-tab-list] a[href="#description"]').click();
	await expect(page.locator('[data-spatial-element-tab-navigation-active]')).toHaveCount(0);
	await expectOrdinarySection(page, 'description');
	const previewY = await station(page, 1);
	await expect(currentTab(page)).toHaveAttribute('href', '#assembly-instructions');
	// A partial build makes content completion observable without changing ownership.
	await page.locator('#assembly-instructions-step').evaluate(node => {
		const slider = node as HTMLInputElement;
		slider.value = String(Math.max(1, Math.floor(Number(slider.max) / 2)));
		slider.dispatchEvent(new Event('input', { bubbles: true }));
	});
	// Replacing the document preview with the selected step can change
	// the natural height of the 3XL reading pane. Sample both anchors together.
	await expect(page.locator('#assembly-instructions [aria-label="Parts for this step"]')).toBeAttached();
	if (width === 2754) {
		// This step is shorter than the PDF preview. Wait for the stage to
		// publish the new centre before choosing the midpoint of the sweep.
		await expect.poll(async () => (await pose(page)).anchors![1].scrollY).toBeLessThan(previewY - 1);
	}
	const [, assembly, inspection] = (await pose(page)).anchors!;
	const assemblyY = assembly.scrollY;
	const inspectionY = inspection.scrollY;
	for (const [direction, from, to] of [['down', assemblyY, inspectionY], ['up', inspectionY, assemblyY]] as const) {
		const pauseY = from + (to - from) * 0.57;
		const samples = await sweep(page, from, pauseY);
		await info.attach(direction + '-ownership.json', { body: JSON.stringify(samples), contentType: 'application/json' });
		expect(new Set(samples.map(frame => frame.story.ownerId))).toEqual(new Set(['assembly-instructions', 'parts-list']));
		synchronized(samples);
		// Assembly alpha may finish after a pause; that must not independently
		// switch the selected menu section or move the highlight to another panel.
		const paused = await sweep(page, pauseY, pauseY, 1200);
		await info.attach(direction + '-paused-ownership.json', { body: JSON.stringify(paused), contentType: 'application/json' });
		synchronized(paused);
		const path = [...samples, ...paused];
		const start = path[0].links.find(link => link.id === path[0].current)!.left;
		const end = path.at(-1)!.links.find(link => link.id === path.at(-1)!.current)!.left;
		expect(path.some(frame => frame.indicator > Math.min(start, end) + 1 &&
			frame.indicator < Math.max(start, end) - 1)).toBe(true);
		expect(path.at(-1)!.indicator).toBeCloseTo(end, 1);
		if (width === 2754) expect([...samples, ...paused].every(frame => frame.railHidden)).toBe(true);
		if (direction === 'up') await page.screenshot({ path: info.outputPath('upward-shared-section.png') });
		await station(page, direction === 'down' ? 2 : 1);
	}
	// A final ordinary section must take over the menu while the last pose is held.
	await page.locator('[data-spatial-element-tab-list] a[href="#related"]').click();
	await expect(page.locator('[data-spatial-element-tab-navigation-active]')).toHaveCount(0);
	await expectOrdinarySection(page, 'related');
	await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
	await expectOrdinarySection(page, 'related');
	await expect(page.locator('#related')).toBeInViewport();
	await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
	await expectOrdinarySection(page, 'overview');
});

for (const width of [1918, 2754]) test(`h3 feature ownership keeps its h2 parent selected through both scroll directions at ${width}`, async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU.'); test.slow();
	await open(page, '/showcase/workbench/zyklop-speed/', width);
	const firstY = await station(page, 2), nextY = (await pose(page)).anchors![3].scrollY;
	const parent = (id: string) => id.startsWith('zyklop-') ? 'product' : id;
	for (const [direction, from, to] of [['down', firstY, nextY], ['up', nextY, firstY]] as const) {
		const samples = await sweep(page, from, to);
		await info.attach(direction + '-feature-ownership.json', { body: JSON.stringify(samples), contentType: 'application/json' });
		synchronized(samples, parent);
		if (width === 2754) expect(samples.every(frame => frame.railHidden)).toBe(true);
		expect(samples.every(frame => frame.current === 'product')).toBe(true);
	}
	await expect(page.locator('[data-spatial-element-tab-list] [href^="#zyklop-"]')).toHaveCount(0);
	await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
	await expectOrdinarySection(page, 'demo-notice');
});
