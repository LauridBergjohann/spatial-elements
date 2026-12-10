import { expect, test, type Page } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

const read = (page: Page) => page.evaluate(() => ({
	sequence: window.__stageVisualTest!.getSequence()!,
	targets: window.__stageVisualTest!.getRenderTargetStats(),
	pose: window.__stageVisualTest!.getDetailPose()!
}));

test('assembly wipes reuse prepared full and scroll outputs through repeated entry and exit', async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width: 1440, height: 1000 });
	await page.goto('/showcase/playground/brick-police-maxi/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	await expect.poll(async () => (await read(page)).sequence.effective?.ready).toBe(true);
	await page.getByRole('link', { name: 'View Assembly Instructions', exact: true }).click();
	const slider = page.locator('#assembly-instructions-step');
	await expect(slider).toBeEnabled();
	await expect.poll(async () => (await read(page)).sequence.presentation?.progress).toBe(1);
	await slider.evaluate(node => {
		(node as HTMLInputElement).value = '18'; node.dispatchEvent(new Event('input', { bubbles: true }));
	});
	await expect.poll(async () => (await read(page)).sequence.effective?.step).toBe(18);
	await expect.poll(async () => (await read(page)).targets.activeScale).toBe(1);
	const before = await read(page), prepared = before.sequence.transition;
	// This initial complete->assembly journey has identical endpoint builds. It
	// warms the wipe pipelines without performing a live transition capture.
	expect(prepared.preparations).toBe(2);
	expect(prepared.allocations).toBe(2);
	expect(prepared.captures).toBe(0);
	const anchors = before.pose.anchors!;
	const assemblyY = anchors.find(anchor => anchor.id === 'assembly-instructions')!.scrollY;
	const inspectionY = anchors.find(anchor => anchor.id === 'parts-list')!.scrollY;
	const records = [];
	for (const y of [inspectionY, assemblyY, inspectionY, assemblyY]) {
		const frames = await page.evaluate(async y => {
			const startY = scrollY, start = performance.now(), samples = [];
			// Follow the native scrollbar continuously and cross the partial wipe.
			// Frame counts are intentionally not used as a performance threshold.
			while (true) {
				const t = Math.min(1, (performance.now() - start) / 1400);
				scrollTo({ top: startY + (y - startY) * t, behavior: 'instant' });
				await new Promise(requestAnimationFrame);
				const state = window.__stageVisualTest!;
				samples.push({ time: performance.now() - start,
					progress: state.getSequence()!.presentation?.progress ?? 0,
					transition: state.getSequence()!.transition,
					scale: state.getRenderTargetStats().activeScale });
				if (t === 1) break;
			}
			return samples;
		}, y);
		records.push(frames);
		expect(frames.some(frame => frame.progress > 0.05 && frame.progress < 0.95)).toBe(true);
		expect(frames.some(frame => frame.scale < 1)).toBe(true);
		for (const frame of frames) {
			expect(frame.transition.allocations).toBe(prepared.allocations);
			expect(frame.transition.preparations).toBe(prepared.preparations);
		}
		await expect.poll(async () => (await read(page)).targets.activeScale).toBe(1);
		const atRest = (await read(page)).sequence.transition;
		await page.evaluate(() => window.__stageVisualTest!.settle(5));
		const after = (await read(page)).sequence.transition;
		expect(after.captures).toBe(atRest.captures);
		expect(after.allocations).toBe(prepared.allocations);
	}
	await info.attach('assembly-render-lifecycle.json', { body: JSON.stringify({ before: prepared, frames: records,
		after: (await read(page)).sequence.transition }), contentType: 'application/json' });
	await page.screenshot({ path: info.outputPath('assembly-final.png') });
});
