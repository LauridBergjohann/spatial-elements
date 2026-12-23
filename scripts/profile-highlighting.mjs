import { chromium } from 'playwright';
import fs from 'node:fs';
// Run against a static website build. HERO_URL overrides the local preview.
fs.mkdirSync('.artifacts', { recursive: true });
const [tag = 'highlight', filter] = process.argv.slice(2);
const b = await chromium.launch({
	channel: 'chrome',
	args: [
		'--enable-unsafe-webgpu',
		'--disable-backgrounding-occluded-windows',
		'--disable-renderer-backgrounding'
	]
});

try {
	for (const [scene, theme, mobile] of [
		['door', 'light', false],
		['inspection', 'light', false],
		['assembly', 'light', false],
		['maxi', 'light', false],
		['inspection', 'dark', false],
		['maxi', 'dark', true]
	]) {
		if (filter && !scene.includes(filter)) continue;
		const door = scene === 'door';
		const id =
			door || scene === 'maxi' ? 'playground/brick-police-maxi' : 'industrial/item-workstation';
		const base = '.artifacts/' + tag + '-' + scene + '-' + theme;
		const viewport = door
			? { width: 1640, height: 980 }
			: mobile
				? { width: 390, height: 844 }
				: { width: 1440, height: 900 };
		console.log(base);
		const p = await b.newPage({
			viewport,
			deviceScaleFactor: mobile ? 2 : 1,
			isMobile: mobile,
			hasTouch: mobile
		});

		p.on('pageerror', (e) => console.log('error', e.message));
		p.on('console', (e) => {
			if (/(gpu|shader|failed|texture|error)/i.test(e.text())) console.log(e.text().slice(0, 200));
		});
		await p.addInitScript((theme) => {
			sessionStorage.setItem('spatial-elements-theme', theme);
			window.m = { draws: 0, compiles: 0, passes: 0, depthOnly: 0, tex: 0, rt: 0, created: 0 };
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
				[GPUDevice.prototype, 'createRenderPipeline', 'compiles'],
				[GPUDevice.prototype, 'createRenderPipelineAsync', 'compiles'],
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

		p.setDefaultTimeout(18000);
		const api = (fn) => p.evaluate(fn);
		const wait = (n) => p.waitForTimeout(n);
		const shot = async (label) => {
			await wait(420);
			await p.screenshot({ path: base + '-' + label + '.png' });
		};
		const data = { viewport, theme, scene, version: b.version() };
		const save = () => fs.writeFileSync(base + '.json', JSON.stringify(data, null, 2));
		await p.goto(
			(process.env.HERO_URL || 'http://127.0.0.1:4175') + '/showcase/' + id + '/?stage-test=1'
		);
		await p.waitForSelector('.stage[data-stage-state=enhanced]', { timeout: 60000 });
		const inspection = door || scene === 'inspection';
		const anchor = door ? 'parts-list' : inspection ? 'components' : 'assembly-instructions';
		await p
			.locator('a[href="#' + anchor + '"]')
			.last()
			.evaluate((a) => a.click());
		await p.waitForFunction(
			(isInspection) =>
				isInspection
					? __stageVisualTest.getInspection()?.ready
					: __stageVisualTest.getSequence()?.assembly?.id,
			inspection
		);
		const step = async (value) =>
			p.locator('#assembly-instructions-step').evaluate((input, v) => {
				input.value = v;
				input.dispatchEvent(new Event('input', { bubbles: true }));
			}, value);
		if (!inspection) await step(scene === 'maxi' ? 22 : 2);
		else
			await p
				.getByRole('button', { name: 'Show all' })
				.first()
				.evaluate((n) => n.click());
		await wait(1200);
		await p.waitForFunction(() => __stageVisualTest.getInspection()?.ready);
		data.gpu = await api(async () => {
			let a = (await navigator.gpu.requestAdapter()).info;
			return [a.vendor, a.architecture];
		});
		const stats = () =>
			api(() => {
				let s = __stageVisualTest;
				return {
					...m,
					frames: s.getVisibilityStats().stageModelRenderPasses,
					heap: performance.memory?.usedJSHeapSize
				};
			});
		const row = (id) => p.locator('[data-inspection-item="' + id + '"] button').first();
		const aim = () =>
			api(() => __stageVisualTest.setView({ azimuth: 26, polar: 10, zoom: 0.13 }, 4));
		if (door) {
			await row('3009.dat:272').evaluate((n) => {
				const scroller = n.closest('.table-space');
				scroller.scrollTop +=
					n.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 135;
			});
			await p.mouse.move(2, 2);
			await aim();
		} else if (inspection)
			await row('panel').evaluate((n) => n.scrollIntoView({ block: 'center' }));
		await shot('neutral');
		data.initial = await stats();
		if (inspection) {
			const measure = async (name, mode = 'orbit') => {
				data[name] = await p.evaluate(
					async ({ mode, door }) => {
						const stage = __stageVisualTest,
							frame = () => new Promise(requestAnimationFrame);
						const leftDoor = document.querySelector('[data-inspection-item="92262.dat:272"]');
						let a = document.querySelector('[data-inspection-item="rails"]'),
							b = document.querySelector('[data-inspection-item="panel"]');
						let slider = document.querySelector('#assembly-instructions-step');
						const count = () => stage.getVisibilityStats().stageModelRenderPasses;
						const times = [];
						let start, frames, prev;
						for (let i = -22; i < 90; i++) {
							let now = await frame();
							if (i === 0) {
								start = { ...m };
								frames = count();
							}
							if (i > 0) times.push(now - prev);
							prev = now;
							if (mode === 'orbit')
								await stage.setView(
									door
										? { azimuth: 26 + 12 * Math.sin((i * Math.PI) / 45), polar: 10, zoom: 0.13 }
										: {
												azimuth: 22 * Math.sin((i * Math.PI) / 45),
												polar: 5 * Math.sin((i * Math.PI) / 22.5)
											},
									1
								);
							if (mode === 'hover' && i % 9 === 0) {
								if (door) {
									leftDoor.dispatchEvent(
										new PointerEvent(i % 18 === 0 ? 'pointerenter' : 'pointerleave', {
											pointerType: 'mouse'
										})
									);
									continue;
								}
								for (let node of [a, b])
									node.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
								(i % 18 === 0 ? a : b).dispatchEvent(
									new PointerEvent('pointerenter', { pointerType: 'mouse' })
								);
							}
							if (mode === 'scrub') {
								slider.value = 1 + (Math.abs(i) % 12);
								slider.dispatchEvent(new Event('input', { bubbles: true }));
							}
						}
						await frame();
						times.sort((a, b) => a - b);
						let n = count() - frames;
						return {
							median: times[44],
							p95: times[84],
							frames: n,
							draws: (m.draws - start.draws) / n,
							passes: (m.passes - start.passes) / n,
							compiles: m.compiles - start.compiles,
							depthOnly: m.depthOnly - start.depthOnly,
							allocations: m.created - start.created,
							tex: m.tex,
							rt: m.rt
						};
					},
					{ mode, door }
				);
				console.log(name, data[name]);
				save();
			};
			await measure('idleOrbit');
			if (door) {
				await row('3009.dat:272').evaluate((n) => n.click());
				await wait(350);
				await measure('selectionOrbit');
				await row('92262.dat:272').evaluate((n) =>
					n
						.closest('[data-inspection-item]')
						.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
				);
				await wait(300);
				await measure('bothOrbit');
				await aim();
				await wait(300);
				await shot('both');
				await measure('hover', 'hover');
				await wait(1150);
				const from = await stats();
				await wait(1000);
				data.idle = { from, to: await stats() };
				save();
				await p.close();
				continue;
			}
			await api(() => __stageVisualTest.reset());
			await wait(800);
			data.first = await api(async () => {
				let t = performance.now(),
					c = m.compiles,
					f = m.passes;
				document.querySelector('[data-inspection-item="panel"] button').click();
				while (m.passes === f) await new Promise(requestAnimationFrame);
				await new Promise(requestAnimationFrame);
				return [performance.now() - t, m.compiles - c];
			});
			await shot('panel');
			await measure('selectionOrbit');
			await api(() => __stageVisualTest.reset());
			await wait(600);
			await row('rails').hover();
			await shot('both');
			await measure('bothOrbit');
			await measure('hover', 'hover');
			await p.mouse.move(2, 2);
			await wait(1400);
			let idle = await stats();
			await wait(900);
			data.idle = { from: idle, to: await stats() };
			data.targets = await api(() => __stageVisualTest.getRenderTargetStats());
			save();
			if (theme === 'light') {
				await p
					.locator('a[href="#assembly-instructions"]')
					.last()
					.evaluate((n) => n.click());
				await p.waitForFunction(() => __stageVisualTest.getSequence()?.assembly?.id);
				await step(2);
				await wait(1100);
				await measure('scrub', 'scrub');
				data.cycles = [];
				for (let i = 0; i < 12; i++) {
					await step(2);
					await wait(350);
					await step(36);
					await wait(350);
					data.cycles.push(await stats());
				}
			}
		} else {
			data.parts = await p
				.locator('[data-build-part]')
				.evaluateAll((nodes) => nodes.map((n) => [n.dataset.buildPart, n.textContent]));
			console.log(data.parts);
			let part = p
				.locator('[data-build-part]')
				.filter({ hasText: scene === 'maxi' ? '2×' : '1×' })
				.first();
			if (mobile) await part.tap();
			else {
				await part.click();
				await p.mouse.move(1, 1);
			}
			await shot('selected');
			data.targets = await api(() => __stageVisualTest.getRenderTargetStats());
		}
		save();
		await p.close();
	}
} finally {
	await b.close();
}
