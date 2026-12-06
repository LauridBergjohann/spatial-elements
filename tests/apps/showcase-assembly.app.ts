import { test, expect, type Page } from '@playwright/test';
import type { StageVisualTestController } from '../../packages/core/src/stage/stageVisualTest.js';
declare global { interface Window { __stageVisualTest?: StageVisualTestController } }
const path = (id = 'micro') => `/showcase/playground/brick-police-${id}/?stage-test=1`;
const slider = (page: Page) => page.locator('#assembly-instructions-step');
const read = (page: Page) => page.evaluate(() => window.__stageVisualTest!.getSequence()!);
async function open(page: Page, id = 'micro', fragment = '') {
  await page.goto(path(id) + fragment);
  await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
  await expect.poll(async () => (await read(page))?.effective?.ready).toBe(true);
}
async function enter(page: Page) {
  await page.getByRole('link', { name: 'View Assembly Instructions', exact: true }).click();
  await expect(slider(page)).toBeEnabled();
  await expect.poll(async () => (await read(page)).assembly?.id).toBe('assembly-instructions');
  await expect(page.locator('[data-spatial-element-root]')).not.toHaveAttribute('data-spatial-element-tab-navigation-active', '');
}
async function step(page: Page, value: number) {
  await expect(slider(page)).toBeEnabled();
  await slider(page).evaluate((node, value) => { const input = node as HTMLInputElement; input.value = String(value); input.dispatchEvent(new Event('input', { bubbles: true })); }, value);
  await expect.poll(async () => (await read(page)).effective?.step).toBe(value);
}
async function zoom(page: Page, deltaY: number) {
  await page.mouse.move(400, 450);
  await page.evaluate(deltaY => window.dispatchEvent(new WheelEvent('wheel', { ctrlKey: true, deltaY, clientX: 400, clientY: 450, cancelable: true })), deltaY);
}
for (const viewport of [{ width: 1440, height: 1000 }, { width: 2754, height: 1554 }]) {
 test(`assembly ownership and preview/minimap state matrix at ${viewport.width}`, async ({ page }, info) => {
  test.skip(!process.env.SPATIAL_GPU); test.slow();
  await page.setViewportSize(viewport); await open(page);
  const initial = await read(page), total = initial.effective!.steps;
  expect(initial.effective!.step).toBe(total); expect(initial.assembly).toBeUndefined();
  await expect(page.locator('[data-spatial-summary-aside] input[type=range], [data-building-controls]')).toHaveCount(0);
  await enter(page); await expect.poll(async () => (await read(page)).effective?.step).toBe(1);
  await expect(page.getByRole('button', { name: 'Previous building step' })).toBeDisabled();
  await page.getByRole('button', { name: 'Next building step' }).click();
  await expect.poll(async () => (await read(page)).effective?.step).toBe(2);
  await step(page, 4);
  const partial = await read(page);
  expect(partial.low.steps.at(-1)).toBe(4);
  await expect.poll(async () => (await read(page)).high.steps.at(-1)).toBe(4);
  for (const preview of partial.previews) { expect(preview.sharp.steps.at(-1)).toBe(total); expect(preview.blur.steps).toEqual(preview.sharp.steps); }
  expect(partial.bounds).toEqual(initial.bounds);
  await page.screenshot({ path: info.outputPath('assembly-preview.png') });
  // Ordinary movement within the bounded reading region preserves selection.
  await page.evaluate(() => scrollBy({ top: 20, behavior: 'instant' }));
  await expect(slider(page)).toHaveValue('4');
  await expect.poll(async () => (await read(page)).effective?.step).toBe(4);
  // Native keyboard limits and direct latest-wins input.
  await slider(page).focus(); await page.keyboard.press('End');
  await expect.poll(async () => (await read(page)).effective?.step).toBe(total);
  await expect(page.getByRole('button', { name: 'Next building step' })).toBeDisabled();
  await slider(page).evaluate(node => { for (const value of [2, 6, 3, 5]) { (node as HTMLInputElement).value = String(value); node.dispatchEvent(new Event('input', { bubbles: true })); } });
  await expect.poll(async () => (await read(page)).effective?.step).toBe(5);
  await zoom(page, -5000);
  await expect.poll(async () => (await read(page)).previewIsMinimap).toBe(true);
  await expect(slider(page)).toBeVisible();
  await slider(page).focus(); await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => (await read(page)).effective?.step).toBe(4);
  await page.evaluate(() => window.__stageVisualTest!.settle(60));
  const viewBeforeStep = await page.evaluate(() => window.__stageVisualTest!.getDetailPose());
  await step(page, 3);
  const viewAfterStep = await page.evaluate(() => window.__stageVisualTest!.getDetailPose());
  expect(viewAfterStep!.target).toEqual(viewBeforeStep!.target);
  expect(viewAfterStep!.position).toEqual(viewBeforeStep!.position);
  await expect.poll(async () => (await read(page)).previews[0]?.sharp.steps.at(-1)).toBe(3);
  const mini = await read(page);
  for (const p of mini.previews) expect(p.blur.steps).toEqual(p.sharp.steps);
  expect(mini.bounds).toEqual(initial.bounds);
  expect(mini.previews.map(p => p.radius)).toEqual(initial.previews.map(p => p.radius));
  await page.screenshot({ path: info.outputPath('assembly-minimap.png') });
  await zoom(page, 5000);
  await expect.poll(async () => (await read(page)).previewIsMinimap).toBe(false);
  expect((await read(page)).effective?.step).toBe(3);
  await expect.poll(async () => (await read(page)).previews[0]?.sharp.steps.at(-1)).toBe(total);
  await zoom(page, -5000);
  await expect.poll(async () => (await read(page)).previews[0]?.sharp.steps.at(-1)).toBe(3);
  // Leaving during the minimap phase restores visibility, never the saved choice.
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect.poll(async () => (await read(page)).effective?.step).toBe(total);
  expect((await read(page)).previews[0].sharp.steps.at(-1)).toBe(total);
  await enter(page); await expect.poll(async () => (await read(page)).effective?.step).toBe(3);
  expect((await read(page)).previewIsMinimap).toBe(false);
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await expect.poll(async () => (await read(page)).effective?.step).toBe(total);
  // Delayed input from an inactive control cannot reclaim the scene.
  await slider(page).evaluate(node => { (node as HTMLInputElement).value = '2'; node.dispatchEvent(new Event('input', { bubbles: true })); });
  expect((await read(page)).effective?.step).toBe(total);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await enter(page); await expect.poll(async () => (await read(page)).effective?.step).toBe(3);
  await page.setViewportSize({ width: viewport.width, height: viewport.height - 30 });
  await expect(slider(page)).toHaveValue('3');
 });
}
for (const id of ['micro', 'medi', 'maxi']) test(`direct assembly fragment and native navigation for ${id}`, async ({ page }) => {
 test.skip(!process.env.SPATIAL_GPU); test.slow();
 await page.setViewportSize({ width: 1440, height: 1000 });
 await open(page, id, '#assembly-instructions');
 await expect(slider(page)).toBeEnabled();
 await expect.poll(async () => (await read(page)).effective?.step).toBe(1);
 await step(page, 2);
 await page.getByRole('link', { name: 'Design notes', exact: true }).first().click();
 await expect.poll(async () => (await read(page)).assembly).toBeUndefined();
 await page.goBack();
 await expect.poll(async () => (await read(page)).effective?.step).toBe(2);
 await page.goForward();
 await expect.poll(async () => (await read(page)).assembly).toBeUndefined();
});
for (const viewport of [{ width: 390, height: 844 }, { width: 820, height: 1000 }, { width: 2456, height: 480 }]) test(`assembly fallback at ${viewport.width}x${viewport.height}`, async ({ page }, info) => {
 await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
 await page.setViewportSize(viewport); await page.goto(path());
 await page.getByRole('link', { name: 'View Assembly Instructions', exact: true }).click();
 await expect(page.getByRole('heading', { name: 'Assembly instructions' })).toBeVisible();
 await expect(slider(page)).toBeDisabled();
 expect(await slider(page).evaluate(node => Boolean(node.closest('[aria-hidden=true]')))).toBe(false);
 await page.screenshot({ path: info.outputPath('assembly-fallback.png') });
});

 test('client-side product changes isolate selections and clean up portaled controls', async ({ page }) => {
  test.skip(!process.env.SPATIAL_GPU); test.slow();
  await page.setViewportSize({ width: 2754, height: 1554 });
  await open(page); await enter(page); await step(page, 4);
  for (const id of ['medi', 'maxi']) {
   await page.evaluate(href => { const link = document.createElement('a'); link.href = href; document.body.append(link); link.click(); link.remove(); }, path(id) + '#assembly-instructions');
   await expect(page).toHaveURL(new RegExp('brick-police-' + id));
   await expect.poll(async () => (await read(page))?.effective?.ready).toBe(true);
   await expect(slider(page)).toHaveValue('1');
   await expect(slider(page)).toBeEnabled();
   await expect(page.locator('[data-spatial-assembly-controls]')).toHaveCount(1);
   await step(page, 2);
  }
 });

test('interrupting an assembly anchor cannot reapply an obsolete partial state', async ({ page }) => {
 test.skip(!process.env.SPATIAL_GPU); test.slow();
 await page.setViewportSize({ width: 1440, height: 1000 });
 await open(page); await enter(page); await step(page, 4);
 const total = (await read(page)).effective!.steps;
 await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
 await expect.poll(async () => (await read(page)).effective?.step).toBe(total);
 await page.getByRole('link', { name: 'View Assembly Instructions', exact: true }).click();
 await page.mouse.move(400, 450); await page.mouse.wheel(0, -2500);
 // Playwright wheel delivery is asynchronous; wait for its cancellation before leaving.
 await expect(page.locator('[data-spatial-element-root]')).not.toHaveAttribute('data-spatial-element-tab-navigation-active', '');
 await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
 await expect.poll(async () => (await read(page)).assembly).toBeUndefined();
 await page.evaluate(() => window.__stageVisualTest!.settle(90));
 expect((await read(page)).effective?.step).toBe(total);
 await enter(page); await expect.poll(async () => (await read(page)).effective?.step).toBe(4);
});

test('assembly controls remain operable above the fullscreen stage', async ({ page }) => {
 test.skip(!process.env.SPATIAL_GPU); test.slow();
 await page.setViewportSize({ width: 1440, height: 1000 }); await open(page);
 await page.getByRole('button', { name: 'Fullscreen', exact: true }).click();
 await expect(page.locator('.stage')).toHaveAttribute('data-stage-fullscreen', '');
 await page.evaluate(() => { const section = document.querySelector('#assembly-instructions')!; scrollBy({ top: section.getBoundingClientRect().top + section.getBoundingClientRect().height / 2 - innerHeight / 2, behavior: 'instant' }); });
 await expect(slider(page)).toBeEnabled();
 await page.getByRole('button', { name: 'Next building step' }).click();
 await expect.poll(async () => (await read(page)).effective?.step).toBe(2);
 await page.keyboard.press('Escape');
});
