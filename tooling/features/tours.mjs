import fs from 'node:fs';
import assert from 'node:assert/strict';

export const screens = [
	['xs', 'Phone', 390, 844],
	['s', 'Small Tablet', 768, 1024],
	['m', 'Tablet', 1024, 768],
	['l', 'Small Laptop', 1366, 768],
	['xl', 'Laptop', 1680, 1050],
	['2xl', 'Desktop', 1920, 1080],
	['3xl', 'Ultra Wide Desktop', 2560, 1080]
];
export function tours({
	tmp,
	repeatFrame,
	open,
	stable,
	start,
	tick,
	frame,
	still,
	move,
	aim,
	click,
	until,
	sleep,
	evaluate,
	anchor,
	glide,
	locationOf,
	slider,
	page,
	count,
	demos
}) {
	const pose = async (view) =>
		evaluate(async (v) => {
			const stage = window.__stageVisualTest;
			await stage.setView(v, 0);
			await window.advance();
			const { position, target, fov } = stage.getDetailPose();
			return [...position, ...target, fov];
		}, view);
	function done(name, data = {}) {
		console.log(name, count());
		fs.writeFileSync(tmp + '/' + name + '/take.json', JSON.stringify({ frames: count(), ...data }));
	}
	async function pass(mode, first, last, surface = false) {
		if (surface) await open('watch', 1600, 900, {}, mode);
		else await open('station', 1600, 900, { colorScheme: mode });
		await sleep(900);
		await start(mode);
		const poses = {};
		for (let i = first; i <= last; i++) {
			const a = i / (surface ? 335 : 503);
			const view = surface
				? {
						azimuth: -16 + 36 * a,
						polar: 3 - 6 * a,
						targetOffset: { x: -1.08 - 0.44 * a, y: -0.19 }
					}
				: { azimuth: -39 + 55 * a, polar: 2 - 7 * a };
			poses[i] = await pose(view);
			if (i === first) await tick(5, false);
			await frame();
			if (i % 100 === 0) console.log(mode, i, poses[i]);
		}
		done(mode, { poses, first });
	}
	async function rest(frames) {
		// Let inertia and hover settle, then hold the settled composition.
		const active = Math.min(24, frames);
		await tick(active);
		for (let i = active; i < frames; i++) await repeatFrame();
	}
	async function drag(x, y, frames) {
		await page().mouse.down();
		await move(x, y, frames);
		await page().mouse.up();
		await tick(14);
	}
	async function navigate(path, back = false) {
		if (back) await evaluate(() => history.back());
		else await click();
		const flying = () =>
			!!document.querySelector(
				'[data-scene-layer=flight],[data-catalog-transition],[data-environment-flight]'
			);
		await until(flying, 180, false);
		await until(
			() =>
				!document.querySelector(
					'[data-scene-layer=flight],[data-catalog-transition],[data-environment-flight]'
				),
			140
		);
		await tick(16);
		console.log(count(), page().url());
		assert.equal(new URL(page().url()).pathname, path);
	}
	async function industrial(name) {
		await open('hall', 1600, 900);
		await sleep(1500);
		await start(name);
	}
	return {
		journey: demos.journey,
		gestures: demos.gestures,
		trackpad: demos.trackpad,
		wheel: demos.wheel,
		controller: demos.controller,
		hall: async () => {
			await industrial('hall');
			await move(788, 414);
			await rest(24);
			await drag(914, 395, 76);
			await drag(677, 437, 120);
			await drag(788, 414, 64);
			await move(1060, 534, 42);
			await glide(850, 88);
			await rest(36);
			await glide(0, 86);
			await rest(38);
			done('hall');
		},
		discovery: async () => {
			await industrial('discovery');
			const scan = page().locator('[data-spatial-hero] button.scan');
			const stats = () => evaluate(() => window.__stageVisualTest.getVisibilityStats().hero);
			const before = (await stats()).highlight.starts;
			await move(260, 494);
			await rest(22);
			await aim(scan, 44);
			await rest(23);
			await click();
			await move(170, 524, 24);
			await rest(56);
			assert((await stats()).highlight.starts > before);
			for (const [x, y] of [
				[364, 385],
				[790, 405],
				[1178, 288]
			]) {
				await move(x, y, 65);
				await rest(45);
				const tips = await page().locator('[role=tooltip]:visible').allTextContents();
				console.log(x, y, (await stats()).hovered, tips);
				assert.equal(tips.length, 1);
			}
			await move(1510, 486, 44);
			await rest(30);
			done('discovery');
		},
		carousel: async () => {
			await open('hall', 1600, 900);
			const root = page().locator('#example-products');
			const selected = root.locator('.controls button[aria-pressed=true]');
			await selected.waitFor();
			await root.evaluate((el) =>
				scrollBy({
					top: el.getBoundingClientRect().top + (el.offsetHeight - innerHeight - 80) / 2,
					behavior: 'instant'
				})
			);
			await stable();
			await sleep(900);
			await start('carousel');
			const current = () =>
				root.locator('.carousel-spatial-element.selected').getAttribute('data-carousel-item');
			const dots = root.locator('.controls button[aria-pressed]');
			await move(700, 539);
			await rest(38);
			await move(548, 463, 41);
			const from = await current();
			await drag(305, 456, 66);
			await rest(56);
			console.log('drag', from, await current());
			assert.notEqual(await current(), from);
			for (const idx of [3, 0, 1]) {
				await aim(dots.nth(idx), 43);
				await rest(12);
				await click();
				await rest(65);
				console.log(count(), await current());
			}
			await move(560, 536, 32);
			done('carousel');
		},
		products: async () => {
			await open('hall', 1600, 900);
			const first = page().locator('#item-products .spatial-element-card').first();
			await first.evaluate((el) =>
				scrollBy({ top: el.getBoundingClientRect().top - 356, behavior: 'instant' })
			);
			await stable();
			await sleep(1100);
			await start('products');
			await move(133, 555);
			await rest(28);
			for (const x of [560, 228]) {
				await move(x, 440, 48);
				await rest(14);
				await drag(x + 108, 480, 55);
				await rest(19);
			}
			await move(230, 440, 26);
			await navigate('/showcase/industrial/item-profile/');
			await rest(30);
			await move(515, 454, 43);
			await drag(704, 367, 62);
			await rest(29);
			await navigate('/showcase/industrial/', true);
			await move(186, 594, 35);
			await rest(33);
			done('products');
		},
		scenes: async () => {
			await open('grid', 1600, 900);
			await sleep(1600);
			await start('scenes');
			await move(189, 521);
			await rest(20);
			await move(673, 477, 55);
			await drag(858, 508, 70);
			await rest(24);
			await move(787, 517, 32);
			await navigate('/showcase/workbench/');
			await until(
				() => document.querySelector('[data-spatial-hero]')?.dataset.ready === 'true',
				120,
				false
			);
			await move(981, 397, 50);
			await drag(810, 421, 76);
			await rest(55);
			await navigate('/showcase/', true);
			await move(509, 368, 58);
			await rest(45);
			done('scenes');
		},
		overview: async () => {
			await open('tool', 1600, 900);
			await start('overview');
			await move(324, 432);
			await rest(54);
			await drag(430, 393, 62);
			const button = (name) => page().getByRole('button', { name, exact: true }).first();
			for (const name of ['Ratchet in use', 'Interactive 3D view']) {
				await aim(button(name), 47);
				await rest(15);
				await click();
				await rest(name === 'Ratchet in use' ? 88 : 60);
				assert.equal(await button(name).getAttribute('aria-pressed'), 'true');
			}
			await move(1236, 522, 74);
			await rest(26);
			const qty = page()
				.locator('[data-spatial-element-hero-panel-content] input[type=number]')
				.first();
			if (await qty.count()) {
				await aim(qty, 24);
				await click();
				await page().keyboard.press('ArrowUp');
				await rest(50);
			}
			done('overview');
		},
		minimap: async () => {
			await open('tool', 1600, 900);
			await page().getByRole('button', { name: 'Fullscreen', exact: true }).first().click();
			await stable();
			await start('minimap');
			await move(1227, 623);
			await move(490, 411, 26);
			await page().keyboard.down('Control');
			for (let i = 0; i < 18; i++) {
				await page().mouse.wheel(0, -120);
				await tick(2);
			}
			await page().keyboard.up('Control');
			await rest(19);
			const map = await evaluate(() => window.__stageVisualTest.getMinimapRect());
			assert(map.width > 120);
			await page().mouse.down({ button: 'right' });
			await move(352, 342, 25);
			await move(523, 476, 21);
			await page().mouse.up({ button: 'right' });
			await rest(10);
			await move(map.x + map.width * 0.72, map.y + map.height * 0.64, 32);
			await move(map.x + map.width * 0.35, map.y + map.height * 0.4, 18);
			await rest(6);
			await click();
			await rest(22);
			done('minimap');
		},
		guided: async () => {
			await open('tool', 1600, 900);
			await anchor('zyklop-kugelarretierung');
			await start('guided');
			// Use one easing curve across both sections so the middle panel never stalls.
			await rest(20);
			await glide(await locationOf('zyklop-schraubendreher'), 292);
			await rest(24);
			done('guided');
		},
		assembly: async () => {
			await open('car', 1600, 900);
			await anchor('assembly-instructions');
			await slider().fill('18');
			await stable();
			await start('assembly');
			await move(1264, 724);
			await rest(48);
			const next = page().getByRole('button', { name: 'Next building step' });
			await aim(next, 47);
			await rest(14);
			await click();
			await rest(51);
			const door = page().locator('[data-build-part="92262.dat:272"]');
			await aim(door, 64);
			await rest(30);
			await click();
			await rest(57);
			assert.equal(await door.getAttribute('aria-pressed'), 'true');
			await aim(slider(), 69);
			await rest(16);
			await click();
			await rest(49);
			assert(Number(await slider().inputValue()) >= 22);
			await aim(next, 49);
			await click();
			await rest(59);
			done('assembly');
		},
		inspection: async () => {
			await open('car', 1600, 900);
			await anchor('parts-list');
			const joint = page().locator('[data-inspection-item="63082.dat:0"] button').first();
			const target = () =>
				evaluate(() =>
					window.__stageVisualTest
						.getInspection()
						.targets.find((t) => t.itemId === '63082.dat:0' && t.pickable)
				);
			await start('inspection');
			await move(932, 657);
			await rest(28);
			await aim(joint, 42);
			await rest(18);
			await click();
			await rest(48);
			assert.equal(await joint.getAttribute('aria-pressed'), 'true');
			assert(!(await target()));
			await move(344, 505, 62);
			await drag(925, 439, 120);
			const hit = await target();
			console.log(hit);
			assert(hit);
			await move(hit.x, hit.y, 39);
			await rest(43);
			await click();
			await move(925, 439, 39);
			assert.equal(await joint.getAttribute('aria-pressed'), 'false');
			await drag(344, 505, 103);
			await rest(24);
			done('inspection');
		},
		light: () => pass('light', 0, 287),
		dark: () => pass('dark', 216, 503),
		devices: async () => {
			for (const [size, , w, h] of screens) {
				await open('keyboard', w, h);
				await sleep(900);
				await still('device-' + size, undefined, tmp);
				console.log(size);
			}
		},
		frosted: () => pass('frosted', 0, 335, true),
		glass: () => pass('glass', 0, 335, true)
	};
}
