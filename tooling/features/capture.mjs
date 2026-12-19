// Run from the repository root against the static website preview.
import { chromium } from 'playwright';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import sharp from 'sharp';
const tmp = '.artifacts/features-03',
	out = process.env.FEATURE_OUTPUT || 'apps/website/static/assets/features';
const url = process.env.FEATURE_URL || 'http://127.0.0.1:4175';

const paths = {
	desk: 'consumer',
	tool: 'workbench/zyklop-speed',
	watch: 'exclusive/chronograph',
	car: 'playground/brick-police-maxi',
	set: 'workbench/kraftform-kompakt',
	hall: 'industrial',
	controller: 'industrial/wurm-fkl003',
	station: 'industrial/item-workstation'
};
for (const dir of [out, tmp]) fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
	channel: process.env.FEATURE_BROWSER || 'chrome',
	args: ['--enable-unsafe-webgpu', '--disable-background-timer-throttling']
});
let page, cdp, id, n, dir, clip, point;
const evaluate = (fn, arg) => page.evaluate(fn, arg);
const sleep = (ms) => page.waitForTimeout(ms);
async function stable() {
	await evaluate(() => document.fonts.ready);
	await evaluate(() => window.__stageVisualTest.settle(16));
	await sleep(600);
}
async function open(key, width = 1440, height = 900, options = {}, surface) {
	await page?.close();
	page = await browser.newPage({
		viewport: { width, height },
		deviceScaleFactor: 1,
		colorScheme: 'light',
		...options
	});
	page.setDefaultTimeout(50000);
	cdp = await page.context().newCDPSession(page);
	if (surface) {
		// Local capture fixture. Override just the Exclusive panel surface enum in
		// the built layout module before Svelte constructs the real theme.
		let found = false;
		await page.route('**/_app/immutable/**/*.js', async (route) => {
			if (found) return route.continue();
			const response = await route.fetch(),
				body = await response.text();
			const patched = body.replace(
				/(#01130d[\s\S]{1,700}?surface:[`'"])glass(?=[`'"],refraction:20)/,
				(_, before) => {
					found = true;
					return before + surface;
				}
			);
			await route.fulfill({ response, body: patched });
		});
		await page.goto(url + '/showcase/' + paths[key] + '/?stage-test=1');
		await page.waitForSelector('.stage[data-stage-state=enhanced]');
		assert(found, 'Check Exclusive theme fixture');
	} else await page.goto(url + '/showcase/' + paths[key] + '/?stage-test=1');
	clip = { x: 0, y: 0, width, height };
	point = null;
	if (options.javaScriptEnabled === false) return;
	await page.waitForSelector('.stage[data-stage-state=enhanced]');
	if (['desk', 'hall'].includes(key))
		await page.waitForSelector('[data-spatial-hero][data-ready=true]');
	else
		await page.waitForFunction(
			() => window.__stageVisualTest?.getCatalogPresentation()?.representations.hero === 'high'
		);
	await stable();
}
// One real app frame at a time. Keep native timers, networking and GPU
// submission alive while the compositor sends the previous frame to disk.
async function start(name, rect) {
	id = name;
	n = 0;
	dir = tmp + '/' + id;
	fs.mkdirSync(dir, { recursive: true });
	if (rect) clip = rect;
	await evaluate(() => {
		const raf = requestAnimationFrame.bind(window),
			cancel = cancelAnimationFrame.bind(window);
		const q = new Map();
		let seq = -1,
			time = performance.now();
		window.requestAnimationFrame = (cb) => {
			q.set(seq, cb);
			return seq--;
		};
		window.cancelAnimationFrame = (h) => (h < 0 ? q.delete(h) : cancel(h));
		performance.now = () => time;
		window.advance = () =>
			new Promise((resolve) =>
				raf(() => {
					time += 1000 / 30;
					for (const [h, cb] of [...q]) if (q.delete(h)) cb(time);
					raf(() => resolve());
				})
			);
	});
	await tick(3, false);
}
const pointer = Buffer.from(
	'<svg xmlns="http://www.w3.org/2000/svg" width="25" height="34"><path fill="#101819" stroke="white" stroke-width="2" stroke-linejoin="round" d="M2 2L22 20L13 20L18 30L13 32L8 21L2 27Z"/></svg>'
);
async function frame() {
	const { data } = await cdp.send('Page.captureScreenshot', {
		format: 'jpeg',
		quality: 96,
		fromSurface: true,
		captureBeyondViewport: false,
		clip: { ...clip, y: clip.y + (await evaluate(() => scrollY)), scale: 1 }
	});
	let buf = Buffer.from(data, 'base64');
	if (n % 12 === 0)
		assert(
			(
				await sharp(buf)
					.resize(48)
					.png()
					.toBuffer()
					.then((b) => sharp(b).stats())
			).channels[0].stdev > 4,
			'Blank frame ' + n
		);
	if (point && point.x >= clip.x && point.y >= clip.y)
		buf = await sharp(buf)
			.composite([
				{
					input: pointer,
					left: Math.round(point.x - clip.x) - 2,
					top: Math.round(point.y - clip.y) - 2
				}
			])
			.jpeg({ quality: 96, chromaSubsampling: '4:4:4' })
			.toBuffer();
	fs.writeFileSync(dir + '/' + String(n++).padStart(4, '0') + '.jpg', buf);
}
async function tick(count = 1, record = true) {
	for (let i = 0; i < count; i++) {
		await evaluate(() => window.advance());
		if (record) await frame();
	}
}
async function until(fn, limit = 120, record = true) {
	for (let i = 0; i < limit; i++) {
		if (await evaluate(fn)) return;
		await tick(1, record);
	}
	throw Error(id + ' did not reach ' + String(fn));
}
async function move(x, y, frames = 1) {
	const from = point || { x, y };
	for (let i = 1; i <= frames; i++) {
		const a = 0.5 - 0.5 * Math.cos((Math.PI * i) / frames);
		const X = from.x + (x - from.x) * a,
			Y = from.y + (y - from.y) * a;
		await page.mouse.move(X, Y);
		point = { x: X, y: Y };
		await tick();
	}
}
async function click() {
	await page.mouse.down();
	await tick(2);
	await page.mouse.up();
}
const box = async (locator) => {
	const b = await locator.boundingBox();
	assert(b);
	return [b.x + b.width / 2, b.y + b.height / 2];
};
async function aim(locator, frames = 18) {
	await move(...(await box(locator)), frames);
}
async function still(name, rect = clip) {
	const shot = await cdp.send('Page.captureScreenshot', {
		format: 'png',
		clip: { ...rect, y: rect.y + (await evaluate(() => scrollY)), scale: 1 },
		fromSurface: true,
		captureBeyondViewport: false
	});
	await sharp(Buffer.from(shot.data, 'base64'))
		.webp({ quality: 91 })
		.toFile(out + '/' + name + '.webp');
}
function binary(tool) {
	const file = tmp + '/node_modules/@' + tool + '-installer/win32-x64/' + tool + '.exe';
	return fs.existsSync(file) ? file : tool;
}
function run(cmd, args) {
	const result = spawnSync(binary(cmd), args, { encoding: 'utf8' });
	if (result.status !== 0) throw Error(result.stderr || String(result.error));
	return result.stdout;
}
async function finish(poster) {
	// Validate a new take before replacing either published file.
	const output = dir + '/take.mp4';
	run('ffmpeg', [
		'-hide_banner',
		'-loglevel',
		'error',
		'-y',
		'-framerate',
		'30',
		'-i',
		dir + '/%04d.jpg',
		'-frames:v',
		String(n),
		'-an',
		'-vcodec',
		'libx264',
		'-threads',
		'4',
		'-preset',
		'fast',
		'-crf',
		'20',
		'-pix_fmt',
		'yuv420p',
		'-movflags',
		'+faststart',
		output
	]);
	const info = JSON.parse(
		run('ffprobe', [
			'-v',
			'error',
			'-show_entries',
			'stream=codec_type,width,height,avg_frame_rate,nb_frames,duration',
			'-of',
			'json',
			output
		])
	);
	assert.equal(info.streams.length, 1);
	assert.equal(info.streams[0].codec_type, 'video');
	assert.equal(info.streams[0].width, clip.width);
	assert.equal(info.streams[0].height, clip.height);
	assert(poster >= 0 && poster < n);
	assert.equal(info.streams[0].avg_frame_rate, '30/1');
	assert.equal(Number(info.streams[0].nb_frames), n);
	const raw = (i) => dir + '/' + String(i).padStart(4, '0') + '.jpg';
	await sharp(raw(poster))
		.webp({ quality: 90 })
		.toFile(dir + '/poster.webp');
	fs.copyFileSync(output, out + '/' + id + '.mp4');
	fs.copyFileSync(dir + '/poster.webp', out + '/' + id + '.webp');
	const layers = [];
	let h = Math.round((320 * clip.height) / clip.width);
	for (let i = 0; i < 12; i++) {
		let input = await sharp(raw(Math.round(((n - 1) * i) / 11)))
			.resize(320, h)
			.toBuffer();
		layers.push({ input, left: (i % 3) * 320, top: Math.floor(i / 3) * h });
	}
	await sharp({ create: { width: 960, height: h * 4, channels: 3, background: 'white' } })
		.composite(layers)
		.toFile(tmp + '/' + id + '.jpg');
	console.log(id, info.streams, fs.statSync(output).size);
}
const locationOf = (slug) =>
	evaluate(
		(s) => window.__stageVisualTest.getDetailPose().anchors.find((a) => a.id === s).scrollY,
		slug
	);
const scroll = (y) => evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
async function anchor(slug) {
	await scroll(await locationOf(slug));
	await sleep(600);
	await stable();
}
async function glide(y, frames) {
	const from = await evaluate(() => scrollY);
	for (let i = 1; i <= frames; i++) {
		await scroll(from + (y - from) * (0.5 - 0.5 * Math.cos((Math.PI * i) / frames)));
		await tick();
	}
}
const slider = () => page.locator('#assembly-instructions-step');
async function build(width = 1916, height = 908) {
	await open('car', width, height);
	await anchor('assembly-instructions');
}
const scenes = {
	'room-flight': async () => {
		await open('desk');
		const hit = page.locator('[data-hero-link][href*="m750"]');
		const [x, y] = await box(hit);
		await start('room-flight', { x: 0, y: 100, width: 1440, height: 716 });
		await move(1120, 440);
		await tick(20);
		await move(x, y + 25, 42);
		await tick(33);
		assert.equal(
			await evaluate(() => window.__stageVisualTest.getVisibilityStats().hero.hovered),
			2
		);
		const poster = n - 1;
		await click();
		const moving = () => !!document.querySelector('[data-environment-flight]');
		const settled = () =>
			!document.querySelector('[data-catalog-transition],[data-environment-flight]');
		await until(moving, 150, false);
		await until(() => window.__stageVisualTest.getSpatialCapture()?.progress > 0, 100, false);
		await until(settled);
		assert(page.url().includes('logitech-m750'));
		await tick(74);
		await evaluate(() => history.back());
		await until(moving, 150, false);
		await until(() => window.__stageVisualTest.getSpatialCapture()?.progress > 0, 100, false);
		await until(settled);
		await move(1120, 440, 36);
		await tick(27);
		assert(await hit.count());
		await finish(poster);
	},
	'adaptive-minimap': async () => {
		await open('tool', 1440, 1000);
		await start('adaptive-minimap', { x: 0, y: 0, width: 1440, height: 820 });
		await move(576, 470);
		await tick(8);
		await move(279, 300, 25);
		await page.keyboard.down('Control');
		for (let i = 0; i < 15; i++) {
			await page.mouse.wheel(0, -120);
			await tick(2);
		}
		await page.keyboard.up('Control');
		await tick(22);
		const map = await evaluate(() => window.__stageVisualTest.getMinimapRect());
		console.log(
			'zoom',
			map,
			await evaluate(() => window.__stageVisualTest.getState().minimapFocus)
		);
		assert(map.width > 140);
		const poster = n - 1;
		await tick(15);
		await move(map.x + map.width / 2, map.y + map.height / 2, 27);
		await tick(12);
		await click();
		await tick(27);
		await move(576, 470, 25);
		await tick(14);
		assert(await evaluate(() => window.__stageVisualTest.getState().minimapFocus < 0.01));
		await finish(poster);
	},
	'material-surfaces': async () => {
		const rects = [];
		for (const surface of ['glass', 'frosted']) {
			await open('watch', 1440, 900, {}, surface);
			await page.mouse.move(470, 355);
			await page.mouse.down({ button: 'right' });
			await page.mouse.move(940, 355, { steps: 10 });
			await page.mouse.up({ button: 'right' });
			await page.mouse.move(10, 740);
			await stable();
			const box = await page
				.locator('[data-spatial-element-hero-panel-content]')
				.first()
				.boundingBox();
			rects.push(box);
			console.log('material', surface, box);
			await still(surface, { x: 664, y: 84, width: 760, height: 570 });
		}
		assert.deepEqual(rects[0], rects[1]);
	},
	'part-history': async () => {
		await build(1640, 980);
		await slider().fill('22');
		await stable();
		const door = await evaluate(() =>
			window.__stageVisualTest
				.getInspection()
				.targets.find((t) => t.itemId === '92262.dat:272' && t.pickable)
		);
		console.log(door?.x, door?.y);
		assert(door);
		await start('part-history', { x: 573, y: 285, width: 896, height: 556 });
		await move(700, 720);
		await tick(12);
		await move(door.x, door.y, 31);
		await sleep(600);
		await tick(20);
		assert.match(await page.getByRole('tooltip').textContent(), /Door.*Step 19/);
		const poster = n - 1;
		await tick(28);
		await click();
		await tick(15);
		assert.equal(await slider().inputValue(), '19');
		assert.equal(
			await page.locator('[data-build-part="92262.dat:272"]').getAttribute('aria-pressed'),
			'true'
		);
		await move(700, 720, 24);
		await tick(31);
		await slider().evaluate((e) => e.focus({ preventScroll: true }));
		for (let i = 0; i < 3; i++) {
			await page.keyboard.press('ArrowRight');
			await tick(13);
		}
		await slider().evaluate((e) => e.blur());
		await tick(19);
		assert.equal(await slider().inputValue(), '22');
		await finish(poster);
	},
	'build-return': async () => {
		await build();
		const y = await locationOf('assembly-instructions'),
			list = await locationOf('parts-list');
		await start('build-return', { x: 0, y: 152, width: 1916, height: 740 });
		await move(501, 785);
		await tick(10);
		await aim(page.getByRole('button', { name: 'Start interactive build' }));
		await click();
		await tick(18);
		const b = await slider().boundingBox();
		await move(b.x + b.width * 0.5, b.y + b.height / 2, 24);
		await click();
		await tick(15);
		if ((await slider().inputValue()) === '23') await page.keyboard.press('ArrowLeft');
		assert.equal(await slider().inputValue(), '22');
		await move(501, 785, 18);
		await tick(13);
		const poster = n - 1;
		await glide(list, 35);
		await tick(27);
		await glide(y, 35);
		await tick(29);
		assert.equal(await slider().inputValue(), '22');
		await finish(poster);
	},
	'guided-build': async () => {
		await build(1640, 980);
		await slider().fill('18');
		await stable();
		await start('guided-build', { x: 0, y: 170, width: 1640, height: 800 });
		await move(1320, 820);
		await tick(8);
		await aim(page.getByRole('button', { name: 'Next building step' }));
		await click();
		await tick(21);
		await aim(page.locator('[data-build-part="92262.dat:272"]'), 30);
		await click();
		await tick(22);
		const poster = n - 1;
		assert.equal(
			await page.locator('[data-build-part="92262.dat:272"]').getAttribute('aria-pressed'),
			'true'
		);
		await aim(slider(), 25);
		await click();
		await tick(25);
		assert(Number(await slider().inputValue()) >= 22);
		await move(1320, 820, 18);
		await tick(14);
		await finish(poster);
	},
	'comparison-rail': async () => {
		await open('hall', 1440, 960);
		const root = page.locator('#example-products');
		const selected = root.locator('.controls button[aria-pressed=true]');
		await selected.waitFor();
		await sleep(600);
		await root.evaluate((e) =>
			window.scrollBy({
				top: e.getBoundingClientRect().top + (e.offsetHeight - innerHeight) / 2,
				behavior: 'instant'
			})
		);
		await stable();
		await sleep(900);
		await selected.evaluate((e) => e.focus({ preventScroll: true }));
		const rect = await root.boundingBox();
		console.log(rect);
		const y = Math.max(0, Math.floor(rect.y));
		await start('comparison-rail', {
			x: 0,
			y,
			width: 1440,
			height: Math.floor(Math.min(960 - y, rect.height) / 2) * 2
		});
		await tick(16);
		await page.keyboard.press('ArrowRight');
		await tick(42);
		assert.equal(
			await root.locator('.carousel-spatial-element.selected').getAttribute('data-carousel-item'),
			'item-workstation'
		);
		const poster = n - 1;
		await tick(47);
		await page.keyboard.press('ArrowLeft');
		await tick(66);
		assert.equal(
			await root.locator('.carousel-spatial-element.selected').getAttribute('data-carousel-item'),
			'item-shelving'
		);
		await finish(poster);
	},
	'linked-inventory': async () => {
		await open('set', 1440, 960);
		await anchor('set-contents');
		await page.locator('#set-contents input[type=search]').first().fill('Zyklop Speed ratchet');
		await evaluate(() => document.activeElement.blur());
		await stable();
		const row = page.locator('[data-inspection-item="ratchet"]').first();
		const hit = await evaluate(() =>
			window.__stageVisualTest
				.getInspection()
				.targets.find((t) => t.itemId === 'ratchet' && t.pickable)
		);
		assert(hit);
		await start('linked-inventory', { x: 0, y: 208, width: 1440, height: 660 });
		await move(850, 790);
		await tick(7);
		await move(hit.x, hit.y, 23);
		await tick(24);
		await aim(row, 32);
		await tick(20);
		await click();
		await move(850, 790, 26);
		await tick(20);
		const poster = n - 1;
		await aim(row);
		await click();
		await move(850, 790, 19);
		await tick(12);
		await finish(poster);
	},
	'guided-features': async () => {
		await open('tool', 1440, 960);
		await anchor('zyklop-kugelarretierung');
		await start('guided-features', { x: 0, y: 145, width: 1440, height: 762 });
		await tick(22);
		await glide(await locationOf('zyklop-schnelldreher'), 48);
		await tick(34);
		await glide(await locationOf('zyklop-kugelarretierung'), 48);
		await tick(20);
		await finish(17);
	},
	connections: async () => {
		await open('controller', 1440, 960);
		await anchor('connections');
		const bus = page.locator('[data-inspection-item="bus"]').first();
		console.log(await bus.innerText());
		await bus.click();
		await page.mouse.move(10, 730);
		await stable();
		assert(
			await evaluate(() => window.__stageVisualTest.getInspection().targets.some((t) => t.tinted))
		);
		await still('connections', { x: 0, y: 228, width: 1440, height: 642 });
	},
	'part-outlines': async () => {
		await open('station', 1440, 960);
		await anchor('components');
		await page.locator('#components input[type=search]').first().fill('Drawer unit');
		await evaluate(() => document.activeElement.blur());
		await stable();
		const rect = { x: 170, y: 324, width: 650, height: 560 };
		await still('drawer', rect);
		await page.locator('[data-inspection-item="drawer"]').first().click();
		await page.mouse.move(10, 730);
		await stable();
		assert(
			await evaluate(() => window.__stageVisualTest.getInspection().targets.some((t) => t.tinted))
		);
		await still('drawer-selected', rect);
	},
	'accessible-baseline': async () => {
		for (const javaScriptEnabled of [true, false]) {
			await open('station', 1440, 900, { javaScriptEnabled });
			if (javaScriptEnabled) await anchor('assembly-instructions');
			else {
				await page
					.locator('.guide a[download]')
					.first()
					.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
				await sleep(1000);
			}
			assert(await page.locator('.guide a[download]').first().isVisible());
			await still(javaScriptEnabled ? 'enabled' : 'fallback');
		}
	},
	'adaptive-layout': async () => {
		await open('station', 390, 844);
		await still('portrait');
		await open('station', 2754, 980);
		await still('wide');
	},
	'adaptive-minimap-states': async () => {
		await open('tool', 1440, 1000);
		await still('rail', { x: 0, y: 100, width: 190, height: 190 });
		await anchor('zyklop-kugelarretierung');
		await still('header', { x: 0, y: 0, width: 96, height: 84 });
		await anchor('overview');
		await page.mouse.move(279, 300);
		await page.keyboard.down('Control');
		for (let i = 0; i < 15; i++) {
			await page.mouse.wheel(0, -120);
			await sleep(68);
		}
		await page.keyboard.up('Control');
		await stable();
		const r = await evaluate(() => window.__stageVisualTest.getMinimapRect());
		console.log(r);
		assert(r.width > 140);
		await still('zoom', {
			x: 0,
			y: 0,
			width: Math.ceil(r.x + r.width + 16),
			height: Math.ceil(r.y + r.height + 16)
		});
	},
	navigation: async () => {
		await open('watch');
		await still('foundations', { x: 100, y: 140, width: 810, height: 540 });
		await open('desk');
		await still('content-pages', { x: 415, y: 185, width: 606, height: 404 });
		await open('car');
		await still('detail-pages', { x: 115, y: 159, width: 828, height: 552 });
	}
};
try {
	for (const scenario of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(scenes)) {
		console.log('Starting', scenario);
		if (!Object.hasOwn(scenes, scenario)) throw Error('Unknown scenario ' + scenario);
		try {
			await scenes[scenario]();
		} catch (e) {
			console.error(scenario, e);
			process.exitCode = 1;
			if (page && !page.isClosed())
				await page
					.screenshot({ path: tmp + '/' + scenario + '-error.png', timeout: 5000 })
					.catch(() => {});
		}
	}
} finally {
	await browser.close();
}
