import { expect, test, type Page } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

const pose = (page: Page) => page.evaluate(() => window.__stageVisualTest!.getDetailPose()!);
async function scroll(page: Page, y: number) {
	await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y);
}
async function station(page: Page, index: number) {
	const anchor = (await pose(page)).anchors![index];
	await scroll(page, anchor.scrollY);
	await expect.poll(async () => Math.abs((await pose(page)).scrollY - anchor.scrollY)).toBeLessThan(1);
	await expect.poll(async () => (await pose(page)).story?.position).toBe(index);
	await expect.poll(async () => (await pose(page)).modelFrame!.top).toBeCloseTo(anchor.modelFrame!.top, 0);
}

for (const viewport of [{ width: 1918, height: 910 }, { width: 920, height: 1190 }, { width: 2754, height: 1000 }]) {
	test(`bounded sticky controls, compact layout and directional staging at ${viewport.width}`, async ({ page }, info) => {
		test.skip(!process.env.SPATIAL_GPU); test.slow();
		await page.setViewportSize(viewport);
		await page.goto('/showcase/playground/brick-police-maxi/?stage-test=1');
		await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
		await expect.poll(async () => (await pose(page)).anchors?.length).toBe(3);
		expect((await pose(page)).story!.position).toBe(0);
		const layout = await page.locator('#assembly-instructions').evaluate(node => {
			const content = node.querySelector('[data-spatial-split-content]')!;
			const model = node.querySelector('.spatial-split-model')!;
			return { height: node.getBoundingClientRect().height, content: content.getBoundingClientRect().height,
				model: model.getBoundingClientRect().height };
		});
		if (viewport.width < 2754) expect(layout.height).toBeCloseTo(Math.max(layout.content, layout.model), 0);
		else expect(layout.height).toBeLessThan(viewport.height * 0.6);
		await station(page, 1);
		await page.screenshot({ path: info.outputPath('assembly-station.png') });
		await page.locator('#assembly-instructions-step').evaluate(node => {
			(node as HTMLInputElement).value = '18'; node.dispatchEvent(new Event('input', { bubbles: true }));
		});
		const anchors = (await pose(page)).anchors!;
		const start = Math.max(anchors[1].scrollY, anchors[2].transitionStart ?? anchors[1].scrollY);
		const middle = (start + anchors[2].scrollY) / 2;
		await scroll(page, middle);
		await expect.poll(async () => (await pose(page)).story!.position).toBe(2);
		await expect.poll(async () => {
			const state = await pose(page);
			return Math.abs(state.modelFrame!.top - anchors[2].modelFrame!.top - anchors[2].scrollY + state.scrollY);
		}).toBeLessThan(1);
		expect(await page.evaluate(() => window.__stageVisualTest!.getSequence()!.displayedPresentation?.progress ?? 0)).toBe(0);
		expect(Math.abs((await pose(page)).scrollY - middle)).toBeLessThan(1);
		await page.screenshot({ path: info.outputPath('paused-downward.png') });
		await station(page, 2);
		await scroll(page, middle);
		await expect.poll(async () => (await pose(page)).story!.position).toBe(1);
		await expect.poll(async () => Number(await page.locator('[data-spatial-assembly-controls]').getAttribute('data-presentation-opacity'))).toBe(1);
		expect(await page.evaluate(() => window.__stageVisualTest!.getSequence()!.displayedPresentation?.progress)).toBe(1);
		await page.screenshot({ path: info.outputPath('paused-upward.png') });
		await station(page, 1);
		const track = await page.locator('#assembly-instructions').evaluate(node => {
			const rect = node.getBoundingClientRect();
			return { top: rect.top + scrollY, bottom: rect.bottom + scrollY,
				inset: parseFloat(getComputedStyle(node).getPropertyValue('--spatial-element-section-scroll-offset')) || 24 };
		});
		for (const y of [track.top - track.inset + 30, track.top - track.inset + 100]) {
			await scroll(page, y);
			await expect.poll(async () => (await pose(page)).scrollY).toBeCloseTo(y, 0);
			const controls = await page.locator('[data-spatial-assembly-controls]').boundingBox();
			if (viewport.width === 2754) {
				expect(controls!.y).toBeCloseTo(anchors[1].modelFrame!.top + 8, 0);
				expect(controls!.height).toBeGreaterThan(anchors[1].modelFrame!.height * 0.8);
			} else {
				expect(controls!.y).toBeGreaterThanOrEqual(track.inset + 7);
				expect(controls!.y).toBeGreaterThanOrEqual(track.top - y + 7);
				expect(controls!.y + controls!.height).toBeLessThanOrEqual(track.bottom - y - 7);
			}
			expect(controls!.y + controls!.height).toBeLessThanOrEqual(viewport.height - 19);
		}
		await page.screenshot({ path: info.outputPath('sticky-controls.png') });
		// Fast scrolling from the hero directly to inspection must not replay assembly.
		await station(page, 0);
		await page.mouse.move(viewport.width * 0.65, viewport.height * 0.5);
		const sampling = page.evaluate(async () => {
			const frames: { owner?: string; amount: number; position: number }[] = [];
			const start = performance.now();
			while (performance.now() - start < 3500) {
				await new Promise(requestAnimationFrame);
				const state = window.__stageVisualTest!.getDetailPose()!;
				frames.push({ owner: state.story?.ownerId, position: state.story!.position,
					amount: window.__stageVisualTest!.getSequence()!.displayedPresentation?.progress ?? 0 });
			}
			return frames;
		});
		await page.mouse.wheel(0, anchors[2].scrollY);
		const frames = await sampling;
		await info.attach('fast-scroll.json', { body: JSON.stringify(frames), contentType: 'application/json' });
		expect(frames.some(frame => frame.position > 0.1 && frame.position < 1.9)).toBe(true);
		expect(frames.every(frame => frame.owner !== 'assembly-instructions')).toBe(true);
		expect(Math.max(...frames.map(frame => frame.amount))).toBeLessThan(0.1);
		await expect.poll(async () => (await pose(page)).story!.position).toBe(2);
	});
}

test('release has one spatial path and subsequent wheel ticks stay locked to the document', async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width: 1918, height: 910 });
	await page.goto('/showcase/playground/brick-police-maxi/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	await station(page, 1);
	await page.locator('#assembly-instructions-step').evaluate(node => {
		(node as HTMLInputElement).value = '18'; node.dispatchEvent(new Event('input', { bubbles: true }));
	});
	await station(page, 2);
	const samples = await page.evaluate(async () => {
		const read = () => window.__stageVisualTest!.getDetailPose()!;
		const anchors = read().anchors!, startY = anchors[2].scrollY;
		const middle = (Math.max(anchors[1].scrollY, anchors[2].transitionStart ?? 0) + startY) / 2;
		const start = performance.now();
		while (performance.now() - start < 1000) {
			const progress = Math.min(1, (performance.now() - start) / 1000);
			scrollTo({ top: startY + (middle - startY) * progress, behavior: 'instant' });
			await new Promise(requestAnimationFrame);
		}
		scrollTo({ top: middle, behavior: 'instant' });
		const stop = performance.now(), values = [];
		while (performance.now() - stop < 4000) {
			await new Promise(requestAnimationFrame);
			const p = read();
			values.push({ time: performance.now() - stop, position: p.story!.position, frame: p.modelFrame!, scroll: p.scrollY,
				blend: window.__stageVisualTest!.getSequence()!.displayedPresentation?.progress ?? 0 });
		}
		return values;
	});
	await info.attach('release-path.json', { body: JSON.stringify(samples), contentType: 'application/json' });
	const endpoint = samples.findIndex(s => s.position === 1);
	expect(endpoint).toBeGreaterThan(0);
	expect(samples[endpoint].time).toBeGreaterThan(1200);
	for (const s of samples.slice(endpoint)) { expect(s.frame).toEqual(samples[endpoint].frame); expect(s.blend).toBe(1); }
	await page.screenshot({ path: info.outputPath('completed-upward-continuation.png') });
	const before = await pose(page), documentTop = before.modelFrame!.top + before.scrollY;
	const projectedTop = (await page.evaluate(() => window.__stageVisualTest!.getModelRect()!)).y + before.scrollY;
	// Keep the pointer over the header: the introductory pointer-follow preview
	// intentionally changes the camera when it enters the model canvas.
	await page.mouse.move(900, 50);
	const recording = page.evaluate(async () => {
		const values = [], start = performance.now();
		while (performance.now() - start < 1200) {
			await new Promise(requestAnimationFrame);
			const p = window.__stageVisualTest!.getDetailPose()!;
			values.push({ scroll: p.scrollY, top: p.modelFrame!.top, position: p.story!.position,
				projected: window.__stageVisualTest!.getModelRect()!.y });
		}
		return values;
	});
	await page.mouse.wheel(0, -60);
	const frames = await recording;
	await info.attach('document-lock.json', { body: JSON.stringify(frames), contentType: 'application/json' });
	expect(frames.some(s => s.scroll < before.scrollY - 30)).toBe(true);
	// This is checked throughout the wheel movement, not only after its lag has
	// settled. Both DOM and WebGPU must consume the very same visual scroll frame.
	for (const s of frames) {
		expect(s.position).toBe(1);
		expect(Math.abs(s.top + s.scroll - documentTop)).toBeLessThan(1);
		expect(Math.abs(s.projected + s.scroll - projectedTop)).toBeLessThan(1);
	}
});
