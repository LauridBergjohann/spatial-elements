import { encodeLoop } from './loop.mjs';
import { device, touches } from './inputs.mjs';
// Run from the repository root against the static website preview.
import { chromium } from 'playwright';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { Matrix4, Vector3 } from 'three';
const overview = process.argv[2] === '--overview';
const tmp = overview ? '.artifacts/features-11' : '.artifacts/features-03',
	out = process.env.FEATURE_OUTPUT || 'apps/website/static/assets/features';
const url = process.env.FEATURE_URL || 'http://127.0.0.1:4175';

const paths = {
	grid: '',
	bench: 'workbench',
	terminal: 'industrial/wurm-fkp003',
	keyboard: 'consumer/logitech-ergo-k860',
	keys: 'workbench/winkelschluessel',
	desk: 'consumer',
	tool: 'workbench/zyklop-speed',
	exclusive: 'exclusive',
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
let page, cdp, id, n, dir, clip, point, annotation;
function label(text, x, y, width, symbol = '') {
	annotation =
		'<g transform="translate(' +
		x +
		' ' +
		y +
		')"><rect width="' +
		width +
		'" height="52" rx="14" fill="#10232e" fill-opacity=".92"/><text x="' +
		(symbol ? 57 : 19) +
		'" y="34" fill="white" font-family="Arial" font-weight="600" font-size="23">' +
		text +
		'</text>' +
		symbol +
		'</g>';
}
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
	if (options.colorScheme)
		await page.addInitScript(
			(scheme) => localStorage.setItem('spatial-elements-theme', scheme),
			options.colorScheme
		);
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
		await page.goto(url + '/showcase/' + (paths[key] ? paths[key] + '/' : '') + '?stage-test=1');
		await page.waitForSelector('.stage[data-stage-state=enhanced]');
		assert(found, 'Check Exclusive theme fixture');
	} else
		await page.goto(url + '/showcase/' + (paths[key] ? paths[key] + '/' : '') + '?stage-test=1');
	clip = { x: 0, y: 0, width, height };
	point = null;
	annotation = null;
	if (options.javaScriptEnabled === false) return;
	await page.waitForSelector('.stage[data-stage-state=enhanced]');
	if (key === 'grid') await page.waitForSelector('.spatial-scene-card');
	else if (['desk', 'hall', 'exclusive', 'bench'].includes(key))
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
	// Subpage demos can crop individual controls. Overview shots keep the
	// whole page except for the explicit high-DPI material close-up.
	if (rect && (!overview || rect.scale)) clip = rect;
	await evaluate(
		(cursor) => {
			if (cursor) {
				const image = document.createElement('img');
				image.src = cursor;
				image.style.cssText =
					'position:fixed;left:0;top:0;pointer-events:none;z-index:2147483647;visibility:hidden';
				document.body.appendChild(image);
				addEventListener(
					'pointermove',
					(e) => {
						if (e.pointerType !== 'mouse') return;
						image.style.transform =
							'translate(' + (e.clientX - 2) + 'px,' + (e.clientY - 2) + 'px)';
						image.style.visibility = 'visible';
					},
					true
				);
			}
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
		},
		overview ? 'data:image/svg+xml;base64,' + pointer.toString('base64') : null
	);
	await tick(3, false);
}
const pointer = Buffer.from(
	'<svg xmlns="http://www.w3.org/2000/svg" width="25" height="34"><path fill="#101819" stroke="white" stroke-width="2" stroke-linejoin="round" d="M2 2L22 20L13 20L18 30L13 32L8 21L2 27Z"/></svg>'
);
async function frame() {
	const { data } = await cdp.send('Page.captureScreenshot', {
		format: 'jpeg',
		quality: 96,
		optimizeForSpeed: overview,
		fromSurface: true,
		captureBeyondViewport: false,
		clip:
			overview &&
			!clip.x &&
			!clip.y &&
			clip.width === page.viewportSize().width &&
			clip.height === page.viewportSize().height
				? undefined
				: { ...clip, y: clip.y + (await evaluate(() => scrollY)), scale: clip.scale ?? 1 }
	});
	let buf = Buffer.from(data, 'base64');
	if (n % (overview ? 60 : 12) === 0)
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
	if (!overview && point && point.x >= clip.x && point.y >= clip.y)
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
	if (annotation)
		buf = await sharp(buf)
			.composite([
				{
					input: Buffer.from(
						'<svg xmlns="http://www.w3.org/2000/svg" width="' +
							clip.width +
							'" height="' +
							clip.height +
							'">' +
							annotation +
							'</svg>'
					)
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
async function still(name, rect = clip, destination = out) {
	const shot = await cdp.send('Page.captureScreenshot', {
		format: 'png',
		clip: { ...rect, y: rect.y + (await evaluate(() => scrollY)), scale: 1 },
		fromSurface: true,
		captureBeyondViewport: false
	});
	await sharp(Buffer.from(shot.data, 'base64'))
		.webp({ quality: 91 })
		.toFile(destination + '/' + name + '.webp');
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
async function finish(poster, cuts = []) {
	if (overview) {
		fs.writeFileSync(dir + '/take.json', JSON.stringify({ frames: n, cuts }));
		console.log(id, n, cuts);
		return;
	}
	// Validate a new take before replacing either published file.
	const output = dir + '/take.mp4';
	const count = await encodeLoop(run, dir, id, n, cuts);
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
	assert.equal(Number(info.streams[0].nb_frames), count);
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
function guide(type, t, dir) {
	annotation =
		'<g transform="translate(24 ' +
		(clip.height - 266) +
		') scale(1.12)">' +
		device(type, t, dir) +
		'</g>';
}
async function wheelZoom(type) {
	await open('tool', 1440, overview ? 810 : 1000);
	await start(type, { x: 0, y: 0, width: 1440, height: 820 });
	await page.mouse.move(279, 300);
	point = { x: 279, y: 300 };
	guide(type, 0, 0);
	await tick(18);
	const track = type === 'trackpad';
	if (!track) await page.keyboard.down('Control');
	for (const dir of [1, -1]) {
		const count = track ? 54 : 15;
		for (let i = 0; i < count; i++) {
			const fraction = (i + 1) / count;
			guide(type, dir === 1 ? fraction : 1 - fraction, dir);
			// A precision pinch carries the Ctrl modifier without a physical keydown.
			if (track)
				await cdp.send('Input.dispatchMouseEvent', {
					type: 'mouseWheel',
					x: 279,
					y: 300,
					modifiers: 2,
					deltaX: 0,
					deltaY: -dir * 3.5
				});
			else await page.mouse.wheel(0, -dir * 120);
			await tick(track ? 1 : 3);
		}
		guide(type, dir === 1 ? 1 : 0, 0);
		await tick(28);
		const focus = await evaluate(() => window.__stageVisualTest.getState().minimapFocus);
		console.log(type, dir, focus);
		assert(
			dir === 1 ? focus > 0.4 : focus < 0.01,
			'Zoom should reach the close-up and return to the overview'
		);
	}
	if (!track) await page.keyboard.up('Control');
	await finish(52);
}
const demos = {
	context: async () => {
		await open('hall', 1920, 960);
		const root = page.locator('#example-products');
		await root.evaluate((el) =>
			scrollBy({
				top: el.getBoundingClientRect().top + (el.offsetHeight - innerHeight) / 2,
				behavior: 'instant'
			})
		);
		await stable();
		await sleep(1300);
		const anchor = await root.evaluate((el) => {
			const targets = [...el.querySelectorAll('a.spatial-element-target[href]')].sort(
				(a, b) =>
					Number(a.closest('article').classList.contains('selected')) -
					Number(b.closest('article').classList.contains('selected'))
			);
			for (const a of targets) {
				const r = a.getBoundingClientRect();
				const x = r.x + r.width / 2,
					y = r.y + r.height / 2;
				if (x > 95 && x < 970 && document.elementFromPoint(x, y)?.closest('a') === a)
					return { x, y, href: a.href };
			}
		});

		assert(anchor);
		const { x, y } = anchor;
		const left = Math.max(0, Math.min(400, Math.round(x - 580)));
		const top = Math.max(0, Math.min(370, Math.round(y - 237)));
		await start('context', { x: left, y: top, width: 1040, height: 590 });
		point = { x, y };
		// Browser chrome lives outside the captured page. Illustrate the native menu
		// only after checking that the right click reaches a real product link.
		await page.evaluate(() =>
			document.addEventListener(
				'contextmenu',
				(event) => {
					window.menuLink = event.target.closest('a')?.href;
				},
				{ once: true }
			)
		);
		await page.mouse.click(x, y, { button: 'right' });
		assert.equal(await evaluate(() => window.menuLink), anchor.href);
		annotation =
			'<g transform="translate(' +
			(x - left + 22) +
			' ' +
			(y - top + 20) +
			')"><rect x="4" y="6" width="370" height="190" rx="16" fill="#192b3a" opacity=".18"/><rect width="370" height="190" rx="16" fill="#fff" stroke="#bbc4ce" stroke-width="2"/><rect x="9" y="9" width="352" height="55" rx="8" fill="#e1eff0"/><g font-family="Arial" font-size="26" fill="#14202c"><text x="23" y="46" font-weight="600">Open link in new tab</text><text x="23" y="100">Open link in new window</text><path d="M12 124H358" stroke="#c2cbd0"/><text x="23" y="165">Copy link address</text></g></g>';
		await frame();
		await sharp(dir + '/0000.jpg')
			.webp({ quality: 94 })
			.toFile(out + '/context.webp');
	},
	art: async () => {
		for (const type of ['gestures', 'wheel', 'trackpad', 'controller'])
			fs.writeFileSync(
				out + '/' + type + '.svg',
				'<svg xmlns="http://www.w3.org/2000/svg" width="320" height="210">' +
					device(type) +
					'</svg>'
			);
	},
	trackpad: () => wheelZoom('trackpad'),
	wheel: () => wheelZoom('wheel'),
	journey: async () => {
		await open('grid', 1600, 900);
		await sleep(1800);
		const card = page
			.locator('.spatial-scene-card')
			.filter({ has: page.locator('a[href="/showcase/workbench/"]') });
		const target = await box(
			(await card.count())
				? card.first()
				: page.locator('a[href="/showcase/workbench/"]:visible').last()
		);

		await start('journey');
		const cuts = [];
		const turn = async (x, y, frames) => {
			await page.mouse.down();
			await move(x, y, frames);
			await page.mouse.up();
			await tick(14);
		};
		async function navigate(path, back = false) {
			const from = n;
			if (back) await evaluate(() => history.back());
			else await click();
			await until(
				() =>
					!!document.querySelector(
						'[data-scene-layer=flight],[data-catalog-transition],[data-environment-flight]'
					),
				180,
				false
			);
			await until(
				() =>
					!document.querySelector(
						'[data-scene-layer=flight],[data-catalog-transition],[data-environment-flight]'
					),
				130
			);
			cuts.push(Math.round((from + n) / 2));
			await tick(14);
			console.log(n, page.url());
			assert.equal(new URL(page.url()).pathname, path);
		}
		await move(524, 322);
		await tick(17);
		await move(target[0] - 95, target[1] - 48, 32);
		await move(target[0] + 43, target[1] - 24, 36);
		await tick(13);
		await navigate('/showcase/workbench/');
		await until(
			() => document.querySelector('[data-spatial-hero]')?.dataset.ready === 'true',
			120,
			false
		);
		await tick(20);
		const hit = page.locator('[data-hero-link][href*="kraftform-kompakt/"]');
		const [x, y] = await box(hit);

		await move(965, 370, 31);
		await move(x, y + 98, 41);
		await tick(23);
		console.log(
			'hover',
			await evaluate(() => window.__stageVisualTest.getVisibilityStats().hero.hovered)
		);
		const poster = n - 1;
		await navigate('/showcase/workbench/kraftform-kompakt/');
		await tick(26);
		await move(515, 475, 29);
		await turn(746, 403, 54);
		await move(536, 468, 29);
		cuts.push(n + 9);
		await page.keyboard.down('Control');
		for (let i = 0; i < 18; i++) {
			await page.mouse.wheel(0, -120);
			await tick(2);
		}
		await page.keyboard.up('Control');
		await tick(27);
		const map = await evaluate(() => window.__stageVisualTest.getMinimapRect());
		console.log(map);
		assert(map.width > 120);
		await turn(600, 485, 36);
		await move(map.x + map.width / 2, map.y + map.height / 2, 36);
		await tick(7);
		await click();
		cuts.push(n + 8);
		await tick(40);
		await navigate('/showcase/workbench/', true);
		await tick(24);
		await navigate('/showcase/', true);
		await move(524, 322, 27);
		await tick(20);
		await finish(poster, cuts);
	},
	controller: async () => {
		await open(overview ? 'tool' : 'station', 1440, overview ? 810 : 960);
		// Replace the hardware transport in this isolated recording only. The site
		// creates its real adapter and processes complete driver transactions.
		await page.route('**/_app/immutable/chunks/*.js', async (route) => {
			const response = await route.fetch(),
				body = await response.text();
			if (!body.includes('as _3Dconnexion')) return route.fulfill({ response });
			await route.fulfill({
				response,
				body: 'export default class CaptureDevice { constructor(c){window.driver=c} connect(){window.driver.onConnect();return 1} create3dmouse(){window.driver.on3dmouseCreated()} async update3dcontroller(){} delete3dmouse(){} close(){} }'
			});
		});
		await page.locator('button[aria-label*="connect spacemouse" i]').first().click();
		await page.waitForFunction(() => window.driver?.getViewMatrix(), undefined, { timeout: 10000 });
		await sleep(3800);
		await page.mouse.move(10, overview ? 788 : 875);
		await stable();
		const [startMatrix, pivot] = await evaluate(() => [
			window.driver.getViewMatrix(),
			window.driver.getViewTarget()
		]);
		const camera = new Matrix4().fromArray(startMatrix),
			origin = new Vector3().fromArray(pivot);
		await start('controller', { x: 0, y: 96, width: 966, height: 610 });
		await evaluate(() => window.driver.onStartMotion());
		for (let i = 0; i < 210; i++) {
			const phase = (i / 210) * 2 * Math.PI;
			const amount = (1 - Math.cos(phase)) / 2;
			const pose = camera.clone();
			const target = origin
				.clone()
				.addScaledVector(new Vector3(0, 1, 0), amount * (overview ? 0.003 : 0.09));
			const eye = new Vector3()
				.setFromMatrixPosition(pose)
				.lerp(origin, 0.59 * amount)
				.add(target.clone().sub(origin));
			pose.setPosition(eye);
			await evaluate(
				([matrix, focus]) => {
					const d = window.driver;
					d.setTransaction(true);
					d.setViewMatrix(matrix);
					d.setTarget(focus);
					d.setTransaction(false);
				},
				[pose.toArray(), target.toArray()]
			);
			guide('controller', amount, Math.sin(phase));
			await tick();
		}
		await evaluate(() => window.driver.onStopMotion());
		await finish(70);
	},
	cards: async () => {
		await open('hall', 1440, 960);
		await scroll(906);
		await sleep(1000);
		await stable();
		const r = await page.locator('#item-products .spatial-element-card').first().boundingBox();
		assert(Math.abs(r.y - 272) < 6);
		await start('cards', { x: 10, y: 258, width: 712, height: 332 });
		await move(450, 480);
		await tick(10);
		await move(125, 364, 31);
		await tick(15);
		await page.mouse.down();
		await move(255, 412, 45);
		await page.mouse.up();
		await tick(16);
		const poster = n - 1;
		await page.mouse.down();
		await move(125, 364, 45);
		await page.mouse.up();
		await tick(13);
		await move(450, 480, 26);
		await tick(15);
		await finish(poster);
	},
	scenes: async () => {
		await open('grid', 1440, 960);
		await sleep(1300);
		await start('scenes', { x: 12, y: 352, width: 944, height: 360 });
		await move(483, 585);
		await tick(12);
		await move(88, 455, 39);
		await tick(11);
		await page.mouse.down();
		await move(236, 532, 40);
		await page.mouse.up();
		await tick(18);
		const poster = n - 1;
		await page.mouse.down();
		await move(88, 455, 40);
		await page.mouse.up();
		await move(483, 585, 37);
		await tick(16);
		await finish(poster);
	},
	'hero-journey': async () => {
		await open('desk', 1440, 900);
		await sleep(1600);
		const link = page.locator('[data-hero-custom][href="/showcase/playground/"]');
		const [x, y] = await box(link);
		await start('hero-journey', { x: 0, y: 66, width: 1440, height: 834 });
		await move(815, 562);
		await tick(12);
		await move(x, y + 36, 34);
		await tick(22);
		const flight = async () => {
			await until(() => !!document.querySelector('[data-hero-journey]'), 320, false);
			await until(() => !!document.querySelector('[data-hero-journey][data-progress]'), 640, false);
			await until(() => Number(document.querySelector('[data-hero-journey]')?.dataset.progress) >= 0.5);
			const midway = n - 1;
			await until(() => !document.querySelector('[data-hero-journey]'));
			await until(() => !!document.querySelector('[data-spatial-hero][data-ready=true]'));
			return midway;
		};
		await click();
		const poster = await flight();
		assert(page.url().includes('/playground/'));
		await move(1190, 583, 20);
		await tick(46);
		await evaluate(() => history.back());
		await flight();
		await move(815, 562, 30);
		await tick(24);
		await finish(poster);
	},
	hover: async () => {
		await open('desk', 1200, 1000);
		await sleep(1600);
		await start('hover', { x: 0, y: 80, width: 1200, height: 580 });
		await move(110, 354);
		await tick(18);
		await move(592, 411, 51);
		await tick(15);
		await move(1075, 456, 54);
		await tick(12);
		await move(110, 354, 72);
		await tick(18);
		await finish(80);
	},
	tilt: async () => {
		await open('desk', 412, 880, { hasTouch: true });
		await sleep(2400);
		await stable();
		await start('tilt', { x: 0, y: 92, width: 412, height: 484 });
		let peak = 0;
		for (let i = 0; i < 196; i++) {
			const gamma = i < 28 || i > 178 ? 0 : 19 * Math.sin((2 * Math.PI * (i - 28)) / 150);
			await evaluate(
				(gamma) =>
					window.dispatchEvent(
						new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 40, gamma })
					),
				gamma
			);
			label(
				'Simulated tilt',
				95,
				412,
				226,
				'<g transform="rotate(' +
					gamma +
					' 28 26)"><rect x="18" y="9" width="21" height="34" rx="4" fill="none" stroke="#7ee8ca" stroke-width="3"/><circle cx="28" cy="38" r="1.7" fill="#7ee8ca"/></g>'
			);
			await tick();
			if (i % 5 === 0)
				peak = Math.max(
					peak,
					Math.abs(
						await evaluate(() => window.__stageVisualTest.getVisibilityStats().hero.motion[0])
					)
				);
		}
		console.log('tilt motion', peak);
		assert(peak > 0.1);
		await finish(68);
	},
	gestures: async () => {
		await open('tool', 1440, overview ? 810 : 1000, { hasTouch: true });
		await start('gestures', { x: 0, y: 0, width: 1440, height: 820 });
		async function touch(type, x, y, r) {
			const pts =
				type === 'touchEnd'
					? []
					: [
							{ id: 1, x: x - r, y: y + r * 0.6 },
							{ id: 2, x: x + r, y: y - r * 0.6 }
						];
			await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
			annotation = touches(pts);
			await tick();
		}
		const ease = (t) => 0.5 - 0.5 * Math.cos(t * Math.PI);
		await tick(16);
		await touch('touchStart', 298, 308, 72);
		await tick(8);
		for (let i = 1; i <= 38; i++) {
			const t = ease(i / 38);
			await touch('touchMove', 298 + 50 * t, 308 + 45 * t, 72 + 154 * t);
		}
		await tick(15);
		const poster = n - 1;
		for (let i = 1; i <= 40; i++) {
			const t = ease(i / 40);
			await touch('touchMove', 348 + 210 * t, 353 + 135 * t, 226);
		}
		await tick(20);
		await touch('touchEnd');
		await tick(16);
		const map = await evaluate(() => window.__stageVisualTest.getMinimapRect());
		console.log(map);
		assert(map.width > 120);
		const x = map.x + map.width / 2,
			y = map.y + map.height / 2;
		annotation = touches([{ x, y }]);
		await tick(6);
		await page.touchscreen.tap(x, y);
		annotation = null;
		await tick(40);
		await finish(poster);
	},
	'rail-switch': async () => {
		await open('tool', 1440, 1000);
		await start('rail-switch', { x: 0, y: 94, width: 1440, height: 608 });
		await move(190, 380);
		await tick(15);
		let poster;
		for (const target of [
			'Ratchet in use',
			'Wera Zyklop Speed product demonstration',
			'Interactive 3D view'
		]) {
			const button = page.getByRole('button', { name: target, exact: true }).first();
			await aim(button, 19);
			await tick(6);
			await click();
			if (target.startsWith('Wera')) {
				// Skip the embedded player's blank loading frames. Record only once
				// the product preview has replaced the empty video surface.
				let ready = false;
				for (let i = 0; i < 120 && !ready; i++) {
					await tick();
					const sample = await sharp(dir + '/' + String(--n).padStart(4, '0') + '.jpg')
						.extract({ left: 320, top: 150, width: 280, height: 300 })
						.resize(40)
						.raw()
						.toBuffer();
					ready =
						sample.some((value) => value > 160) &&
						sample.some((value) => value < 60) &&
						sample.filter((value) => value > 40).length > sample.length / 3;
				}
				assert(ready, 'Video preview did not load');
			}
			if (target === 'Interactive 3D view') {
				// Cut back to the opening 3D shot on the click. Keep the pointer
				// on the selected thumbnail across the edit, then move it away.
				await tick(4, false);
				assert.equal(await button.getAttribute('aria-pressed'), 'true');
				const resumeAt = n;
				await open('tool', 1440, 1000);
				await start('rail-switch', { x: 0, y: 94, width: 1440, height: 608 });
				n = resumeAt;
				await aim(page.locator('button.thumb-minimap'), 1);
				await tick(9);
				break;
			}
			await tick(23);
			assert.equal(await button.getAttribute('aria-pressed'), 'true');
			if (!poster) poster = n - 1;
			await tick(target.startsWith('Wera') ? 42 : 13);
		}
		await move(190, 380, 18);
		await tick(20);
		await finish(poster);
	},
	properties: async () => {
		await open('bench', 1440, 960);
		const item = page.locator('[data-carousel-item="tool-check-plus"].selected');
		await item.evaluate((e) => {
			const s = e.closest('section');
			scrollBy({
				top: s.getBoundingClientRect().top + (s.offsetHeight - innerHeight) / 2,
				behavior: 'instant'
			});
		});
		await stable();
		await sleep(1000);
		const quantity = item.locator('input[type=number]');
		const change = async (field, key, expected) => {
			await aim(field, 24);
			await click();
			await page.keyboard.press(key);
			await tick(20);
			assert.equal(await field.inputValue(), expected);
			await evaluate(() => document.activeElement.blur());
		};
		await start('properties', { x: 0, y: 78, width: 1440, height: 796 });
		await move(762, 714);
		await tick(12);
		await change(quantity, 'ArrowUp', '2');
		await aim(item.locator('.spatial-element-target'), 26);
		await tick(10);
		await click();
		await until(() => location.pathname.endsWith('/tool-check-plus/'), 170, false);
		await tick(60);
		const field = page.locator('.demo-order:not(.compact) input:visible').first();
		console.log(page.url(), await field.inputValue());
		assert.equal(await field.inputValue(), '2');
		const poster = n - 1;
		await change(field, 'ArrowDown', '1');
		await move(762, 714, 21);
		await tick(12);
		await evaluate(() => history.back());
		await until(() => location.pathname.endsWith('/workbench/'), 150, false);
		await tick(63);
		assert.equal(await quantity.inputValue(), '1');
		assert((await box(quantity))[1] < 800);
		await finish(poster);
	},
	'part-focus': async () => {
		await build(1640, 980);
		await slider().fill('19');
		await slider().blur();
		await stable();
		const focus = page.locator('button.focus-mode:visible').first();
		const rect = { x: 0, y: 170, width: 1640, height: 800 };
		for (const state of ['on', 'off']) {
			await page.mouse.move(15, 870);
			await stable();
			assert.equal(await focus.getAttribute('aria-pressed'), String(state === 'on'));
			await still('focus-' + state, rect);
			if (state === 'on') await focus.click();
		}
	},
	docking: async () => {
		await open('watch', 1440, 900);
		await start('docking', { x: 0, y: 0, width: 1440, height: 792 });
		await tick(15);
		await glide(525, 53);
		await glide(690, 44);
		await tick(24);
		const poster = n - 1;
		await glide(0, 66);
		await tick(16);
		await finish(poster);
	},
	'watch-map': async () => {
		await open('watch', 1440, 900);
		await page.getByRole('button', { name: 'Fullscreen', exact: true }).first().click();
		await stable();
		await start('watch-map');
		await move(995, 505);
		await tick(13);
		await move(770, 402, 23);
		await page.keyboard.down('Control');
		for (let i = 0; i < 18; i++) {
			await page.mouse.wheel(0, -120);
			await tick(2);
		}
		await page.keyboard.up('Control');
		await tick(18);
		const map = await evaluate(() => window.__stageVisualTest.getMinimapRect());
		assert(map.width > 120);
		const poster = n - 1;
		await page.mouse.down({ button: 'right' });
		await move(596, 337, 28);
		await move(676, 462, 22);
		await page.mouse.up({ button: 'right' });
		await tick(14);
		await move(map.x + map.width * 0.72, map.y + map.height * 0.64, 31);
		await move(map.x + map.width * 0.26, map.y + map.height * 0.3, 22);
		await move(map.x + map.width * 0.51, map.y + map.height * 0.54, 14);
		await click();
		await tick(30);
		await move(995, 505, 26);
		await tick(16);
		// Fullscreen keeps the minimap active even when the camera is back at its starting distance.
		assert((await evaluate(() => window.__stageVisualTest.getMinimapRect())).width > 120);
		await finish(poster);
	},
	scan: async () => {
		await open('exclusive', 1440, 800);
		await sleep(1800);
		await start('scan', { x: 0, y: 210, width: 1440, height: 590 });
		const scan = page.locator('[data-spatial-hero] button.scan');
		const stats = () => evaluate(() => window.__stageVisualTest.getVisibilityStats().hero);
		const before = (await stats()).highlight.starts;
		await move(208, 674);
		await tick(29);
		await aim(scan, 24);
		await tick(16);
		await click();
		await move(208, 674, 17);
		await tick(46);
		assert((await stats()).highlight.starts > before);
		// Hover the real geometry. Tabbing to the hidden proxy while the mouse
		// is parked on another control would demonstrate two input modes at once.
		async function hover(x, y, index) {
			await move(x, y, 36);
			await tick(32);
			const tips = await page.locator('[role="tooltip"]:visible').allTextContents();
			console.log(n, tips, (await stats()).hovered);
			assert.equal(tips.length, 1);
			assert.equal((await stats()).hovered, index);
		}
		await hover(546, 552, 0);
		const poster = n - 1;
		await hover(864, 540, 1);
		await move(720, 750, 18);
		await move(208, 674, 34);
		await tick(26);
		await finish(poster);
	},
	fullscreen: async () => {
		await open('set', 1440, 960);
		await anchor('set-contents');
		const search = page.locator('#set-contents input[type=search]').first();
		await search.fill('Zyklop');
		await evaluate(() => document.activeElement.blur());
		await stable();
		const row = page.locator('[data-inspection-item="ratchet"]:visible').first();
		await start('fullscreen');
		await move(1180, 590);
		await tick(14);
		await aim(row, 22);
		await click();
		await tick(18);
		await aim(page.getByRole('button', { name: 'Fullscreen', exact: true }).last(), 26);
		await tick(10);
		await click();
		await tick(38);
		assert.equal(await page.locator('input[type=search]:visible').last().inputValue(), 'Zyklop');
		const back = page.getByRole('button', { name: 'Detail view', exact: true }).last();
		assert((await box(back))[1] < 130);
		const poster = n - 1;
		await aim(back, 37);
		await tick(13);
		await click();
		await tick(26);
		await move(1180, 590, 26);
		await tick(14);
		assert.equal(await search.inputValue(), 'Zyklop');
		await finish(poster);
	},
	'compact-header': async () => {
		await open('hall', 1440, 960);
		await start('compact-header', { x: 0, y: 0, width: 1440, height: 768 });
		await move(1120, 505);
		await tick(15);
		await glide(745, 60);
		await tick(18);
		const top = page.locator('[data-spatial-hero] button.top');
		const poster = n - 1;
		await aim(top, 34);
		await tick(12);
		// Sample the browser's smooth return on the same clock as the outgoing scroll.
		await evaluate(() => {
			const original = window.scrollTo.bind(window);
			window.scrollTo = (opts) => {
				if (opts.behavior === 'smooth' && opts.top === 0) {
					window.returnRequested = true;
					window.scrollTo = original;
				} else original(opts);
			};
		});
		await click();
		await until(() => window.returnRequested, 8);
		await glide(0, 51);
		await move(1120, 505, 25);
		await tick(12);
		assert.equal(await evaluate(() => scrollY), 0);
		await finish(poster);
	},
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
			await page.mouse.move(940, 473, { steps: 10 });
			await page.mouse.up({ button: 'right' });
			await page.mouse.move(10, 740);
			await stable();
			const box = await page
				.locator('[data-spatial-element-hero-panel-content]')
				.first()
				.boundingBox();
			rects.push(box);
			console.log('material', surface, box);
			await still(surface, { x: 817, y: 344, width: 312, height: 216 });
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
		const row = (key) => page.locator('[data-inspection-item="' + key + '"] button').first();
		const check = async (key) =>
			assert.equal(await row(key).getAttribute('aria-pressed'), 'true', key);
		let offset = 0;
		const take = async (key, slug) => {
			await open(key, 1440, 960);
			await anchor(slug);
			await sleep(1300);
			await start('linked-inventory', { x: 0, y: 222, width: 1440, height: 650 });
			n = offset;
			await move(888, 770);
			await tick(14);
		};
		await take('set', 'set-contents');
		const pointAt = async (itemId, frames) => {
			const target = await page.evaluate((id) =>
				window.__stageVisualTest.getInspection().targets.find((t) => t.itemId === id && t.pickable), itemId);
			assert(target, 'Missing inspection target ' + itemId);
			await move(target.x, target.y, frames);
		};
		await pointAt('ratchet', 25);
		await tick(10);
		await click();
		await tick(24);
		await check('ratchet');
		await aim(row('ratchet'), 30);
		await click();
		await move(888, 770, 18);
		await tick(10);
		assert.equal(await row('ratchet').getAttribute('aria-pressed'), 'false');
		offset = n;
		await take('station', 'components');
		await aim(row('lift'), 24);
		await click();
		await tick(23);
		await check('lift');
		await pointAt('top', 30);
		await tick(10);
		await click();
		await tick(15);
		await check('top');
		await move(888, 770, 18);
		await tick(14);
		const poster = n - 1;
		offset = n;
		await take('terminal', 'connections');
		await aim(row('digital-input'), 26);
		await click();
		await tick(19);
		await check('digital-input');
		await move(458, 504, 25);
		await page.mouse.down();
		await move(532, 565, 28);
		await page.mouse.up();
		await move(888, 770, 18);
		await tick(22);
		await check('digital-input');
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
	'part-outlines': async () => {
		await open('car', 1440, 960);
		await anchor('parts-list');
		const joint = page.locator('[data-inspection-item="63082.dat:0"] button').first();
		const target = () =>
			evaluate(() =>
				window.__stageVisualTest
					.getInspection()
					.targets.find((t) => t.itemId === '63082.dat:0' && t.pickable)
			);
		await start('part-outlines', { x: 0, y: 222, width: 1440, height: 650 });
		await move(850, 740);
		await tick(12);
		await aim(joint, 20);
		await tick(10);
		await click();
		await tick(22);
		assert.equal(await joint.getAttribute('aria-pressed'), 'true');
		assert(!(await target()));
		const turn = async (x, y) => {
			await page.mouse.down();
			await move(x, y, 56);
			await tick(6);
			await page.mouse.up();
			await tick(17);
		};
		await move(280, 544, 26);
		await turn(836, 473);
		const hit = await target();
		console.log(hit);
		assert(hit);
		const poster = n - 1;
		await move(hit.x, hit.y, 25);
		await tick(13);
		await click();
		await move(836, 473, 21);
		await tick(11);
		assert.equal(await joint.getAttribute('aria-pressed'), 'false');
		await turn(280, 544);
		await move(850, 740, 25);
		await tick(16);
		await finish(poster);
	},
	lighting: async () => {
		for (const colorScheme of ['light', 'dark']) {
			await open('station', 1440, 900, { colorScheme });
			await page.waitForSelector('.brand-stage-shell[data-color-scheme=' + colorScheme + ']', {
				timeout: 5000
			});
			await sleep(1300);
			await still('station-' + colorScheme);
		}
	},
	'accessible-baseline': async () => {
		for (const javaScriptEnabled of [true, false]) {
			await open('keys', 1440, 900, { javaScriptEnabled });
			await sleep(1450);
			await still(javaScriptEnabled ? 'enabled' : 'fallback');
		}
	},
	'adaptive-layout': async () => {
		for (const [size, width, height] of [
			['xs', 390, 844],
			['m', 1024, 768],
			['xl', 1650, 1040],
			['3xl', 2400, 1040]
		]) {
			await open('keyboard', width, height);
			await sleep(1000);
			await still('keyboard-' + size);
		}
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
const scenes = overview
	? (await import('./tours.mjs')).tours({
			tmp,
			repeatFrame: () => {
				const path = (i) => dir + '/' + String(i).padStart(4, '0') + '.jpg';
				fs.copyFileSync(path(n - 1), path(n));
				n++;
			},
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
			page: () => page,
			count: () => n,
			demos
		})
	: demos;
const requested = process.argv.slice(overview ? 3 : 2);
try {
	for (const scenario of requested.length ? requested : Object.keys(scenes)) {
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
