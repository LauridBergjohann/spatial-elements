import { expect, test, type Page } from '@playwright/test';
import type {} from '@spatial-elements/core/stage/stageVisualTest';

const baseCases = [
 { name: 'overview without split sections', path: 'workbench/joker', section: undefined },
 { name: 'overview before split sections', path: 'workbench/zyklop-speed', section: undefined },
 { name: 'final feature', path: 'workbench/zyklop-speed', section: 'zyklop-niedriger-rueckschwenkwinkel' },
 { name: 'assembly before inspection', path: 'playground/brick-police-micro', section: 'assembly-instructions' },
 { name: 'final inspection', path: 'playground/brick-police-micro', section: 'parts-list' }
];
const cases = [...baseCases.map(entry => ({ ...entry, width: 1440 })),
 ...baseCases.filter(entry => entry.section).map(entry => ({ ...entry, name: entry.name + ' in 3XL', width: 2754 }))];
async function read(page: Page) {
 return page.evaluate(() => {
  const pose = window.__stageVisualTest!.getDetailPose()!;
  return { ...pose, ...window.__stageVisualTest!.getState(), modelRect: window.__stageVisualTest!.getModelRect(), distance: Math.hypot(...pose.position.map((v, i) => v - pose.target![i])) };
 });
}
async function scroll(page: Page, y: number) {
 await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y);
 await expect.poll(async () => Math.abs((await read(page)).scrollY - y)).toBeLessThan(0.5);
 return read(page);
}
async function open(page: Page, entry: typeof cases[number]) {
 await page.setViewportSize({ width: entry.width, height: entry.width > 2400 ? 1554 : 1000 });
 await page.goto(`/showcase/${entry.path}/?stage-test=1`);
 await expect(page.locator('.stage')).toHaveAttribute('data-stage-state', 'enhanced', { timeout: 60000 });
 await page.evaluate(() => {
  const tail = document.createElement('div'); tail.style.height = '1500px';
  document.querySelector('[data-spatial-element-root]')!.append(tail);
 });
 if (!entry.section) {
  await page.locator('#product').evaluate(node => { node.style.minHeight = '1400px'; });
 } else {
  await page.locator(`a[href="#${entry.section}"]`).first().click();
  await expect(page.locator('[data-spatial-element-root]')).not.toHaveAttribute('data-spatial-element-tab-navigation-active', '');
 }
 await page.evaluate(() => window.__stageVisualTest!.settle(30));
}
for (const entry of cases) test(`scroll releases zoom once in the ${entry.name}`, async ({ page }, info) => {
 test.skip(!process.env.SPATIAL_GPU); test.slow();
 await open(page, entry);
 const initial = await read(page);
 await page.evaluate(() => window.dispatchEvent(new WheelEvent('wheel', { ctrlKey: true, deltaY: -5000, clientX: 400, clientY: 450, cancelable: true })));
 await expect.poll(async () => (await read(page)).uiFocus).toBeGreaterThan(0.95);
 await page.evaluate(() => window.__stageVisualTest!.settle(60));
 const zoomed = await read(page), y = zoomed.scrollY;
 const first = await scroll(page, y + 1);
 expect(first.distance / zoomed.distance).toBeGreaterThan(0.98);
 expect(first.distance / zoomed.distance).toBeLessThan(1.02);
 expect(first.uiFocus).toBeGreaterThan(0.9);
 const halfway = await scroll(page, y + 140);
 expect(halfway.uiFocus).toBeLessThan(first.uiFocus);
 expect(halfway.uiFocus).toBeGreaterThan(0.05);
 expect(halfway.distance).toBeGreaterThan(first.distance);
 await page.screenshot({ path: info.outputPath('zoom-release-midpoint.png') });
 const released = await scroll(page, y + 420);
 expect(released.uiFocus).toBe(0);
 expect(released.distance).toBeGreaterThan(zoomed.distance * 1.5);
 const returned = await scroll(page, y);
 expect(returned.uiFocus).toBe(0);
 expect(returned.distance).toBeCloseTo(initial.distance, 2);
 await page.screenshot({ path: info.outputPath('returned-without-zoom.png') });
});

// Brick examples now have an inspection after the assembly. Only the last
// spatial section should retain a manual pose through all trailing content.
for (const entry of cases.filter(entry => entry.section && entry.section !== 'assembly-instructions')) test(`the ${entry.name} retains a small manual adjustment through trailing content`, async ({ page }) => {
 test.skip(!process.env.SPATIAL_GPU); test.slow();
 await open(page, entry);
 await page.mouse.move(400, 450); await page.mouse.down({ button: 'right' });
 await page.mouse.move(430, 465, { steps: 6 }); await page.mouse.up({ button: 'right' });
 await page.keyboard.down('Control');
 await page.evaluate(() => window.dispatchEvent(new WheelEvent('wheel', { ctrlKey: true, deltaY: -12, clientX: 400, clientY: 450, cancelable: true })));
 await page.keyboard.up('Control');
 await page.evaluate(() => window.__stageVisualTest!.settle(90));
 const manual = await read(page);
 expect(manual.manual).toBe(true); expect(manual.uiFocus).toBeLessThan(0.35);
 for (const delta of [1, 200, 500, 20]) {
  const held = await scroll(page, manual.scrollY + delta);
  expect(held.distance).toBeCloseTo(manual.distance, 3);
  for (let i = 0; i < 3; i++) expect(held.target![i]).toBeCloseTo(manual.target![i], 4);
  for (const axis of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(held.modelRect![axis] - manual.modelRect![axis])).toBeLessThan(3);
 }
});
