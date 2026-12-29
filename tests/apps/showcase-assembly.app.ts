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
  await page.getByRole('link', { name: /building steps$/ }).click();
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
for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 1000 }, { width: 2754, height: 1554 }]) {
 test(`assembly panel controls respond to pointer and keyboard at ${viewport.width}`, async ({ page }, info) => {
  test.skip(!process.env.SPATIAL_GPU); test.slow();
  await page.setViewportSize(viewport); await open(page); await enter(page);
  const controls = page.locator('[data-spatial-assembly-controls]');
  const next = page.getByRole('button', { name: 'Next building step' });
  const previous = page.getByRole('button', { name: 'Previous building step' });
  const total = (await read(page)).effective!.steps;
  await expect(slider(page)).toHaveValue(String(total + 1));
  await expect(next).toBeDisabled();
  await slider(page).focus(); await page.keyboard.press('Home');
  await expect(previous).toBeDisabled();
  await next.click(); await expect(slider(page)).toHaveValue('2');
  const range = (await slider(page).boundingBox())!;
  await page.mouse.click(range.x + 14 + (range.width - 28) * 0.75, range.y + range.height / 2);
  await expect(slider(page)).toHaveValue(String(Math.round(1 + total * 0.75)));
  const panelAligned = () => controls.locator('.slider-thumb .assembly-control-panel').evaluate(node => {
   const dom = node.getBoundingClientRect(), rendered = window.__stageVisualTest!.getPanelRect(node as HTMLElement)!;
   return Math.max(Math.abs(dom.x - rendered.x), Math.abs(dom.y - rendered.y), Math.abs(dom.width - rendered.width));
  });
  await expect.poll(panelAligned).toBeLessThan(2);
  if (viewport.width === 390) await expect(next.locator('span')).toBeHidden();
  else await expect(next.locator('span')).toBeVisible();
  await expect(controls.locator('output')).toHaveCount(0);
  const badge = (await page.getByRole('button', { name: 'Fullscreen', exact: true }).last().boundingBox())!;
  await page.screenshot({ path: info.outputPath('assembly-panel-controls.png') });
  expect(badge.y).toBeGreaterThan(16);
  const header = (await page.locator('[data-spatial-element-sticky-header]').boundingBox())!;
  if (badge.x < header.x + header.width && badge.x + badge.width > header.x) {
   expect(badge.y).toBeGreaterThanOrEqual(header.y + header.height);
  }
  expect(badge.y + badge.height).toBeLessThan(range.y);
  if (viewport.width === 390) {
   const copy = (await page.locator('#assembly-instructions [data-spatial-split-content]').boundingBox())!;
   expect(range.y + range.height).toBeLessThanOrEqual(copy.y);
  }
  if (viewport.width === 2754) {
   const ink = await next.evaluate(node => getComputedStyle(node).color);
   await page.getByRole('button', { name: 'Dark', exact: true }).filter({ visible: true }).click();
   await expect.poll(() => next.evaluate(node => getComputedStyle(node).color)).not.toBe(ink);
   await page.screenshot({ path: info.outputPath('assembly-panel-controls-dark.png') });
  }
  await slider(page).focus(); await page.keyboard.press('End'); await expect(next).toBeDisabled();
  await page.keyboard.press('Home'); await expect(previous).toBeDisabled();
  await expect.poll(panelAligned).toBeLessThan(2);
  if (viewport.width === 1440) {
   // Returning from the overview must restore the focus panel in the renderer.
   await expect.poll(() => controls.locator('.focus-frame .assembly-control-panel').evaluate(node =>
    Boolean(window.__stageVisualTest!.getPanelRect(node as HTMLElement)))).toBe(true);
   let low = 0, high = 1;
   for (let i = 0; i < 10; i++) {
    const zoom = (low + high) / 2;
    await page.evaluate(zoom => window.__stageVisualTest!.setSpaceMouseZoom(zoom), zoom);
    const focus = await page.evaluate(() => window.__stageVisualTest!.getState().uiFocus);
    if (focus > 0.45 && focus < 0.55) break;
    if (focus < 0.45) low = zoom; else high = zoom;
   }
   const phases = await controls.locator('.assembly-control-panel').evaluateAll(nodes => nodes.map(node => {
    const surface = node.querySelector<HTMLElement>('[data-stage-panel-css-surface]')!;
    const content = node.querySelector<HTMLElement>('[data-stage-panel-content]')!;
    const css = getComputedStyle(surface), rect = surface.getBoundingClientRect();
    const gpu = window.__stageVisualTest!.getPanelRect(node as HTMLElement)!;
    return { scale: new DOMMatrix(css.transform).a, blur: parseFloat(content.style.filter.slice(5)),
     opacity: Number(content.style.getPropertyValue('--stage-panel-content-opacity')),
     error: Math.max(Math.abs(rect.x - gpu.x), Math.abs(rect.y - gpu.y), Math.abs(rect.width - gpu.width)) };
   }));
   await page.screenshot({ path: info.outputPath('assembly-controls-clearing.png') });
   const state = await page.evaluate(() => window.__stageVisualTest!.getState());
   for (const phase of phases) {
    expect(phase.scale, JSON.stringify({ phases, state })).toBeGreaterThan(1); expect(phase.blur).toBeGreaterThan(0);
    expect(phase.opacity).toBeGreaterThan(0); expect(phase.opacity).toBeLessThan(1);
    expect(phase.error).toBeLessThan(2);
   }
   await page.evaluate(() => window.__stageVisualTest!.setSpaceMouseZoom(0));
   await expect.poll(() => page.evaluate(() => window.__stageVisualTest!.getState().uiFocus)).toBeLessThan(1e-6);
  }
  await zoom(page, -5000);
  await expect.poll(async () => (await read(page)).minimapFocus).toBe(1);
  await expect(next).toBeHidden(); await expect(slider(page)).toBeHidden();
  await zoom(page, 5000);
  await expect(next).toBeVisible();
  await next.click(); await expect(slider(page)).toHaveValue('2');
  await expect.poll(panelAligned).toBeLessThan(2);
 });
}
for (const viewport of [{ width: 1440, height: 1000 }, { width: 2754, height: 1554 }]) {
 test(`assembly parts fade with scroll and zoom at ${viewport.width}`, async ({ page }, info) => {
  test.skip(!process.env.SPATIAL_GPU); test.slow();
  await page.setViewportSize(viewport); await open(page); await enter(page); await step(page, 1);
  await expect.poll(async () => (await read(page)).presentation?.progress).toBe(1);
  const centre = await page.evaluate(() => window.__stageVisualTest!.getDetailPose()!.anchors!.find(a => a.id === 'assembly-instructions')!.scrollY);
  const scroll = async (y: number) => {
   await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y);
   await expect.poll(async () => Math.abs((await page.evaluate(() => window.__stageVisualTest!.getDetailPose()!.scrollY)) - y)).toBeLessThan(1);
  };
  // Sample a real document journey: the model shares that scroll clock instead
  // of running an independent damped animation after an instant scrollbar jump.
  const crossing = async (y: number) => page.evaluate(async y => {
   // Use scrollbar-like input; browser smooth-scroll timing can skip the short
   // entry interval entirely when software WebGPU renders only a few frames.
   const from = scrollY, start = performance.now();
   const move = () => {
    const progress = Math.min(1, (performance.now() - start) / 2200);
    scrollTo({ top: from + (y - from) * progress, behavior: 'instant' });
    if (progress < 1) requestAnimationFrame(move);
   };
   requestAnimationFrame(move);
   const deadline = performance.now() + 8000;
   while (performance.now() < deadline) {
    await new Promise(requestAnimationFrame);
    const state = window.__stageVisualTest!.getSequence()!;
    const progress = state.presentation?.progress ?? 0;
    if (progress > 0.1 && progress < 0.9) return state;
   }
  }, y);
  await scroll(0);
  await expect.poll(async () => (await read(page)).presentation?.progress ?? 0).toBe(0);
  const midway = (await crossing(centre))!, progress = midway.presentation!.progress;
  expect(progress).toBeGreaterThan(0.1); expect(progress).toBeLessThan(0.9);
  expect(midway.low.opacityByStep[2]).toBe(1);
  expect(midway.low.opacityByStep[1]).toBe(1);
  expect(midway.previews[0].blur.opacityByStep[2]).toBe(1);
  expect(midway.high.opacityByStep[2]).toBe(1);
  expect(midway.transition.kind).toBe('vertical');
  expect(midway.transition.progress).toBeCloseTo(progress, 3);
  expect(midway.transition.composites).toBeGreaterThan(0);
  await page.screenshot({ path: info.outputPath('scroll-crossfade.png') });
  await expect.poll(async () => (await read(page)).presentation?.progress).toBe(1);
  const reversed = (await crossing(0))!;
  expect(reversed.transition.kind).toBe('vertical');
  expect(reversed.transition.progress).toBeCloseTo(reversed.presentation!.progress, 3);
  await expect.poll(async () => (await read(page)).presentation?.progress ?? 0).toBe(0);
  await scroll(centre);
  await expect.poll(async () => (await read(page)).presentation?.progress).toBe(1);
  await page.evaluate(() => window.__stageVisualTest!.settle(5));
  const restCaptures = (await read(page)).transition.captures;
  await page.evaluate(() => window.__stageVisualTest!.settle(5));
  expect((await read(page)).transition.captures).toBe(restCaptures);
  // Drive the real camera zoom path, not an injected material or role value.
  let zoomLow = 0, zoomHigh = 1, halfwayZoom = 0.5;
  for (let i = 0; i < 10; i++) {
   halfwayZoom = (zoomLow + zoomHigh) / 2;
   await page.evaluate(value => window.__stageVisualTest!.setSpaceMouseZoom(value), halfwayZoom);
   const focus = (await read(page)).minimapFocus;
   if (focus > 0.45 && focus < 0.55) break;
   if (focus < 0.45) zoomLow = halfwayZoom; else zoomHigh = halfwayZoom;
  }
  const zoomed = await read(page);
  expect(zoomed.minimapFocus).toBeGreaterThan(0.45); expect(zoomed.minimapFocus).toBeLessThan(0.55);
  expect(zoomed.low.steps).not.toContain(2);
  expect(zoomed.low.opacityByStep[2]).toBe(1);
  expect(zoomed.previews[0].blur.opacityByStep[2]).toBe(1);
  expect(zoomed.previews[0].transitionVisible).toBe(true);
  expect(zoomed.previews[0].transition?.kind).toBe('radial');
  expect(zoomed.previews[0].transition?.progress).toBeCloseTo(zoomed.minimapFocus, 3);
  await page.screenshot({ path: info.outputPath('minimap-crossfade.png') });
  await page.evaluate(() => window.__stageVisualTest!.setSpaceMouseZoom(1));
  await expect.poll(async () => (await read(page)).minimapFocus).toBe(1);
  expect((await read(page)).previews[0].transitionVisible).toBe(false);
  const miniRestCaptures = (await read(page)).previews[0].transition!.captures;
  await page.evaluate(() => window.__stageVisualTest!.settle(5));
  expect((await read(page)).previews[0].transition!.captures).toBe(miniRestCaptures);
  await page.screenshot({ path: info.outputPath('minimap-endpoint.png') });
  await page.evaluate(value => window.__stageVisualTest!.setSpaceMouseZoom(value), halfwayZoom);
  expect((await read(page)).previews[0].transition!.progress).toBeCloseTo(zoomed.previews[0].transition!.progress, 3);
  await page.evaluate(() => window.__stageVisualTest!.setSpaceMouseZoom(0));
  await expect.poll(async () => (await read(page)).previews[0].blur.opacityByStep[2]).toBe(1);
  expect((await read(page)).previews[0].transitionVisible).toBe(false);
 });
 test(`assembly ownership and preview/minimap state matrix at ${viewport.width}`, async ({ page }, info) => {
  test.skip(!process.env.SPATIAL_GPU); test.slow();
  await page.setViewportSize(viewport); await open(page);
  const initial = await read(page), total = initial.effective!.steps;
  expect(initial.effective!.step).toBe(total); expect(initial.assembly).toBeUndefined();
  await expect(page.locator('[data-spatial-summary-aside] input[type=range], [data-building-controls]')).toHaveCount(0);
  await enter(page); await expect.poll(async () => (await read(page)).effective?.step).toBe(total);
  await expect(page.getByRole('button', { name: 'Next building step' })).toBeDisabled();
  await page.getByRole('button', { name: 'Previous building step' }).click();
  await expect(slider(page)).toHaveValue(String(total));
  await page.getByRole('button', { name: 'Previous building step' }).click();
  await expect.poll(async () => (await read(page)).effective?.step).toBe(total - 1);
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
  await slider(page).focus(); await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => (await read(page)).effective?.step).toBe(4);
  await page.evaluate(() => window.__stageVisualTest!.settle(60));
  const viewBeforeStep = await page.evaluate(() => window.__stageVisualTest!.getDetailPose());
  await step(page, 3);
  const viewAfterStep = await page.evaluate(() => window.__stageVisualTest!.getDetailPose());
  expect(viewAfterStep!.target).toEqual(viewBeforeStep!.target);
  expect(viewAfterStep!.position).toEqual(viewBeforeStep!.position);
  await zoom(page, -5000);
  await expect(slider(page)).toBeHidden();
  await expect.poll(async () => (await read(page)).minimapFocus).toBe(1);
  const mini = await read(page);
  // Full zoom matches the rendered build, including any scroll-driven partial fade.
  for (const p of mini.previews) {
   expect(p.blur.steps).toEqual(p.sharp.steps);
   expect(p.sharp.steps).toEqual(mini.low.steps);
   expect(p.sharp.opacityByStep).toEqual(mini.low.opacityByStep);
   expect(p.blur.opacityByStep).toEqual(mini.low.opacityByStep);
  }
  expect(mini.bounds).toEqual(initial.bounds);
  expect(mini.previews.map(p => p.radius)).toEqual(initial.previews.map(p => p.radius));
  await page.screenshot({ path: info.outputPath('assembly-minimap.png') });
  await zoom(page, 5000);
  await expect.poll(async () => (await read(page)).previewIsMinimap).toBe(false);
  expect((await read(page)).effective?.step).toBe(3);
  await expect.poll(async () => (await read(page)).previews[0]?.sharp.steps.at(-1)).toBe(total);
  await zoom(page, -5000);
  await expect.poll(async () => (await read(page)).minimapFocus).toBe(1);
  const again = await read(page);
  expect(again.previews[0].sharp.opacityByStep).toEqual(again.low.opacityByStep);
  // Leaving during the minimap phase restores visibility, never the saved choice.
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  // The assembly endpoint remembers its step even at zero blend. Verify the
  // rendered visibility instead of confusing that remembered choice with it.
  await expect.poll(async () => (await read(page)).presentation?.progress ?? 0).toBe(0);
  await expect.poll(async () => (await read(page)).low.steps.at(-1)).toBe(total);
  await expect.poll(async () => (await read(page)).previews[0].sharp.steps.at(-1)).toBe(total);
  await enter(page); await expect.poll(async () => (await read(page)).effective?.step).toBe(3);
  expect((await read(page)).previewIsMinimap).toBe(false);
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  // The following inspection owns the complete model; the assembly selection
  // is remembered locally and restored on return to its section.
  await expect.poll(async () => (await read(page)).effective?.step).toBe(total);
  await expect.poll(async () => (await read(page)).presentation?.progress ?? 0).toBe(0);
  await expect.poll(async () => (await read(page)).assembly).toBeUndefined();
  // Delayed input from an inactive control cannot reclaim the scene.
  await slider(page).evaluate(node => { (node as HTMLInputElement).value = '2'; node.dispatchEvent(new Event('input', { bubbles: true })); });
  expect((await read(page)).effective?.step).toBe(total);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await enter(page); await expect.poll(async () => (await read(page)).effective?.step).toBe(3);
  await page.setViewportSize({ width: viewport.width, height: viewport.height - 30 });
  await expect(slider(page)).toHaveValue('3');
 });
}
for (const id of ['micro', 'medi', 'maxi']) test(`direct assembly fragment and section navigation for ${id}`, async ({ page }) => {
 test.skip(!process.env.SPATIAL_GPU); test.slow();
 await page.setViewportSize({ width: 1440, height: 1000 });
 await open(page, id, '#assembly-instructions');
 await expect(slider(page)).toBeEnabled();
 await expect.poll(async () => (await read(page)).effective?.step).toBe((await read(page)).effective!.steps);
 await step(page, 2);
 // Section tabs replace the current hash. Only route changes need browser Back.
 const length = await page.evaluate(() => history.length);
 await page.getByRole('link', { name: 'Related builds', exact: true }).first().click();
 await expect(page).toHaveURL(/#related$/);
 await expect.poll(async () => (await read(page)).assembly).toBeUndefined();
 await expect(page.locator('[data-spatial-element-root]')).not.toHaveAttribute('data-spatial-element-tab-navigation-active', '');
 await page.getByRole('link', { name: 'Assembly instructions', exact: true }).first().click();
 await expect(page).toHaveURL(/#assembly-instructions$/);
 await expect.poll(async () => (await read(page)).effective?.step).toBe(2);
 expect(await page.evaluate(() => history.length)).toBe(length);
});
for (const viewport of [{ width: 390, height: 844 }, { width: 820, height: 1000 }, { width: 2456, height: 480 }]) test(`assembly fallback at ${viewport.width}x${viewport.height}`, async ({ page }, info) => {
 await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
 await page.setViewportSize(viewport); await page.goto(path());
 await page.getByRole('link', { name: /building steps$/ }).click();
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
   await expect(slider(page)).toHaveValue(String((await read(page)).effective!.steps + 1));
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
 await page.getByRole('link', { name: /building steps$/ }).click();
 await page.mouse.move(400, 450); await page.mouse.wheel(0, -2500);
 // Playwright wheel delivery is asynchronous; wait for its cancellation before leaving.
 await expect(page.locator('[data-spatial-element-root]')).not.toHaveAttribute('data-spatial-element-tab-navigation-active', '');
 await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
 await expect.poll(async () => (await read(page)).assembly).toBeUndefined();
 await page.evaluate(() => window.__stageVisualTest!.settle(90));
 expect((await read(page)).effective?.step).toBe(total);
 await enter(page); await expect.poll(async () => (await read(page)).effective?.step).toBe(4);
});

for (const width of [390, 768, 1440, 2754]) test('guided assembly links the parts tray and fullscreen at ' + width, async ({ page }) => {
 test.skip(!process.env.SPATIAL_GPU); test.slow();
 await page.setViewportSize({ width, height: width < 840 ? 844 : 1000 });
 await open(page, 'maxi');
 // On short tablet screens the product link sits below the initial viewport.
 const link = page.getByRole('link', { name: /building steps$/ });
 const linkBox = await link.boundingBox();
 if (linkBox && linkBox.y + linkBox.height > page.viewportSize()!.height) {
  await page.mouse.wheel(0, linkBox.y - page.viewportSize()!.height / 2);
  await expect(link).toBeInViewport();
  await page.evaluate(() => window.__stageVisualTest!.settle(45));
 }
 await enter(page);
 const view = () => page.evaluate(() => window.__stageVisualTest!.getInspection()!);
 const pdf = page.getByRole('link', { name: 'Download PDF' });
 await expect(pdf).toHaveAttribute('href', '/assets/assembly/police-car-maxi.pdf');
 await expect(slider(page)).toHaveValue('46');
 await page.keyboard.press('ArrowLeft');
 await expect(slider(page)).toHaveValue('45');
 await page.keyboard.press('ArrowRight');
 await expect(slider(page)).toHaveValue('46');
 await page.getByRole('button', { name: 'Start interactive build' }).click();
 await expect(slider(page)).toHaveValue('1');
 await expect.poll(async () => (await view())?.ready).toBe(true);
 await page.keyboard.press('ArrowRight');
 await expect(slider(page)).toHaveValue('2');
 await page.keyboard.press('Shift+ArrowRight');
 await expect(slider(page)).toHaveValue('2');
 await page.keyboard.press('ArrowLeft');
 await expect(slider(page)).toHaveValue('1');
 // The range keeps native arrow handling and advances exactly once.
 await slider(page).focus();
 await page.keyboard.press('ArrowRight');
 await expect(slider(page)).toHaveValue('2');
 await slider(page).fill('4');
 await expect(page.getByRole('heading', { name: 'Step 4/45' })).toBeVisible();
 const tray = page.locator('[data-build-part]');
 await expect(tray).toHaveCount(3);
 await expect.poll(async () => (await view()).targets.filter(t => t.outline).length).toBe(0);
 await tray.first().hover();
 await expect.poll(async () => (await view()).targets.filter(t => t.outline === 3 && !t.tinted).length).toBe(4);
 await tray.first().click();
 await expect.poll(async () => (await view()).targets.filter(t => t.tinted).length).toBe(4);
 // The clips in step 4 are on the underside. The studs in step 6 are
 // visible from the authored camera and provide stable real hit points.
 await slider(page).fill('6');
 await expect.poll(async () => (await view()).targets.filter(t => t.outline).length).toBe(0);
 const inventory = await (await page.request.get('/assets/inspection/brick-police-maxi.json')).json();
 const current = new Set<string>(inventory.definition.assemblySteps[5]);
 const part = (await view()).targets.find(t => t.pickable && current.has(t.id))!;
 expect(part).toBeDefined();
 await page.mouse.move(part.x, part.y);
 await expect(page.locator('[data-build-part].preview')).toHaveAttribute('data-build-part', part.itemId!);
 await slider(page).fill('4');
 await expect.poll(async () => (await read(page)).effective?.step).toBe(4);
 const scroll = await page.evaluate(() => scrollY);
 await page.getByRole('button', { name: 'Fullscreen', exact: true }).last().click();
 const panel = page.locator('[data-assembly-fullscreen-panel]');
 await expect(panel).toBeVisible();
 const toggle = page.locator('[data-section-controls="assembly-instructions"] [data-spatial-element-view-toggle]');
 await expect.poll(async () => { const box = await toggle.boundingBox(); return !!box && box.y < 32 && box.x + box.width > width - 32; }).toBe(true);
 await page.screenshot({path: test.info().outputPath('assembly-fullscreen.png')});
 await expect.poll(() => page.evaluate(() => window.__stageVisualTest!.getVisibilityStats().visibleMinimaps)).toBe(0);
 await page.getByRole('button', { name: 'Next building step' }).click();
 await expect(panel.getByRole('heading', { name: 'Step 5/45' })).toBeVisible();
 await page.keyboard.press('ArrowLeft');
 await expect(panel.getByRole('heading', { name: 'Step 4/45' })).toBeVisible();
 await page.keyboard.press('ArrowRight');
 await expect(panel.getByRole('heading', { name: 'Step 5/45' })).toBeVisible();
 await expect.poll(async () => (await read(page)).effective?.step).toBe(5);
 const box = (await panel.boundingBox())!, range = (await slider(page).boundingBox())!;
 if (width < 840) expect(box.y).toBeGreaterThan(range.y + range.height);
 else expect(box.x + box.width < range.x || box.x > range.x + range.width).toBe(true);
 await page.getByRole('button', { name: 'Detail view', exact: true }).last().click();
 await expect(panel).toHaveCount(0);
 await expect(slider(page)).toHaveValue('5');
 await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(scroll, 0);
 await slider(page).fill('45');
 await expect(page.getByRole('heading', { name: 'Step 45/45' })).toBeVisible();
 await page.getByRole('button', { name: 'Next building step' }).click();
 await expect(slider(page)).toHaveValue('46');
 await expect(page.getByRole('button', { name: 'Start interactive build' })).toBeVisible();
 await page.getByRole('button', { name: 'Previous building step' }).click();
 await expect(page.getByRole('heading', { name: 'Step 45/45' })).toBeVisible();
 await page.getByRole('button', { name: 'Back to overview' }).click();
 await expect(slider(page)).toHaveAttribute('aria-valuetext','Assembly overview');
 await expect(page.getByRole('link',{name:'Download PDF'})).toBeVisible();
});

test('ordinary fullscreen stays a product viewer when entered from the overview', async ({ page }) => {
 test.skip(!process.env.SPATIAL_GPU); test.slow();
 await page.setViewportSize({ width: 1440, height: 1000 }); await open(page);
 await page.getByRole('button', { name: 'Fullscreen', exact: true }).click();
 await expect(page.locator('.stage')).toHaveAttribute('data-stage-fullscreen', '');
 await page.evaluate(() => { const section = document.querySelector('#assembly-instructions')!; scrollBy({ top: section.getBoundingClientRect().top + section.getBoundingClientRect().height / 2 - innerHeight / 2, behavior: 'instant' }); });
 await expect(slider(page)).toBeEnabled();
 await expect(page.getByRole('button', { name: 'Previous building step' })).toBeHidden();
 await expect(slider(page)).toBeHidden();
 // Synthetic Escape does not invoke Chromium's native fullscreen exit.
 await page.evaluate(async () => { if (document.fullscreenElement) await document.exitFullscreen();
  else window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
 await expect(page.locator('.stage')).not.toHaveAttribute('data-stage-fullscreen', '');
 await expect(slider(page)).toBeVisible();
});
