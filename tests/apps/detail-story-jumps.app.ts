import { expect, test, type Page } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

const pose = (page: Page) => page.evaluate(() => window.__stageVisualTest!.getDetailPose()!);
async function scroll(page: Page, y: number) {
	await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y);
	await expect.poll(async () => Math.abs((await pose(page)).scrollY - y)).toBeLessThan(1);
}

test('assembly release changes only content and crosses the hero boundary without a correction', async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width: 1918, height: 910 });
	await page.goto('/showcase/playground/brick-police-maxi/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	await expect.poll(async () => (await pose(page)).anchors?.length).toBe(3);
	await page.mouse.move(900, 45);
	const anchors = (await pose(page)).anchors!, boundary = anchors[1].transitionStart!;
	await scroll(page, anchors[1].scrollY);
	await expect.poll(async () => (await pose(page)).story!.position).toBe(1);
	await page.locator('#assembly-instructions-step').evaluate(node => {
		(node as HTMLInputElement).value = '18'; node.dispatchEvent(new Event('input', { bubbles: true }));
	});
	const gap = anchors[1].scrollY - boundary, paused = boundary + gap * 0.55;
	await scroll(page, paused);
	await expect.poll(async () => (await pose(page)).story!.position).toBeCloseTo(0.55, 2);
	const held = await pose(page);
	await expect.poll(() => page.evaluate(() => window.__stageVisualTest!.getSequence()!.displayedPresentation?.progress ?? 0)).toBe(0);
	expect((await pose(page)).modelFrame).toEqual(held.modelFrame);
	expect((await pose(page)).position).toEqual(held.position);
	await page.screenshot({ path: info.outputPath('paused-assembly-to-hero.png') });
	const samples = await page.evaluate(async ({ boundary, paused }) => {
		const values = [];
		// Cross the boundary slowly, reverse, then return to the top. Record both
		// the framing rectangle and the actual rendered geometry projection.
		for (const end of [boundary - 20, paused, 0]) {
			const startY = scrollY, start = performance.now();
			while (performance.now() - start < 2000) {
				scrollTo({ top: startY + (end - startY) * Math.min(1, (performance.now() - start) / 2000), behavior: 'instant' });
				await new Promise(requestAnimationFrame);
				const p = window.__stageVisualTest!.getDetailPose()!;
				values.push({ y: p.scrollY, top: p.modelFrame!.top, position: p.story!.position,
					projected: window.__stageVisualTest!.getModelRect()!.y });
			}
			scrollTo({ top: end, behavior: 'instant' });
		}
		return values;
	}, { boundary, paused });
	await info.attach('hero-boundary-path.json', { body: JSON.stringify(samples), contentType: 'application/json' });
	// The old error was a whole hero-hold-sized jump despite tiny native travel.
	for (let i = 1; i < samples.length; i++) {
		const a = samples[i - 1], b = samples[i];
		const travel = Math.abs(b.y - a.y);
		expect(Math.abs(b.top - a.top)).toBeLessThan(travel + 12);
		if (a.position === 0 && b.position === 0) expect(Math.abs(b.projected - a.projected)).toBeLessThan(travel * 2 + 15);
	}
	await expect.poll(async () => (await pose(page)).story!.position).toBe(0);
	await expect.poll(async () => (await pose(page)).modelFrame!.top).toBeCloseTo(anchors[0].modelFrame!.top, 0);
});

for (const product of ['zyklop-speed', 'tool-check-plus']) test(`${product} stays at its scroll fraction after release and returns cleanly to the hero`, async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width: product === 'zyklop-speed' ? 2754 : 1918, height: 910 });
	await page.goto(`/showcase/workbench/${product}/?stage-test=1`);
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	await expect.poll(async () => (await pose(page)).anchors?.length ?? 0).toBeGreaterThan(1);
	const anchors = (await pose(page)).anchors!;
	for (const [from, to] of (anchors.length > 2 ? [[0, 1], [1, 0], [1, 2], [2, 1]] : [[0, 1], [1, 0]])) {
		await scroll(page, anchors[from].scrollY);
		await expect.poll(async () => (await pose(page)).story!.position).toBe(from);
		const low = Math.min(from, to), high = low + 1;
		const start = Math.max(anchors[low].scrollY, anchors[high].transitionStart ?? 0);
		const fraction = to > from ? 0.8 : 0.2;
		await scroll(page, start + (anchors[high].scrollY - start) * fraction);
		await expect.poll(async () => (await pose(page)).story!.position).toBeCloseTo(low + fraction, 2);
		await page.waitForTimeout(1600); // Exceed the independent Assembly content completion duration.
		expect((await pose(page)).story!.position).toBeCloseTo(low + fraction, 2);
		expect((await pose(page)).story!.settling).toBe(false);
	}
	await scroll(page, 0);
	await expect.poll(async () => (await pose(page)).story!.position).toBe(0);
	await expect.poll(async () => (await pose(page)).modelFrame!.top).toBeCloseTo(anchors[0].modelFrame!.top, 0);
});
