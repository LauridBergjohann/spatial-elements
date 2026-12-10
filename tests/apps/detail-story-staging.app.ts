import { expect, test, type Page } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

const pose = (page: Page) => page.evaluate(() => window.__stageVisualTest!.getDetailPose()!);
async function scroll(page: Page, y: number) {
	await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y);
	await expect.poll(async () => Math.abs((await pose(page)).scrollY - y)).toBeLessThan(1);
}
async function station(page: Page, index: number) {
	const anchor = (await pose(page)).anchors![index];
	await scroll(page, anchor.scrollY);
	await expect.poll(async () => Math.abs((await pose(page)).scrollY - anchor.scrollY)).toBeLessThan(1);
	await expect.poll(async () => (await pose(page)).story?.position).toBe(index);
	await expect.poll(async () => (await pose(page)).modelFrame!.top).toBeCloseTo(anchor.modelFrame!.top, 0);
}

for (const viewport of [{ width: 1918, height: 910 }, { width: 920, height: 1190 }, { width: 2754, height: 1000 }]) {
	test(`bounded sticky controls, compact layout and independent Assembly completion at ${viewport.width}`, async ({ page }, info) => {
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
		const middle = start + (anchors[2].scrollY - start) * 0.45;
		await scroll(page, middle);
		await expect.poll(async () => (await pose(page)).story!.position).toBeCloseTo(1.45, 2);
		const heldFrame = (await pose(page)).modelFrame;
		await expect.poll(() => page.evaluate(() => window.__stageVisualTest!.getSequence()!.displayedPresentation?.progress ?? 0)).toBe(0);
		expect((await pose(page)).modelFrame).toEqual(heldFrame);
		expect(Math.abs((await pose(page)).scrollY - middle)).toBeLessThan(1);
		await page.screenshot({ path: info.outputPath('paused-downward.png') });
		await station(page, 2);
		await scroll(page, middle);
		await expect.poll(async () => (await pose(page)).story!.position).toBeCloseTo(1.45, 2);
		const upwardFrame = (await pose(page)).modelFrame;
		await expect.poll(async () => Number(await page.locator('[data-spatial-assembly-controls]').getAttribute('data-presentation-opacity'))).toBe(1);
		expect((await pose(page)).modelFrame).toEqual(upwardFrame);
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
		expect(frames.length).toBeGreaterThan(1); // The software GPU may submit a short jump between observations.
		expect(frames.every(frame => frame.owner !== 'assembly-instructions')).toBe(true);
		expect(Math.max(...frames.map(frame => frame.amount))).toBeLessThan(0.1);
		await expect.poll(async () => (await pose(page)).story!.position).toBe(2);
	});
}

test('Assembly fade and controls complete at rest without displacing the camera, then resume on the document clock', async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width: 1918, height: 910 });
	await page.goto('/showcase/playground/brick-police-maxi/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	await page.mouse.move(900, 45); // Exclude the introductory pointer-follow preview.
	await station(page, 1);
	await page.locator('#assembly-instructions-step').evaluate(node => {
		(node as HTMLInputElement).value = '18'; node.dispatchEvent(new Event('input', { bubbles: true }));
	});
	const anchors = (await pose(page)).anchors!;
	for (const [from, lower, fraction, endpoint] of [
		[0, 0, 0.55, 1], [1, 0, 0.55, 0], [2, 1, 0.45, 1], [1, 1, 0.45, 0],
		// Content can complete before the camera switches away from Hero/Inspection.
		[0, 0, 0.4, 1], [1, 0, 0.4, 0], [2, 1, 0.6, 1], [1, 1, 0.6, 0]
	]) {
		await station(page, from);
		const start = Math.max(anchors[lower].scrollY, anchors[lower + 1].transitionStart ?? anchors[lower].scrollY);
		const y = start + (anchors[lower + 1].scrollY - start) * fraction;
		const samples = await page.evaluate(async y => {
			scrollTo({ top: y, behavior: 'instant' });
			const values = [], start = performance.now();
			while (performance.now() - start < 2000) {
				await new Promise<void>(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
				const p = window.__stageVisualTest!.getDetailPose()!;
				values.push({ time: performance.now() - start, scroll: p.scrollY, position: p.story!.position,
					camera: p.position, target: p.target!, frame: p.modelFrame!,
					blend: window.__stageVisualTest!.getSequence()!.displayedPresentation?.progress ?? 0,
					controls: Number(document.querySelector('[data-spatial-assembly-controls]')!.getAttribute('data-presentation-opacity')) });
			}
			return values;
		}, y);
		await info.attach(`pause-${from}-${lower + fraction}.json`, { body: JSON.stringify(samples), contentType: 'application/json' });
		const resting = samples.filter(sample => Math.abs(sample.scroll - y) < 1);
		expect(resting.length).toBeGreaterThan(1);
		expect(resting.some(sample => sample.blend > 0.02 && sample.blend < 0.98)).toBe(true);
		for (const sample of resting) {
			expect(sample.position).toBeCloseTo(lower + fraction, 2);
			expect(sample.frame).toEqual(resting[0].frame);
			for (let i = 0; i < 3; i++) {
				expect(sample.camera[i]).toBeCloseTo(resting[0].camera[i], 6);
				expect(sample.target[i]).toBeCloseTo(resting[0].target[i], 6);
			}
			expect(sample.controls).toBeCloseTo(sample.blend, 6);
		}
		expect(resting.at(-1)!.blend).toBe(endpoint);
		expect(resting.at(-1)!.controls).toBe(endpoint);
		if (endpoint) await expect(page.locator('#assembly-instructions-step')).toBeEnabled();
		else await expect(page.locator('#assembly-instructions-step')).toBeDisabled();
		const direction = from > lower + fraction ? -1 : 1;
		const resume = await page.evaluate(async ({ y, direction }) => {
			const values = [];
			for (const offset of [2, 8, 20, 10, 0]) {
				scrollTo({ top: y + direction * offset, behavior: 'instant' });
				await new Promise<void>(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
				const p = window.__stageVisualTest!.getDetailPose()!, anchors = p.anchors!;
				const next = anchors.findIndex(anchor => anchor.scrollY > p.scrollY);
				const index = Math.max(0, next - 1), a = anchors[index], b = anchors[Math.max(0, next)];
				const start = Math.max(a.scrollY, b.transitionStart ?? a.scrollY);
				const t = Math.max(0, Math.min(1, (p.scrollY - start) / Math.max(1, b.scrollY - start)));
				const eased = t < 0.5 ? 2 * t ** 2 : 1 - (-2 * t + 2) ** 2 / 2;
				const expected = Object.fromEntries((['left', 'top', 'width', 'height'] as const).map(key =>
					[key, a.modelFrame![key] + (b.modelFrame![key] - a.modelFrame![key]) * eased]));
				values.push({ scroll: p.scrollY, position: p.story!.position, expectedPosition: index + t,
					frame: p.modelFrame!, expected });
			}
			return values;
		}, { y, direction });
		await info.attach(`resume-${from}-${lower + fraction}.json`, { body: JSON.stringify(resume), contentType: 'application/json' });
		for (const sample of resume) {
			expect(sample.position).toBeCloseTo(sample.expectedPosition, 5);
			for (const key of ['left', 'top', 'width', 'height'] as const) expect(sample.frame[key]).toBeCloseTo(sample.expected[key], 5);
		}
	}
	await page.screenshot({ path: info.outputPath('completed-content-stationary-camera.png') });
});
