import { expect, test } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

for (const width of [1918, 2754]) test(`coarse Assembly fades remain readable and release emphasis at ${width}`, async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width, height: 910 });
	await page.goto('/showcase/playground/brick-police-maxi/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	await expect.poll(() => page.evaluate(() => window.__stageVisualTest!.getDetailPose()?.anchors?.length)).toBe(3);
	const anchors = await page.evaluate(() => window.__stageVisualTest!.getDetailPose()!.anchors!);
	await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), anchors[1].scrollY);
	const controls = page.locator('[data-spatial-assembly-controls]');
	await expect(controls).toHaveAttribute('data-presentation-opacity', '1');
	await page.locator('#assembly-instructions-step').evaluate(node => {
		(node as HTMLInputElement).value = '18'; node.dispatchEvent(new Event('input', { bubbles: true }));
	});
	await page.evaluate(() => window.__stageVisualTest!.settle(30));
	// The entire fade interval is crossed in one document update, in both directions.
	for (const index of [2, 1]) {
		const frames = await page.evaluate(async y => {
			const samples: { time: number; alpha: number; controls: number; scroll: number }[] = [];
			const start = performance.now(); scrollTo({ top: y, behavior: 'instant' });
			while (performance.now() - start < 1200) {
				await new Promise(requestAnimationFrame);
				samples.push({ time: performance.now() - start,
					alpha: window.__stageVisualTest!.getSequence()!.displayedPresentation?.progress ?? 0,
					controls: Number(document.querySelector('[data-spatial-assembly-controls]')!.getAttribute('data-presentation-opacity')),
					scroll: window.__stageVisualTest!.getDetailPose()!.scrollY });
			}
			return samples;
		}, anchors[index].scrollY);
		await info.attach(`fade-${index}.json`, { body: JSON.stringify(frames), contentType: 'application/json' });
		// Include the deliberately soft ends of the eased wipe. Headless WebGPU
		// can render fewer frames; assert elapsed presentation time, not 60 fps.
		const partial = frames.filter(frame => frame.alpha > 0 && frame.alpha < 1);
		expect(partial.length).toBeGreaterThan(2);
		const endpoint = index === 1 ? 1 : 0;
		const finished = frames.find(frame => frame.time > partial.at(-1)!.time && frame.alpha === endpoint)!;
		expect(finished.time - partial[0].time).toBeGreaterThan(300);
		expect(frames.at(-1)!.alpha).toBe(index === 1 ? 1 : 0);
		for (const frame of frames) expect(frame.controls).toBeCloseTo(frame.alpha, 2);
	}
	// Stop on the outgoing leg while Assembly still owns the camera and submenu.
	const start = Math.max(anchors[1].scrollY, anchors[2].transitionStart ?? anchors[1].scrollY);
	const y = start + (anchors[2].scrollY - start) * 0.3;
	await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y);
	await expect(controls).toHaveAttribute('data-presentation-opacity', '0');
	const presentation = await page.evaluate(() => window.__stageVisualTest!.getDetailPose()!);
	expect(presentation.story?.ownerId).toBe('assembly-instructions');
	expect(presentation.contentPresentation?.opacity).toBe(0);
	await page.screenshot({ path: info.outputPath('assembly-emphasis-released.png') });
});
