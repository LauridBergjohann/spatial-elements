import { expect, test, type Page } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

const pose = (page: Page) => page.evaluate(() => window.__stageVisualTest!.getDetailPose()!);
async function station(page: Page, index: number) {
	const y = (await pose(page)).anchors![index].scrollY;
	await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y);
	await expect.poll(async () => Math.abs((await pose(page)).scrollY - y)).toBeLessThan(1);
	try { await expect.poll(async () => (await pose(page)).story?.position).toBe(index); }
	catch (error) {
		await test.info().attach('station.json', { body: JSON.stringify(await page.evaluate(() => ({
			native: scrollY, pose: window.__stageVisualTest!.getDetailPose(), state: window.__stageVisualTest!.getState()
		}))), contentType: 'application/json' });
		throw error;
	}
}
const sample = (page: Page, duration = 1800) => page.evaluate(async duration => {
	const frames: { time: number; position: number; owner?: string; progress: number }[] = [];
	const start = performance.now();
	while (performance.now() - start < duration) {
		await new Promise(requestAnimationFrame);
		const p = window.__stageVisualTest!.getDetailPose()!.story!;
		frames.push({ time: performance.now() - start, position: p.position, owner: p.ownerId, progress: p.progress });
	}
	return frames;
}, duration);

test('feature wheel scrolling keeps the current feature in both directions at 3XL', async ({ page }) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width: 2754, height: 910 });
	await page.goto('/showcase/workbench/zyklop-speed/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	await expect.poll(async () => (await pose(page)).anchors?.length ?? 0).toBeGreaterThan(2);
	const anchors = (await pose(page)).anchors!;
	const smallTick = Math.min(100, (anchors[2].scrollY - Math.max(anchors[1].scrollY, anchors[2].transitionStart ?? 0)) * 0.12);
	for (const [index, delta] of [[1, smallTick], [2, -smallTick]]) {
		await station(page, index);
		await page.mouse.move(2100, 400); await page.mouse.wheel(0, delta);
		const movement = await sample(page);
		expect(movement.every(frame => frame.owner === anchors[index].id)).toBe(true);
		expect(Math.abs(movement.at(-1)!.position - index)).toBeLessThan(0.35);
		await expect(page.locator('[data-spatial-split-section][data-active]')).toHaveCount(1);
	}
});

for (const width of [1918, 2754]) test(`wheel ticks respect visible copy and section bounded sticky controls at ${width}`, async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width, height: 910 });
	await page.goto('/showcase/playground/brick-police-maxi/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	await expect.poll(async () => (await pose(page)).anchors?.length).toBe(3);
	const anchors = (await pose(page)).anchors!;
	const smallTick = Math.min(100, (anchors[2].scrollY - Math.max(anchors[1].scrollY, anchors[2].transitionStart ?? 0)) * 0.12);
	if (width === 1918) {
		await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), anchors[1].top! - 960);
		await expect.poll(async () => (await pose(page)).scrollY).toBeCloseTo(anchors[1].top! - 960, 0);
		await page.mouse.move(1100, 400);
		await page.mouse.wheel(0, 100);
		const beforeCopy = await sample(page);
		expect(beforeCopy.every(frame => frame.position === 0 && !frame.owner)).toBe(true);
		await expect(page.locator('[data-spatial-assembly-controls]')).toHaveCSS('visibility', 'hidden');
		await page.screenshot({ path: info.outputPath('before-assembly-copy.png') });
	} else {
		await page.mouse.move(2200, 400); await page.mouse.wheel(0, 100);
		expect((await sample(page)).at(-1)!.position).toBeLessThan(0.72);
	}
	await station(page, 1);
	await page.locator('#assembly-instructions-step').evaluate(node => {
		(node as HTMLInputElement).value = '18'; node.dispatchEvent(new Event('input', { bubbles: true }));
	});
	const controlBounds = () => page.evaluate(() => {
		const section = document.querySelector('#assembly-instructions')!.getBoundingClientRect();
		const controls = document.querySelector('[data-spatial-assembly-controls]')!.getBoundingClientRect();
		return { top: controls.top - section.top, bottom: section.bottom - controls.bottom, y: controls.y };
	});
	const before = await controlBounds();
	if (width !== 2754) { expect(before.top).toBeGreaterThanOrEqual(7); expect(before.bottom).toBeGreaterThanOrEqual(7); }
	await page.mouse.move(width === 1918 ? 1100 : 2200, 450);
	await page.mouse.wheel(0, smallTick);
	const down = await sample(page);
	expect(down.every(frame => frame.owner !== 'parts-list')).toBe(true);
	expect(down.at(-1)!.position).toBeLessThan(1.35);
	const after = await controlBounds();
	if (width !== 2754) { expect(after.top).toBeGreaterThanOrEqual(7); expect(after.bottom).toBeGreaterThanOrEqual(7); }
	else expect(after.y).toBeCloseTo(before.y, 0);
	expect(before.y - after.y).toBeGreaterThanOrEqual(-1);
	expect(before.y - after.y).toBeLessThanOrEqual(smallTick + 1);
	await page.screenshot({ path: info.outputPath('one-tick-below-assembly.png') });
	await page.evaluate(() => window.__stageVisualTest!.setSpaceMouseZoom(1));
	await expect(page.getByRole('button', { name: 'Previous building step' })).toBeHidden();
	await expect(page.locator('#assembly-instructions-step')).toBeHidden();
	await page.evaluate(() => window.__stageVisualTest!.setSpaceMouseZoom(0));
	await expect(page.getByRole('button', { name: 'Previous building step' })).toBeVisible();
	await expect(page.locator('#assembly-instructions-step')).toBeVisible();
	await station(page, 2);
	await page.mouse.wheel(0, -smallTick);
	const up = await sample(page);
	expect(up.every(frame => frame.owner !== 'assembly-instructions')).toBe(true);
	expect(up.at(-1)!.position).toBeGreaterThan(1.7);
	// A large wheel event must still show a sustained transition, with no delayed restart.
	await station(page, 1);
	const sampling = sample(page, 2200);
	await page.mouse.wheel(0, anchors[2].scrollY - anchors[1].scrollY + 10);
	const movement = await sampling;
	await info.attach('wheel-motion.json', { body: JSON.stringify(movement), contentType: 'application/json' });
	const moving = movement.filter(frame => frame.position > 1 && frame.position < 2 && frame.progress > 0.1 && frame.progress < 0.9);
	// Assert elapsed motion, not a 60 Hz frame count (WebGPU CI can render slower).
	expect(moving.length).toBeGreaterThan(0);
	const crossing = (threshold: number) => {
		const amount = (frame: typeof movement[number]) => frame.position >= 2 ? 1 : frame.position <= 1 ? 0 : frame.progress;
		const index = movement.findIndex(frame => amount(frame) >= threshold);
		expect(index).toBeGreaterThan(0);
		const a = movement[index - 1], b = movement[index];
		return { earliest: a.time, latest: b.time };
	};
	// Nonlinear easing cannot be reconstructed by linear interpolation across
	// sparse WebGPU frames. Use crossing bounds here; the deterministic motion
	// test checks the actual duration with fine-grained samples.
	expect(crossing(0.9).latest - crossing(0.1).earliest).toBeGreaterThan(300);
	await expect.poll(async () => (await pose(page)).story?.position).toBe(2);
});
