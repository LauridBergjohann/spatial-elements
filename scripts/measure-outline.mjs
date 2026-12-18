import { chromium } from 'playwright';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import sharp from 'sharp';

const base = process.env.HERO_URL || 'http://127.0.0.1:4175';
const out = '.artifacts/outline-e/';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
	channel: 'chrome',
	args: [
		'--enable-unsafe-webgpu',
		'--disable-backgrounding-occluded-windows',
		'--disable-renderer-backgrounding'
	]
});
const viewport = { width: 1450, height: 890 };
const states = ['b', 'd', 'e'];
const labels = { b: 'B', d: 'D', e: 'E' };

const scenes = {
	Wera: { slug: 'workbench', target: 1, pose: [0.38, -0.24, 0.72, 0.05, 0.04], mouse: [955, 472] },
	Wera2: { slug: 'workbench', target: 1, pose: [0.23, -0.27, 0.72, 0.05, 0.04], mouse: [975, 450] },
	Police: { slug: 'playground', target: 2, pose: [0, 0, 1, 0, 0], mouse: [725, 565] },
	Industrial: { slug: 'industrial', target: 0, pose: [0, 0, 1, 0, 0], mouse: [475, 370] }
};
const stats = (p) => p.evaluate(() => window.__stageVisualTest.getVisibilityStats().hero);
const delay = (p, ms) => p.waitForTimeout(ms);
async function open(scene, theme, variant, probe, dpr = 1) {
	const p = await browser.newPage({ viewport, deviceScaleFactor: dpr, reducedMotion: 'reduce' });
	p.on('pageerror', (e) => console.error(e.message));
	p.on('console', (m) => {
		if (m.type() === 'error') console.error(m.text().slice(0, 200));
	});
	await p.addInitScript(
		(t) => localStorage.setItem('spatial-elements-theme', t.toLowerCase()),
		theme
	);
	const url =
		base +
		'/showcase/' +
		scene.slug +
		'/?stage-test=1&outline=' +
		variant +
		(probe ? '&outline-probe=1' : '');
	if (process.argv[2] === 'gpu')
		await p.addInitScript(() => {
			const request = GPUAdapter.prototype.requestDevice;
			GPUAdapter.prototype.requestDevice = async function (opts = {}) {
				const requiredFeatures = [
					...new Set([...(opts.requiredFeatures || []), 'timestamp-query'])
				];
				const device = await request.call(this, { ...opts, requiredFeatures });
				window.outlineClock = device;
				return device;
			};
		});
	await p.goto(url);
	await p.waitForSelector('[data-spatial-hero][data-ready=true]', { timeout: 60000 });
	await p.evaluate(() => document.fonts.ready);
	await p.evaluate((pose) => window.__stageVisualTest.setHeroOrbit(...pose), scene.pose);
	await delay(p, 550);
	await p.mouse.move(...scene.mouse);
	await p
		.waitForFunction(
			(t) => {
				const s = window.__stageVisualTest?.getVisibilityStats().hero;
				return (
					s?.ready && !s.entering && s.hovered === t && !s.highlight.active && !s.highlight.pending
				);
			},
			scene.target,
			{ timeout: 16000 }
		)
		.catch(async (e) => {
			console.log(await stats(p));
			await p.screenshot({ path: out + 'error-' + scene.slug + '.png' });
			throw e;
		});
	await delay(p, 950);
	return p;
}
async function capture(key, scene, theme, variant, dpr = 1) {
	const p = await open(scene, theme, variant, true, dpr);
	try {
		const name = out + key + '-' + theme + '-' + labels[variant] + (dpr > 1 ? '-2x' : '');
		const s = await stats(p);
		assert.equal(s.hovered, scene.target);
		assert.deepEqual(s.motion, [0, 0]);
		const box = await p.evaluate(async () => {
			const { buffer, ...box } = await window.__readOutlineProbe();
			const data = new Uint8Array(buffer);
			let str = '';
			for (let offset = 0; offset < data.length; offset += 8192)
				str += String.fromCharCode(...data.subarray(offset, offset + 8192));
			return { ...box, data: btoa(str) };
		});
		const data = Buffer.from(box.data, 'base64');
		delete box.data;
		const cal = Array.from(new Uint32Array(data.buffer, data.byteOffset, 4));
		assert.deepEqual(cal, [0, 55, 109, 255]);
		const mask = Buffer.alloc(viewport.width * viewport.height);
		const checks = Array.from(new Uint32Array(data.buffer, data.byteOffset + 16, 16));
		if (variant === 'e') {
			console.log('curve + direction', checks);
			const weights = checks.map((x) => x & 255);
			for (const [i, value] of [
				0.3,
				0.25,
				0.18,
				0.1,
				0.04,
				0,
				0,
				0,
				...Array(8).fill(0.3)
			].entries())
				assert(Math.abs(weights[i] - (value * 255) / 0.35) < 0.51);
			assert.deepEqual(
				checks.slice(8).map((x) => x >> 8),
				[1, 1, 1, 1, 0, 0, 0, 0]
			);
		}
		const packed = data.subarray(80);
		assert.equal(packed.length, box.width * box.height * 4);
		let max = 0,
			core = 0;
		for (let i = 0; i < packed.length; i += 4) {
			const k = i / 4;
			const gray = packed[i];
			mask[(box.y + Math.floor(k / box.width)) * viewport.width + box.x + (k % box.width)] = gray;
			max = Math.max(max, gray);
			if (packed[i + 2] === 255) {
				core++;
				assert.equal(gray, 0);
			}
		}
		assert(core > 100);
		assert(variant === 'b' ? max === 0 : max > 0 && max <= (variant === 'd' ? 106 : 219));
		console.log(name, box, 'core', core, 'max', max);
		await p.screenshot({ path: name + '.png', scale: 'device' });
		const check = await stats(p);
		assert.equal(check.renderPasses, s.renderPasses, 'scene still animating');
		fs.writeFileSync(name + '.bin', packed);
		await sharp(mask, { raw: { ...viewport, channels: 1 } })
			.toColourspace('b-w')
			.png()
			.toFile(name + '-Maske.png');
		fs.writeFileSync(
			name + '.json',
			JSON.stringify(
				{ dpr, scene, viewport, box, cal, checks, max, core, version: browser.version(), stats: s },
				null,
				2
			)
		);
	} finally {
		await p.close();
	}
}
async function profile() {
	const scene = scenes.Wera;
	const records = [];
	const benchmark = async (p, run, variant) => {
		const result = await p.evaluate(
			async ({ pose, run }) => {
				const ctrl = window.__stageVisualTest;
				const state = () => ctrl.getVisibilityStats().hero;
				const m = { copies: 0, draws: 0, passes: 0, compiles: 0 };
				const undo = [];
				// Separate run. No readback until all measured frames have been submitted.
				const device = window.outlineClock;
				const clock = device?.createQuerySet({ type: 'timestamp', count: 2048 });
				let cursor = 0;
				const boundaries = [],
					passNames = [],
					copies = {};
				const copy = GPUCommandEncoder.prototype.copyTextureToTexture;
				GPUCommandEncoder.prototype.copyTextureToTexture = function (a, b, size) {
					m.copies++;
					if (start) {
						const key = [
							a.texture.format,
							b.texture.format,
							size.width ?? size[0],
							size.height ?? size[1]
						].join('/');
						copies[key] = (copies[key] || 0) + 1;
					}
					return copy.call(this, a, b, size);
				};
				undo.push(() => (GPUCommandEncoder.prototype.copyTextureToTexture = copy));
				for (const [proto, name, key] of [
					[GPUCommandEncoder.prototype, 'beginRenderPass', 'passes'],
					[GPURenderPassEncoder.prototype, 'draw', 'draws'],
					[GPURenderPassEncoder.prototype, 'drawIndexed', 'draws'],
					[GPUDevice.prototype, 'createRenderPipeline', 'compiles'],
					[GPUDevice.prototype, 'createRenderPipelineAsync', 'compiles']
				]) {
					const f = proto[name];
					proto[name] = function (...args) {
						m[key]++;
						if (clock && key === 'passes' && start) {
							if (cursor >= 2048 || args[0].timestampWrites)
								throw Error('unavailable timestamp pair');
							passNames.push(args[0].label || args[0].colorAttachments[0]?.view?.label || '');
							args[0] = {
								...args[0],
								timestampWrites: {
									querySet: clock,
									beginningOfPassWriteIndex: cursor++,
									endOfPassWriteIndex: cursor++
								}
							};
						}
						return f.apply(this, args);
					};
					undo.push(() => (proto[name] = f));
				}
				const frames = [];
				let last, start, before;
				const request = () => new Promise(requestAnimationFrame);
				const count = 64;
				for (let i = -24; i <= count; i++) {
					const now = await request();
					if (i === 0) {
						start = { ...m };
						before = state();
					}
					if (clock && i >= 0) boundaries.push(cursor);
					if (i > 0) frames.push(now - last);
					last = now;
					if (i < count)
						ctrl.setHeroOrbit(
							pose[0] + 0.08 * Math.sin((2 * Math.PI * i) / count),
							...pose.slice(1)
						);
				}
				const after = state();
				undo.forEach((f) => f());
				let timing;
				if (clock) {
					const size = cursor * 8;
					const query = device.createBuffer({
						size,
						usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC
					});
					const read = device.createBuffer({
						size,
						usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ
					});
					const cmd = device.createCommandEncoder();
					cmd.resolveQuerySet(clock, 0, cursor, query, 0);
					cmd.copyBufferToBuffer(query, 0, read, 0, size);
					device.queue.submit([cmd.finish()]);
					await read.mapAsync(GPUMapMode.READ);
					const ticks = new BigUint64Array(read.getMappedRange());
					timing = boundaries.slice(1).map((end, i) => {
						const begin = boundaries[i];
						const durations = [];
						for (let j = begin; j < end; j += 2)
							durations.push(Number(ticks[j + 1] - ticks[j]) / 1e6);
						return {
							passNames: passNames.slice(begin / 2, end / 2),
							durations,
							span: Number(ticks[end - 1] - ticks[begin]) / 1e6
						};
					});
					read.unmap();
					query.destroy();
					read.destroy();
					clock.destroy();
				}
				const n = after.renderPasses - before.renderPasses;
				const sorted = [...frames].sort((a, b) => a - b);
				return {
					run,
					n,
					median: sorted[31],
					p95: sorted[60],
					draws: (m.draws - start.draws) / n,
					passes: (m.passes - start.passes) / n,
					copiesPerFrame: (m.copies - start.copies) / n,
					copies,
					timing,
					compiles: m.compiles - start.compiles,
					outlinePasses: (after.outline.passes - before.outline.passes) / n,
					hover: after.hovered,
					frames
				};
			},
			{ pose: scene.pose, run }
		);
		assert(result.n >= 62, 'incomplete sweep ' + JSON.stringify(result));
		assert.equal(result.hover, run === 'idle' ? undefined : scene.target);
		console.log(
			variant,
			run,
			result.n,
			result.median.toFixed(1),
			result.p95.toFixed(1),
			result.draws,
			result.passes,
			result.outlinePasses,
			result.copiesPerFrame,
			result.timing?.[0]
		);
		return result;
	};
	// Same foreground tab and browser. Rotate order to avoid a fixed thermal bias.
	for (const [i, order] of [
		['b', 'e'],
		['e', 'b'],
		['e', 'b'],
		['b', 'e']
	].entries()) {
		for (const variant of order) {
			const p = await open(scene, 'Light', variant, false);
			try {
				const gpu = await p.evaluate(async () => {
					let a = await navigator.gpu.requestAdapter();
					return [a.info.vendor, a.info.architecture];
				});
				const result = await benchmark(p, i + 1, variant);
				await p.mouse.move(5, 5);
				await delay(p, 650);
				const idle = await benchmark(p, 'idle', variant);
				await delay(p, 500);
				const stopped = await stats(p);
				await delay(p, 850);
				const extraFrames = (await stats(p)).renderPasses - stopped.renderPasses;
				records.push({
					variant,
					gpu,
					browser: browser.version(),
					viewport,
					extraFrames,
					result,
					idle
				});
				fs.writeFileSync(
					out + (process.argv[2] === 'gpu' ? 'GPU.json' : 'Laufzeit.json'),
					JSON.stringify(records, null, 2)
				);
			} finally {
				await p.close();
			}
		}
	}
}
async function motion(filter, variant = 'e', theme = 'Light') {
	for (const [key, scene] of Object.entries(scenes)) {
		if (filter && !filter.split(',').includes(key)) continue;
		const p = await open(scene, theme, variant, false);
		try {
			const poses = [];
			for (const a of Array.from({ length: 17 }, (_, i) => (i - 8) * 0.005)) {
				await p.evaluate(
					([a, ...pose]) => window.__stageVisualTest.setHeroOrbit(a, ...pose),
					[scene.pose[0] + a, ...scene.pose.slice(1)]
				);
				await delay(p, 210);
				const s = await stats(p);
				assert.equal(s.hovered, scene.target);
				poses.push(s.orbit);
				await p.screenshot({
					path: out + key + '-' + theme + '-' + labels[variant] + '-Orbit-' + poses.length + '.png',
					clip: key.startsWith('Wera')
						? { x: 698, y: 307, width: 512, height: 254 }
						: key === 'Police'
							? { x: 469, y: 264, width: 512, height: 472 }
							: { x: 135, y: 148, width: 512, height: 422 }
				});
			}
			const targets = [];
			for (const [x, y] of [[5, 5], scene.mouse, [5, 5], scene.mouse]) {
				await p.mouse.move(x, y);
				await delay(p, 350);
				targets.push((await stats(p)).hovered ?? null);
			}
			console.log(
				key,
				poses.map((s) => s.yaw),
				targets
			);
			assert.deepEqual(targets, [null, scene.target, null, scene.target]);
		} finally {
			await p.close();
		}
	}
}
try {
	const [mode, filter, selected] = process.argv.slice(2);
	if (mode === 'motion') await motion(filter, selected, process.argv[5]);
	else if (mode === 'profile' || mode === 'gpu') await profile();
	else
		for (const [key, scene] of Object.entries(scenes)) {
			if (filter && !filter.split(',').includes(key)) continue;
			for (const theme of ['Light', 'Dark']) {
				if (process.argv[5] && theme !== process.argv[5]) continue;
				if (key === 'Wera2' && theme === 'Dark') continue;
				for (const v of states) {
					if (selected && selected !== 'all' && v !== selected) continue;
					const dpr = mode === 'dpr' ? 2 : 1;
					if (
						mode === 'resume' &&
						fs.existsSync(out + key + '-' + theme + '-' + labels[v] + '.json')
					)
						continue;
					await capture(key, scene, theme, v, dpr);
				}
			}
		}
} finally {
	await browser.close();
}
