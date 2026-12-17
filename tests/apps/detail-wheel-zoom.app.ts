import { expect, test, type Page } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

const read = (page: Page) => page.evaluate(() => {
	const pose = window.__stageVisualTest!.getDetailPose()!;
	return { distance: Math.hypot(...pose.position.map((v, i) => v - pose.target![i])), scroll: pose.scrollY };
});

for (const [platform, section] of [['Win32', ''], ['MacIntel', 'assembly-instructions'], ['Linux x86_64', 'parts-list']]) {
	test(`detail pinch and modified wheel keep independent sensitivity on ${platform}`, async ({ page }) => {
		test.skip(!process.env.SPATIAL_GPU);
		await page.addInitScript(platform => Object.defineProperty(navigator, 'platform', { value: platform }), platform);
		await page.setViewportSize({ width: 1440, height: 1000 });
		await page.goto('/showcase/playground/brick-police-maxi/?stage-test=1');
		await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
		await page.getByRole('button', { name: '3D controls', exact: true }).click();
		await expect(page.locator('.zoom-gesture kbd')).toHaveText(platform === 'MacIntel' ? '⌘' : 'Ctrl');
		await page.keyboard.press('Escape');
		if (section) {
			await page.locator('#' + section).evaluate(node => scrollTo({ top: window.__stageVisualTest!.getDetailPose()!.scrollY + node.getBoundingClientRect().top - 120, behavior: 'instant' }));
			await expect(page.locator('#' + section)).toHaveAttribute('data-active', 'true');
		}
		const ratios: number[] = [];
		for (const modifier of ['Control', 'Meta', 'pinch', 'webkit']) {
			await page.evaluate(() => window.__stageVisualTest!.setSpaceMouseZoom(0.25));
			await page.evaluate(() => window.__stageVisualTest!.settle(60));
			const before = await read(page);
			const keyboard = modifier === 'Control' || modifier === 'Meta';
			if (keyboard) await page.keyboard.down(modifier);
			await page.evaluate(modifier => {
				if (modifier === 'webkit') {
					const emit = (type: string, scale: number) => {
						const event = Object.assign(new Event(type, { cancelable: true }), { scale, clientX: 400, clientY: 450 });
						window.dispatchEvent(event);
						if (type !== 'gestureend' && !event.defaultPrevented) throw new Error('Unclaimed WebKit pinch');
					};
					emit('gesturestart', 1);
					emit('gesturechange', Math.exp(0.04));
					emit('gesturechange', Math.exp(0.1));
					emit('gestureend', Math.exp(0.1));
					return;
				}
				const event = new WheelEvent('wheel', { ctrlKey: modifier !== 'Meta', metaKey: modifier === 'Meta', deltaY: -10, clientX: 400, clientY: 450, cancelable: true });
				window.dispatchEvent(event);
				if (!event.defaultPrevented) throw new Error('Model zoom must suppress browser zoom');
			}, modifier);
			if (keyboard) await page.keyboard.up(modifier);
			await page.evaluate(() => window.__stageVisualTest!.settle(120));
			const after = await read(page);
			expect(after.scroll).toBeCloseTo(before.scroll, 1);
			ratios.push(after.distance / before.distance);
		}
		expect(ratios[0]).toBeCloseTo(Math.pow(0.95, 0.1), 3);
		expect(ratios[1]).toBeCloseTo(ratios[0], 3);
		expect(ratios[2]).toBeCloseTo(0.95, 3);
		expect(ratios[3]).toBeCloseTo(ratios[2], 3);
	});
}
