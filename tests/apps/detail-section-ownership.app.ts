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
			samples.push({ y: state.scrollY, nativeY: scrollY, story, content: state.contentPresentation,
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
	expect(samples.some(frame => frame.story.progress > 0.1 && frame.story.progress < 0.9)).toBe(true);
	for (const frame of samples) {
		const diagnostic = JSON.stringify(frame);
		expect(frame.content, diagnostic).toBeDefined();
		if (frame.content?.ownerId) expect(frame.current, diagnostic).toBe(parent(frame.content.ownerId));
		const highlights = frame.emphasis.filter(section => section.opacity > 0.001);
		expect(highlights.length, diagnostic).toBeLessThanOrEqual(1);
		if (frame.content && frame.content.opacity > 0.001) {
			expect(highlights.map(section => section.id), diagnostic).toEqual([frame.content.ownerId]);
			expect(highlights[0].opacity, diagnostic).toBeCloseTo(frame.content.opacity, 5);
		} else expect(highlights, diagnostic).toEqual([]);
		const a = frame.links.find(link => link.id === parent(frame.from))!;
		const b = frame.links.find(link => link.id === parent(frame.to))!;
		const expectedLeft = a.left + (b.left - a.left) * frame.story.progress;
		const expectedWidth = a.width + (b.width - a.width) * frame.story.progress;
		expect(Math.abs(frame.indicator - expectedLeft), diagnostic).toBeLessThan(0.1);
		expect(Math.abs(frame.indicatorWidth - expectedWidth), diagnostic).toBeLessThan(0.1);
	}
}

async function expectOrdinarySection(page: Page, id: string, exactIndicator = true) {
	await expect(currentTab(page)).toHaveAttribute('href', '#' + id);
	await expect.poll(async () => (await pose(page)).contentPresentation?.ownerId).toBeUndefined();
	await expect.poll(async () => page.locator('[data-spatial-split-section]').evaluateAll(nodes => nodes
		.filter(node => Number.parseFloat(getComputedStyle(node).getPropertyValue('--spatial-section-emphasis')) > 0.001).length)).toBe(0);
	const indicator = await page.evaluate(id => {
		const links = document.querySelector<HTMLElement>('[data-spatial-element-tab-links]')!;
		const link = links.querySelector<HTMLElement>(`[data-spatial-element-tab-id="${id}"]`)!;
		const selection = links.querySelector<HTMLElement>('[data-spatial-element-tab-selection]')!;
		const tabs = [...links.querySelectorAll<HTMLElement>('[data-spatial-element-tab-id]')];
		const index = tabs.indexOf(link);
		return { actual: new DOMMatrixReadOnly(getComputedStyle(selection).transform).m41, expected: link.offsetLeft,
			previous: tabs[index - 1]?.offsetLeft, next: tabs[index + 1]?.offsetLeft };
	}, id);
	if (exactIndicator) expect(Math.abs(indicator.actual - indicator.expected)).toBeLessThan(0.1);
	else {
		// A short introduction may reach the next section's transition window at
		// its anchor. Its tab must remain dominant without forbidding scroll progress.
		if (indicator.previous !== undefined) expect(indicator.actual).toBeGreaterThan((indicator.previous + indicator.expected) / 2);
		if (indicator.next !== undefined) expect(indicator.actual).toBeLessThan((indicator.next + indicator.expected) / 2);
	}
}

for (const width of [1918, 2754]) test(`Assembly and Inspection share panel, submenu and indicator ownership in both directions at ${width}`, async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU, 'Requires WebGPU.'); test.slow();
	await open(page, '/showcase/playground/brick-police-micro/', width);
	await expectOrdinarySection(page, 'overview');
	await page.locator('[data-spatial-element-tab-list] a[href="#the-build"]').click();
	await expect(page.locator('[data-spatial-element-tab-navigation-active]')).toHaveCount(0);
	await expectOrdinarySection(page, 'the-build', false);
	const assemblyY = await station(page, 1);
	await expect(currentTab(page)).toHaveAttribute('href', '#assembly-instructions');
	// A partial build makes content completion observable without changing ownership.
	await page.locator('#assembly-instructions-step').evaluate(node => {
		const slider = node as HTMLInputElement;
		slider.value = String(Math.max(1, Math.floor(Number(slider.max) / 2)));
		slider.dispatchEvent(new Event('input', { bubbles: true }));
	});
	const inspectionY = (await pose(page)).anchors![2].scrollY;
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
		if (direction === 'up') await page.screenshot({ path: info.outputPath('upward-shared-section.png') });
		await station(page, direction === 'down' ? 2 : 1);
	}
	// A final ordinary section must take over the menu while the last pose is held.
	await page.locator('[data-spatial-element-tab-list] a[href="#design-notes"]').click();
	await expect(page.locator('[data-spatial-element-tab-navigation-active]')).toHaveCount(0);
	await expectOrdinarySection(page, 'design-notes');
	await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
	await expectOrdinarySection(page, 'design-notes');
	await expect(page.locator('#design-notes')).toBeInViewport();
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
		expect(samples.every(frame => frame.current === 'product')).toBe(true);
	}
	await expect(page.locator('[data-spatial-element-tab-list] [href^="#zyklop-"]')).toHaveCount(0);
	await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
	await expectOrdinarySection(page, 'demo-notice');
});
