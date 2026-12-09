import { expect, test, type Page } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

const pose = (page: Page) => page.evaluate(() => window.__stageVisualTest!.getDetailPose()!);

async function moveTo(page: Page, position: number) {
	const anchors = (await pose(page)).anchors!;
	const from = Math.floor(position), to = Math.ceil(position);
	const start = Math.max(anchors[from].scrollY, anchors[to].transitionStart ?? anchors[from].scrollY);
	const y = start + (anchors[to].scrollY - start) * (position - from);
	await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y);
	await expect.poll(async () => Math.abs((await pose(page)).scrollY - y)).toBeLessThan(1);
	await expect.poll(async () => Math.abs((await pose(page)).story!.position - position)).toBeLessThan(0.005);
	return y;
}

const record = (page: Page) => page.evaluate(async () => {
	const values = [], start = performance.now();
	let restingFrames = 0;
	while (performance.now() - start < 8000 && (performance.now() - start < 1700 || restingFrames < 3)) {
		// Sample after all owners have consumed this frame, including an RAF
		// registered later than the sampler by the next native scroll event.
		await new Promise<void>(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
		const p = window.__stageVisualTest!.getDetailPose()!;
		const dom = document.querySelector<HTMLElement>('.stage-dom-layer')!;
		const y = -new DOMMatrixReadOnly(getComputedStyle(dom).transform).m42;
		restingFrames = Math.abs(y - scrollY) < 0.01 ? restingFrames + 1 : 0;
		const next = p.anchors!.findIndex(anchor => anchor.scrollY > y);
		let expected = 0;
		if (next < 0) expected = p.anchors!.length - 1;
		else if (next > 0) {
			const a = p.anchors![next - 1], b = p.anchors![next];
			const from = Math.min(b.scrollY, Math.max(a.scrollY, b.transitionStart ?? a.scrollY));
			const fraction = Math.max(0, Math.min(1, (y - from) / Math.max(1, b.scrollY - from)));
			expected = next - 1 + (fraction < 0.005 ? 0 : fraction > 0.995 ? 1 : fraction);
		}
		const selection = document.querySelector<HTMLElement>('[data-spatial-element-tab-selection]')!;
		const css = getComputedStyle(selection);
		values.push({ time: performance.now() - start, native: scrollY, dom: y, visual: p.scrollY,
			position: p.story!.position, expected, from: p.story!.from, to: p.story!.to,
			progress: p.story!.progress, owner: p.story!.ownerId,
			settling: p.story!.settling, target: p.target!, camera: p.position,
			indicator: new DOMMatrixReadOnly(css.transform).m41,
			indicatorTarget: parseFloat(css.getPropertyValue('--spatial-element-tab-active-left')) });
	}
	return values;
});

type Samples = Awaited<ReturnType<typeof record>>;
function expectSynchronized(samples: Samples, direct = false) {
	expect(samples.length).toBeGreaterThan(3);
	expect(samples.some(frame => Math.abs(frame.dom - samples[0].dom) > 20)).toBe(true);
	for (const frame of samples) {
		expect(Math.abs(frame.dom - frame.visual)).toBeLessThan(0.01);
		expect(Math.abs(frame.indicator - frame.indicatorTarget)).toBeLessThan(0.01);
		expect(frame.settling).toBe(false);
		if (!direct && Math.abs(frame.to - frame.from) <= 1)
			expect(Math.abs(frame.position - frame.expected)).toBeLessThan(0.005);
	}
	const last = samples.at(-1)!;
	expect(Math.abs(last.dom - last.native)).toBeLessThan(0.11);
	expect(Math.abs(last.position - last.expected)).toBeLessThan(0.005);
	const atRest = samples.filter(frame => Math.abs(frame.dom - last.dom) < 0.01);
	expect(atRest.length).toBeGreaterThan(1);
	for (const frame of atRest) {
		expect(Math.abs(frame.position - last.position)).toBeLessThan(0.0001);
		for (let i = 0; i < 3; i++) expect(Math.abs(frame.camera[i] - last.camera[i])).toBeLessThan(0.0001);
	}
}

for (const width of [1918, 2754]) test(`feature geometry and submenu share document keyboard and fast-wheel frames at ${width}`, async ({ page }, info) => {
	test.skip(!process.env.SPATIAL_GPU); test.slow();
	await page.setViewportSize({ width, height: 910 });
	await page.goto('/showcase/workbench/zyklop-speed/?stage-test=1');
	await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
	await expect.poll(async () => (await pose(page)).anchors?.length ?? 0).toBeGreaterThan(5);
	await expect(page.locator('[data-spatial-element-tab-indicator-ready]')).toBeVisible();
	// Avoid the introductory pointer-follow effect while observing scroll alone.
	await page.mouse.move(width / 2, 45);
	await moveTo(page, 1.15);
	for (const key of ['PageDown', 'PageUp']) {
		const recording = record(page);
		await page.keyboard.press(key);
		const samples = await recording;
		await info.attach(key + '.json', { body: JSON.stringify(samples), contentType: 'application/json' });
		expectSynchronized(samples);
	}
	for (const [from, to] of [[1.25, 4.45], [4.45, 1.35]]) {
		const start = await moveTo(page, from), anchors = (await pose(page)).anchors!;
		const index = Math.floor(to);
		const end = anchors[index].scrollY + (anchors[index + 1].scrollY - anchors[index].scrollY) * (to - index);
		const before = (await pose(page)).target!;
		const recording = record(page);
		await page.mouse.wheel(0, end - start);
		const samples = await recording;
		await info.attach(`skip-${from}-${to}.json`, { body: JSON.stringify(samples), contentType: 'application/json' });
		expectSynchronized(samples, true);
		const direct = samples.filter(frame => Math.abs(frame.to - frame.from) > 1 && frame.progress > 0 && frame.progress < 1);
		// A software GPU can submit the entire short native jump between samples.
		// Every sampled owner must still be an endpoint; unit tests exercise the
		// sub-frame fractions independently of rendering throughput.
		expect(samples.every(frame => !frame.owner || frame.owner === anchors[Math.round(from)].id || frame.owner === anchors[Math.round(to)].id)).toBe(true);
		// A direct camera leg must not visit the intermediate feature focus points.
		const after = samples.at(-1)!.target;
		for (const frame of direct) for (let i = 0; i < 3; i++) {
			const expected = before[i] + (after[i] - before[i]) * frame.progress;
			expect(Math.abs(frame.target[i] - expected)).toBeLessThan(0.0001);
		}
	}
});
