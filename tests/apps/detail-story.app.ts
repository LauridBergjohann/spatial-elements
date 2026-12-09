import { expect, test, type Page } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

const pose = (page: Page) => page.evaluate(() => window.__stageVisualTest!.getDetailPose()!);

for (const width of [390, 1440]) test(`ordinary detail keeps hero viewport culling at ${width}`, async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width, height: 900 });
	await page.goto('/showcase/workbench/joker/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	await page.evaluate(() => window.__stageVisualTest!.settle(30));
	expect((await pose(page)).anchors).toHaveLength(1);
	expect((await pose(page)).modelFrame).toBeUndefined();
	const visibility = () => page.evaluate(() => window.__stageVisualTest!.getVisibilityStats());
	expect((await visibility()).stageViewportVisible).toBe(true);
	await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
	await expect.poll(async () => (await visibility()).stageViewportVisible).toBe(false);
	await expect.poll(async () => {
		const before = (await visibility()).stageModelRenderPasses;
		await page.evaluate(() => window.__stageVisualTest!.settle(24));
		return (await visibility()).stageModelRenderPasses - before;
	}).toBe(0);
	await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
	await expect.poll(async () => (await visibility()).stageViewportVisible).toBe(true);
});

async function open(page: Page) {
	await page.goto('/showcase/playground/brick-police-maxi/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	await expect.poll(() => page.evaluate(() => window.__stageVisualTest?.getSequence()?.effective?.ready)).toBe(true);
	await page.evaluate(() => window.__stageVisualTest!.settle(30));
}
async function atAnchor(page: Page, id: string) {
	const y = (await pose(page)).anchors!.find(a => a.id === id)!.scrollY;
	await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y);
	await expect.poll(async () => (await pose(page)).story?.ownerId).toBe(id);
	await expect.poll(async () => (await pose(page)).story?.opacity).toBe(1);
	await expect.poll(async () => (await pose(page)).story?.position).toBe((await pose(page)).anchors!.findIndex(a => a.id === id));
	await page.evaluate(() => window.__stageVisualTest!.settle(10));
	return y;
}

for (const width of [390, 1440, 2754]) test(`document-driven poses and independently completed Assembly content at ${width}`, async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width, height: 1000 }); await open(page);
	const initial = await pose(page);
	expect(initial.story?.position).toBe(0);
	const anchors = initial.anchors!;
	const assemblyY = anchors[1].scrollY, inspectionY = anchors[2].scrollY;
	const samples = await page.evaluate(async y => {
		const result: { position: number; opacity: number; top: number; controls: number }[] = [];
		for (let i = 0; i < 35; i++) {
			scrollTo({ top: y * i / 34, behavior: 'instant' });
			await new Promise<void>(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
			const p = window.__stageVisualTest!.getDetailPose()!;
			result.push({ position: p.story!.position, opacity: p.story!.opacity, top: p.modelFrame!.top,
				controls: Number(document.querySelector('[data-spatial-assembly-controls]')?.getAttribute('data-presentation-opacity') ?? 0) });
		}
		return result;
	}, assemblyY);
	expect(samples.some(p => p.position > 0.02 && p.position < 0.98)).toBe(true);
	expect(samples.some(p => p.opacity > 0.05 && p.opacity < 0.95)).toBe(true);
	expect(samples.some(p => p.controls > 0.01 && p.controls < 0.99)).toBe(true);
	await atAnchor(page, 'assembly-instructions');
	await page.locator('#assembly-instructions-step').evaluate(node => { (node as HTMLInputElement).value = '3'; node.dispatchEvent(new Event('input', { bubbles: true })); });
	const first = await pose(page);
	const transitionStart = Math.max(assemblyY, anchors[2].transitionStart ?? assemblyY);
	const middleY = transitionStart + (inspectionY - transitionStart) * 0.8;
	await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), middleY);
	await expect.poll(async () => (await pose(page)).story?.position).toBeCloseTo(1.8, 2);
	const end = await pose(page);
	expect(end.scrollY).toBeCloseTo(middleY, 0);
	expect(end.position).not.toEqual(first.position);
	await page.waitForTimeout(1200);
	expect((await pose(page)).modelFrame).toEqual(end.modelFrame);
	expect((await pose(page)).position).toEqual(end.position);
	expect(await page.evaluate(() => window.__stageVisualTest!.getSequence()!.displayedPresentation?.progress ?? 0)).toBe(0);
	await expect(page.locator('[data-spatial-split-section][data-active]')).toHaveCount(1);
	await page.screenshot({ path: info.outputPath('settled-story.png') });
	await page.evaluate(y => scrollTo({ top: y + 10, behavior: 'instant' }), middleY);
	await page.evaluate(() => window.__stageVisualTest!.settle(20));
	expect((await pose(page)).story!.position).toBeCloseTo(1.8 + 10 / (inspectionY - transitionStart), 2);
	// Reverse remains entirely document-driven; no delayed pose coast follows.
	await page.evaluate(y => scrollTo({ top: y - 40, behavior: 'instant' }), middleY);
	await page.evaluate(() => window.__stageVisualTest!.settle(40));
	expect((await pose(page)).story!.position).toBeLessThan(2);
});

test('touch rotation and two-finger pan coast after release and stop on a new contact', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.addInitScript(() => window.addEventListener('touchend', () => {
		(window as any).touchReleasePose = window.__stageVisualTest?.getDetailPose();
	}, true));
	await page.setViewportSize({ width: 1440, height: 1000 }); await open(page);
	await atAnchor(page, 'assembly-instructions');
	const cdp = await page.context().newCDPSession(page);
	await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
	let eventTime = Date.now() / 1000;
	const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: number[][]) => {
		if (type === 'touchStart') eventTime = Date.now() / 1000;
		// Describe a fast physical gesture independently of CDP/render round-trip
		// latency; an actual pause before release correctly suppresses inertia.
		return cdp.send('Input.dispatchTouchEvent', {
			type, timestamp: eventTime += 0.016, touchPoints: points.map(([id, x, y]) => ({ id, x, y }))
		});
	};
	const rect = await page.evaluate(() => window.__stageVisualTest!.getModelRect()!);
	const x = rect.x + rect.width * 0.5, y = rect.y + rect.height * 0.55;
	await send('touchStart', [[1, x, y]]);
	for (let i = 1; i <= 5; i++) await send('touchMove', [[1, x + i * 15, y + i * 3]]);
	await send('touchEnd', []);
	const release = await page.evaluate(() => (window as any).touchReleasePose as ReturnType<NonNullable<typeof window.__stageVisualTest>['getDetailPose']>);
	await page.evaluate(async () => { for (let i = 0; i < 8; i++) await new Promise(requestAnimationFrame); });
	const coast = await pose(page);
	expect(coast.manual).toBe(true);
	expect(Math.hypot(...coast.position.map((v, i) => v - release!.position[i]))).toBeGreaterThan(0.001);
	await send('touchStart', [[1, x - 30, y], [2, x + 30, y]]);
	for (let i = 1; i <= 5; i++) await send('touchMove', [[1, x - 30 + i * 12, y], [2, x + 30 + i * 12, y]]);
	await send('touchEnd', []);
	const panRelease = await page.evaluate(() => (window as any).touchReleasePose as ReturnType<NonNullable<typeof window.__stageVisualTest>['getDetailPose']>);
	await page.evaluate(async () => { for (let i = 0; i < 8; i++) await new Promise(requestAnimationFrame); });
	const panCoast = await pose(page);
	expect(Math.hypot(...panCoast.target!.map((v, i) => v - panRelease!.target![i]))).toBeGreaterThan(0.001);
	await send('touchStart', [[1, x, y]]);
	const held = await pose(page);
	await page.evaluate(() => window.__stageVisualTest!.settle(12));
	expect(Math.hypot(...(await pose(page)).position.map((v, i) => v - held.position[i]))).toBeLessThan(1e-8);
	await send('touchEnd', []);
});

test('feature anchor navigation skips other owners and keeps one faded border and connector', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width: 2754, height: 1000 });
	await page.goto('/showcase/workbench/zyklop-speed/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	const destination = 'zyklop-umschaltbar';
	const sample = page.evaluate(async () => {
		const frames: { owner?: string; borders: number; lines: number }[] = [];
		for (let i = 0; i < 80; i++) {
			await new Promise(requestAnimationFrame);
			frames.push({ owner: window.__stageVisualTest!.getDetailPose()?.story?.ownerId,
				borders: [...document.querySelectorAll<HTMLElement>('[data-spatial-split-section]')].filter(n => Number(n.style.getPropertyValue('--spatial-section-emphasis')) > 0.001).length,
				lines: [...document.querySelectorAll<SVGElement>('[data-spatial-callout]')].filter(n => Number(n.style.opacity) > 0.001).length });
		}
		return frames;
	});
	await page.locator(`a[href="#${destination}"]`).first().click();
	const frames = await sample;
	expect(frames.every(f => !f.owner || f.owner === destination)).toBe(true);
	expect(frames.every(f => f.borders <= 1 && f.lines <= 1)).toBe(true);
	await expect.poll(async () => (await pose(page)).story?.ownerId).toBe(destination);
	await expect.poll(async () => (await pose(page)).story?.opacity).toBe(1);
});
