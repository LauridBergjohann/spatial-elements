import { expect, test } from '@playwright/test';
import { heroMotion } from '../packages/core/src/catalog/transitionTiming.js';

const outcomes = [
	'complete',
	'resize',
	'popstate',
	'missing',
	'ambiguous',
	'rejected',
	'degenerate',
	'superseded',
	'timeout'
] as const;
for (const outcome of outcomes) {
	test('HTML panel transfer / ' + outcome, async ({ page }) => {
		await page.route('**/sheet.html', (route) =>
			route.fulfill({ contentType: 'text/html', body: '<body style="margin:0"></body>' })
		);
		await page.goto('/sheet.html');
		if (outcome === 'timeout') await page.clock.install();
		await page.evaluate(async (outcome) => {
			const path = '/packages/sveltekit/src/stage/htmlTransition.ts';
			const { HtmlNavigation, htmlTransition } = (await import(
				path
			)) as typeof import('../packages/sveltekit/src/stage/htmlTransition.js');
			const nav = new HtmlNavigation();
			const root = document.documentElement;
			if (outcome !== 'timeout') {
				root.dataset.portalTest = '';
				root.dataset.portalStep = '0';
			}
			document.body.innerHTML = `
				<div data-spatial-hero data-ready="true" data-progress="0.000" style="height:600px">
					<div data-display data-spatial-backdrop="sample" data-layout='{"resolution":[800,400],"focus":[400,200],"anchor":[0.5,0.5]}'>
						<div data-backdrop-frame style="width:800px;height:400px"><svg><g/></svg></div>
					</div>
					<canvas></canvas>
					<div class="surfaces"><div data-spatial-surface="card">
						<div class="paper" style="position:absolute;top:110px;left:160px;width:210px;height:140px;background:#fff;transform:perspective(500px) rotateY(12deg)">
							<a href="/sheet.html"><span data-spatial-transition-key="title">Notes</span></a>
						</div>
					</div></div>
				</div>
				<a id="outside" href="/sheet.html">Notes</a>`;
			const hero = document.querySelector<HTMLElement>('[data-spatial-hero]')!;
			const link = hero.querySelector('a')!;
			const paper = link.parentElement!;
			const url =
				'data:image/svg+xml,' +
				encodeURIComponent(
					'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="80"><rect width="100" height="80" fill="red"/></svg>'
				);
			const sampleImage = (
				width: number
			) => `<div data-sample-image data-spatial-transition-key="cover" style="width:${width}px;height:${width / 2}px;overflow:hidden">
				<img src="${url}" alt="" style="width:100%;height:100%;object-fit:cover"></div>`;
			paper.insertAdjacentHTML('beforeend', sampleImage(80));
			await paper.querySelector('img')!.decode();
			const reg = htmlTransition(link, {
				target: 'notes',
				backdrop: 'sample',
				preview: (a) => a.parentElement!
			});
			const route = {
				event: new Event('click'),
				type: 'link',
				to: { url: new URL(location.href) },
				...Promise.withResolvers<void>()
			};
			const request = { ...route, complete: route.promise };
			let tick: (now: number) => void = () => {};
			let active = 0,
				closed = 0,
				disposed = 0;
			const driver = {
				detachPortal: () => true,
				openPortal: () => ({ draw: () => {}, release: () => {} }),
				animatePortal: (callback: typeof tick) => {
					tick = callback;
					active++;
					let done = false;
					return () => {
						if (!done) active--;
						done = true;
					};
				},
				closePortal: () => {
					closed++;
				}
			};
			if (nav.begin(request, document.querySelector<HTMLAnchorElement>('#outside')!, driver))
				throw Error('Same URL without registration');
			if (nav.begin({ ...request, type: 'popstate' }, link, driver))
				throw Error('History traversal');
			if (outcome === 'complete') {
				const outside = document.querySelector<HTMLAnchorElement>('#outside')!;
				const matches = (url: string, type = 'link') => {
					outside.href = url;
					const started = nav.begin({ ...request, type, to: { url: new URL(outside.href) } },
						type === 'link' ? outside : undefined, driver, document.body);
					nav.cancelPending();
					return started;
				};
				const options = { target: 'notes', backdrop: 'sample', preview: () => paper } as const;
				if (matches('/sheet.html')) throw Error('Route matching must be opt-in');
				reg.update({ ...options, matchLinks: 'exact' });
				if (!matches('/sheet.html') || matches('/sheet.html?a=1')) throw Error('Exact link matching');
				reg.update({ ...options, matchLinks: 'pathname' });
				if (!matches('/sheet.html?a=1&a=2') || !matches('/sheet.html', 'popstate') ||
					matches('/sheet.html#section') || matches('/sheet.html/story') || matches('https://example.org/sheet.html'))
					throw Error('Incorrect panel route');
				const other = link.cloneNode(true) as HTMLAnchorElement;
				paper.append(other);
				const duplicate = htmlTransition(other, { ...options, matchLinks: 'pathname' });
				if (matches('/sheet.html')) throw Error('Ambiguous panel route');
				duplicate.destroy();
				other.remove();
				paper.style.visibility = 'hidden';
				if (matches('/sheet.html')) throw Error('Hidden panel');
				paper.style.visibility = '';
			}
			if (outcome === 'degenerate') paper.style.transform = 'scale(0)';
			const started = nav.begin(request, link, driver);
			if (started === (outcome === 'degenerate')) throw Error('Unexpected activation');
			if (started !== nav.capture(request, document.body, driver))
				throw Error('Capture did not match activation');
			reg.destroy();
			hero.remove();
			nav.releaseStage(() => {
				disposed++;
			});
			const count = outcome === 'missing' ? 0 : outcome === 'ambiguous' ? 2 : 1;
			for (let i = 0; i < count; i++)
				document.body.insertAdjacentHTML(
					'beforeend',
					'<section style="margin:100px;width:780px;height:2800px;background:white;opacity:0.91" data-spatial-html-target="notes"><h1 data-spatial-transition-key="title">Long notes</h1>' +
						sampleImage(400) +
						'</section>'
				);
			await document.querySelector('section img')?.decode();
			const sample = () => {
				root.dataset.active = String(active);
				root.dataset.closed = String(closed);
				root.dataset.disposed = String(disposed);
			};
			document.addEventListener('sample', sample);
			if (outcome === 'superseded') nav.begin({ ...request, type: 'goto' }, undefined, driver);
			if (outcome === 'rejected') route.reject(new Error('cancelled'));
			else if (outcome !== 'timeout') route.resolve();
			tick(performance.now());
			document.addEventListener('step', () => tick(performance.now()));
		}, outcome);
		const flight = page.locator('[data-spatial-html-flight]');
		if (outcome === 'timeout') await page.clock.fastForward(6100);
		if (outcome === 'complete' || outcome === 'resize' || outcome === 'popstate') {
			await expect(flight).toHaveAttribute('data-elapsed', '0');
			await expect(flight).toHaveAttribute('inert', '');
			await expect(flight.locator('a[href]')).toHaveCount(0);
			const step = (p: number) =>
				page.evaluate((p) => {
					document.documentElement.dataset.portalStep = String(p);
					document.dispatchEvent(new Event('step'));
				}, p);
			await step(0.25);
			const motion = await flight
				.locator('[data-display]')
				.evaluate((node) =>
					Number((node as HTMLElement).style.getPropertyValue('--spatial-html-progress'))
				);
			expect(motion).toBeCloseTo(heroMotion(0.25), 6);
			const before = await flight.locator('.paper').boundingBox();
			if (outcome === 'complete') {
				// The monitor image may still be decoding after cloning the surface.
				await flight.locator('.paper img').evaluate(img => Object.defineProperties(img, {
					complete: { value: false }, naturalWidth: { value: 0 }
				}));
			}
			await step(0.4);
			await expect(flight).toHaveAttribute('data-html-handoff', '');
			await expect(flight.locator('[data-spatial-part]')).toHaveCount(2);
			await page.locator('section').evaluate((section) => {
				const video = document.createElement('video');
				section.append(video);
				video.dispatchEvent(new Event('resize'));
				video.remove();
			});
			const after = await flight.locator('.paper').boundingBox();
			await expect(flight.locator('[data-spatial-shared-image]')).toHaveCount(0);
			for (const key of ['x', 'y', 'width', 'height'] as const)
				expect(Math.abs(after![key] - before![key])).toBeLessThan(0.25);
			const preview = flight.locator('.paper').locator('..');
			// Check both shoulders outside the old 64-79% blend window.
			const opacity = () => preview.evaluate((el) => Number(getComputedStyle(el).opacity));
			await step(0.62);
			expect(await opacity()).toBeCloseTo(0.92, 2);
			await expect(page.locator('section')).toHaveCSS('opacity', '1');
			await step(0.715);
			await expect(flight.locator('.paper')).toHaveCSS('opacity', '1');
			await expect(preview).toHaveCSS('opacity', '0.5');
			await expect(page.locator('section')).toHaveCSS('opacity', '1');
			await step(0.81);
			expect(await opacity()).toBeCloseTo(0.08, 2);
			await step(0.87);
			await expect(preview).toHaveCSS('opacity', '0');
			await expect(page.locator('section')).toHaveCSS('opacity', '1');
			if (outcome === 'complete') {
				await step(1);
				const panel = await flight.locator('.paper').locator('..').boundingBox();
				const box = await page.locator('section').boundingBox();
				expect(panel).toMatchObject({ width: 780, height: 900 - box!.y, x: box!.x, y: box!.y });
				await page.evaluate(() => (document.documentElement.dataset.portalSwap = ''));
				await step(1);
			} else await page.evaluate((type) => window.dispatchEvent(new Event(type)), outcome);
		}
		await expect(flight).toHaveCount(0);
		await expect(
			page.locator('section [data-sample-image][style*="visibility: hidden"]')
		).toHaveCount(0);
		await expect(page.locator('section [data-spatial-transition-key][style*="opacity: 0"]')).toHaveCount(0);
		const result = await page.evaluate(() => {
			document.dispatchEvent(new Event('sample'));
			const { active, closed, disposed } = document.documentElement.dataset;
			return {
				active,
				closed,
				disposed,
				restored: [...document.querySelectorAll('section')].every(
					(el) => el.style.opacity === '0.91' && !el.style.transform && !el.style.clipPath
				)
			};
		});
		expect(result).toEqual({
			active: '0',
			closed: outcome === 'degenerate' ? '0' : '1',
			disposed: '1',
			restored: true
		});
	});
}

test('stable media IDs bridge different URLs after the stage releases fragment scroll', async ({ page }) => {
	await page.route('**/print.html', route => route.fulfill({ contentType: 'text/html', body: '<body style="margin:0"></body>' }));
	await page.goto('/print.html');
	await page.evaluate(async () => {
		const path = '/packages/sveltekit/src/stage/htmlTransition.ts';
		const { HtmlNavigation } = await import(path) as typeof import('../packages/sveltekit/src/stage/htmlTransition.js');
		const nav = new HtmlNavigation();
		const root = document.documentElement;
		root.dataset.portalTest = '';
		root.dataset.portalStep = '0.5';
		document.body.innerHTML = `
			<div data-spatial-hero data-ready="true" data-progress="0.000" style="height:600px">
				<canvas></canvas>
				<div class="surfaces"><div data-spatial-surface="boat">
					<div data-spatial-photo="/thumb.webp" style="width:160px;height:80px"></div>
				</div></div>
				<a data-hero-placement="boat" data-spatial-image-target="lake" data-spatial-media-id="regatta" href="#lake">Lake</a>
			</div>`;
		const link = document.querySelector('a')!;
		const load = Promise.withResolvers<void>();
		const request = { event: new Event('click'), type: 'link', to: { url: new URL(link.href) }, complete: load.promise };
		const driver = {
			detachPortal: () => true,
			openPortal: () => ({ draw() {}, release() {} }),
			animatePortal: () => () => {},
			closePortal() {}
		};
		if (!nav.begin(request, link, driver) || !nav.capture(request, document.body, driver)) throw Error('Missing capture');
		history.replaceState({}, '', link.href);
		document.querySelector('[data-spatial-hero]')!.remove();
		const url = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300"></svg>');
		document.body.insertAdjacentHTML('beforeend', `<style>html { scroll-behavior:smooth } #lake {scroll-margin-top:68px}</style>
			<div style="height:480px"></div>
			<section id="lake"><img src="${url}" alt="Decoy" width="40" height="20">
			<figure data-spatial-media-id="regatta"><img src="${url}" alt="Regatta" width="600" height="300"></figure></section><div style="height:1400px"></div>`);
		load.resolve();
	});
	await expect.poll(() => page.locator('#lake').evaluate((node) => node.getBoundingClientRect().top)).toBe(68);
	await expect(page.locator('[data-spatial-html-flight]')).toHaveAttribute('data-elapsed', '310');
	await expect(page.locator('[data-spatial-shared-image] img')).toHaveAttribute('src', /^data:image/);
});
