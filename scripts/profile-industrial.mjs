// Run against a production preview. Each measurement starts with a new browser context.
import { chromium } from 'playwright';
import fs from 'node:fs';
import sharp from 'sharp';
fs.mkdirSync('.artifacts', { recursive: true });

const [tag = 'industrial', mode = 'full', segment = 'industrial'] = process.argv.slice(2);
const orbit = mode === 'orbit';
const b = await chromium.launch({
	channel: 'chrome',
	args: [
		'--enable-unsafe-webgpu',
		'--disable-backgrounding-occluded-windows',
		'--disable-renderer-backgrounding'
	]
});
try {
	for (const mobile of mode === 'full' ? [false, true] : [mode === 'mobile']) {
		for (const theme of ['light', 'dark']) {
			const viewport = mobile ? { width: 390, height: 844 } : { width: orbit ? 1920 : 1895, height: 900 };
			const p = await b.newPage({
				viewport,
				deviceScaleFactor: 1,
				isMobile: mobile,
				hasTouch: mobile
			});
			const base = '.artifacts/' + tag + (mobile ? '-mobile' : '') + '-' + theme;
			p.on('pageerror', (e) => console.log('error', e.message));
			p.on('console', (e) => {
				if (/(gpu|shader|failed|texture|error)/i.test(e.text()))
					console.log(e.text().slice(0, 200));
			});
			await p.addInitScript((theme) => {
				sessionStorage.setItem('spatial-elements-theme', theme);
				window.m = { draws: 0, passes: 0, depthOnly: 0, tex: 0, rt: 0, created: 0 };
				const seen = new WeakSet(),
					views = new WeakMap(),
					attachments = new WeakSet();
				const create = GPUTexture.prototype.createView;
				GPUTexture.prototype.createView = function (...args) {
					const view = create.apply(this, args);
					views.set(view, this);
					return view;
				};
				function track(view) {
					const texture = views.get(view);
					if (texture && seen.has(texture) && !attachments.has(texture)) {
						attachments.add(texture);
						m.rt++;
					}
				}
				for (const [proto, method, k] of [
					[GPUCommandEncoder.prototype, 'beginRenderPass', 'passes'],
					[GPURenderPassEncoder.prototype, 'draw', 'draws'],
					[GPURenderPassEncoder.prototype, 'drawIndexed', 'draws'],
					[GPUDevice.prototype, 'createTexture', 'created'],
					[GPUTexture.prototype, 'destroy', 'free']
				]) {
					const orig = proto[method];
					proto[method] = function (...args) {
						if (k !== 'free') m[k]++;
						if (k === 'free' && seen.delete(this)) {
							m.tex--;
							if (attachments.delete(this)) m.rt--;
						}
						if (k === 'passes') {
							// A conventional shadow map would add a depth-only render pass.
							if (args[0].depthStencilAttachment && !args[0].colorAttachments.some(Boolean))
								m.depthOnly++;
							for (const attachment of args[0].colorAttachments) {
								track(attachment?.view);
								track(attachment?.resolveTarget);
							}
							track(args[0].depthStencilAttachment?.view);
						}
						const result = orig.apply(this, args);
						if (k === 'created') {
							m.tex++;
							seen.add(result);
						}
						return result;
					};
				}
			}, theme);
			await p.goto(
				(process.env.HERO_URL || 'http://127.0.0.1:4175') +
					'/showcase/' +
					segment +
					'/?stage-test=1'
			);
			const hero = p.locator('[data-spatial-hero][data-ready=true]').first();
			await hero.waitFor({ timeout: 45000 });
			await p.waitForFunction(() => {
				const s = __stageVisualTest.getVisibilityStats().hero?.highlight;
				return s && !s.active && !s.pending;
			});
			await p.waitForTimeout(900);
			const { width, height } = await hero.boundingBox();
			const stats = () => p.evaluate(() => __stageVisualTest.getVisibilityStats().hero);
			const shot = async (label) => {
				const file = base + '-' + label + '.png';
				await p.screenshot({ path: file, clip: { x: 0, y: 0, width, height: Math.floor(height) } });
				const { data } = await sharp(file)
					.removeAlpha()
					.raw()
					.toBuffer({ resolveWithObject: true });
				let exact = 0;
				for (let i = 0; i < data.length; i += 3)
					if (data[i] === 19 && data[i + 1] === 90 && data[i + 2] === 119) exact++;
				return exact;
			};
			let s = await stats();
			const data = {
				theme,
				viewport,
				width,
				height,
				version: b.version(),
				gpu: await p.evaluate(async () => {
					let info = (await navigator.gpu.requestAdapter()).info;
					return [info.vendor, info.architecture];
				}),
				buffer: [s.bufferWidth, s.bufferHeight],
				assets: await p.evaluate(() =>
					performance
						.getEntriesByType('resource')
						.filter((r) => new URL(r.name).pathname.startsWith('/assets/'))
						.map((r) => [r.name.split('/assets/')[1], r.transferSize])
				),
				initial: await p.evaluate(() => ({ ...m })),
				screens: []
			};
			data.targets = await p.evaluate(() => __stageVisualTest.getRenderTargetStats());
			data.bytes = data.assets.reduce((n, r) => n + r[1], 0);
			console.log(base, width, height, data.buffer, data.bytes, data.initial);
			data.screens.push(['idle', await shot('idle')]);
			if ((mode === 'full' || mode === 'bench' || orbit) && !mobile) {
				data.bench = await p.evaluate(
					async ({ width, height, orbit }) => {
						const frame = () => new Promise(requestAnimationFrame);
						const hero = document.querySelector('[data-spatial-hero] canvas');
						const move = (i) => {
							if (orbit) {
								const angle = (2 * Math.PI * i) / 120;
								__stageVisualTest.setHeroOrbit(
									0.08 * Math.sin(angle), 0.042 * Math.cos(2 * angle), 1, 0, 0
								);
								return;
							}
							const t = i * 0.063;
							hero.dispatchEvent(
								new PointerEvent('pointermove', {
									pointerType: 'mouse',
									clientX: width * (0.5 + 0.23 * Math.sin(t)),
									clientY: height * (0.35 + 0.06 * Math.cos(2 * t)),
									bubbles: true
								})
							);
						};
						const count = () => __stageVisualTest.getVisibilityStats().hero.renderPasses;
						for (let i = -35; i < 0; i++) {
							await frame();
							move(i);
						}
						const start = count(),
							base = { ...m };
						let times = [performance.now()];
						for (let i = 0; i < 120; i++) {
							move(i);
							await frame();
							times.push(performance.now());
						}
						const dt = times
							.slice(1)
							.map((v, i) => v - times[i])
							.sort((a, b) => a - b);
						return {
							frames: count() - start,
							median: dt[59],
							p95: dt[113],
							draws: (m.draws - base.draws) / 120,
							passes: (m.passes - base.passes) / 120,
							depthOnly: m.depthOnly - base.depthOnly,
							created: m.created - base.created
						};
					},
					{ width, height, orbit }
				);
				console.log(data.bench);
				if (orbit) await p.evaluate(() => __stageVisualTest.setHeroOrbit(0, 0, 1, 0, 0));
				await p.waitForTimeout(720);
			}
			for (let i of mode === 'quick' ? [] : mobile ? [0] : [0, 1, 2]) {
				let link = hero.locator('[data-hero-link="' + i + '"]');
				const r = await link.boundingBox();
				if (!r) continue;
				await p.mouse.move(r.x + r.width * 0.5, r.y + (mobile ? 68 : [133, 151, 35][i]));
				await p.waitForTimeout(780);
				const hovered = (await stats()).hovered;
				const label = ['shelf', 'desk', 'guard'][i];
				if (hovered !== i) throw new Error('Failed to hover ' + label);
				data.screens.push([label, hovered, await shot(label)]);
				console.log(data.screens.at(-1), r);
			}
			if ((mode === 'full' || orbit) && !mobile) {
				await p.mouse.move(7, 8);
				await p.waitForTimeout(1300);
				const sample = () =>
					p.evaluate(() => ({
						...m,
						targets: __stageVisualTest.getRenderTargetStats().liveTargets,
						renders: __stageVisualTest.getVisibilityStats().hero.renderPasses
					}));
				data.idle = [await sample()];
				await p.waitForTimeout(500);
				data.idle.push(await sample());
				data.switches = [];
				if (theme === 'light') {
					for (let i = 0; i < 10; i++) {
						await p
							.getByRole('button', { name: i % 2 ? 'Light' : 'Dark', exact: true })
							.first()
							.click({ timeout: 3000 });
						await p.waitForTimeout(430);
						data.switches.push(await sample());
						if (orbit && i < 2) await shot(i ? 'switch-light' : 'switch-dark');
					}
					console.log(
						'toggles',
						data.switches.map((q) => [q.tex, q.rt])
					);
				}
			}
			fs.writeFileSync(base + '.json', JSON.stringify(data, null, 2));
			await p.close();
		}
	}
} finally {
	await b.close();
}
