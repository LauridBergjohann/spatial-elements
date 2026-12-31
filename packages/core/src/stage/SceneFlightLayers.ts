import type { HeroDissolve } from './HeroDissolve.js';
import type { SpatialHeroRegistration } from '../spatial-element/spatialHero.js';

type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;
const smooth = (t: number, a: number, b: number) => {
	const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
	return x * x * (3 - 2 * x);
};

function layer(name: string, z: number) {
	const el = document.createElement('div');
	el.dataset.sceneLayer = name;
	el.className = 'catalog';
	el.inert = true;
	el.setAttribute('aria-hidden', 'true');
	el.style.cssText = 'position:fixed;inset:0;pointer-events:none;overflow:clip;z-index:' + z;
	return el;
}

function place(el: HTMLElement, rect: Box) {
	Object.assign(el.style, {
		position: 'absolute',
		inset: 'auto',
		left: rect.left + 'px',
		top: rect.top + 'px',
		width: rect.width + 'px',
		height: rect.height + 'px',
		boxSizing: 'border-box',
		margin: '0',
		transform: 'none',
		translate: 'none'
	});
}

function copy(source: HTMLElement, deep = true) {
	const el = source.cloneNode(deep) as HTMLElement;
	for (const node of [
		el,
		...el.querySelectorAll(
			'[id],[data-scene-source],[data-catalog-focus-key],[data-scene-preview],[data-catalog-geometry],[data-catalog-card],[data-spatial-element-id]'
		)
	]) {
		for (const attr of [
			'id',
			'data-scene-source',
			'data-catalog-focus-key',
			'data-catalog-card',
			'data-catalog-geometry',
			'data-spatial-element-id',
			'data-scene-preview',
			'data-spatial-rotatable'
		])
			node.removeAttribute(attr);
	}
	const style = getComputedStyle(source);
	el.style.font = style.font;
	for (const name of [
		'--ps-grid-body-size',
		'--ps-card-title-size',
		'--ps-radius',
		'--ps-font-family'
	]) {
		el.style.setProperty(name, style.getPropertyValue(name));
	}
	return el;
}

// A single compound path per room, in the unscaled local CSS coordinates of the
// frozen surfaces. Preserve holes and disconnected islands in the organic edge.
// No canvas readbacks, image encoding, async mask loads or per-frame layout.
function surfaceClip(
	bounds: Box,
	projected: { left: number; top: number; scale: number },
	box: Box,
	incoming: boolean,
	dissolve: HeroDissolve
) {
	const sx = projected.scale / box.width,
		sy = projected.scale / box.height;
	const dx = (projected.left - box.left) / box.width,
		dy = (projected.top - box.top) / box.height;
	const x0 = Math.max(bounds.left, -dx / sx),
		x1 = Math.min(bounds.left + bounds.width, (1 - dx) / sx);
	const y0 = Math.max(bounds.top, -dy / sy),
		y1 = Math.min(bounds.top + bounds.height, (1 - dy) / sy);
	if (x1 <= x0 || y1 <= y0) return 'inset(100%)';
	const stride = Math.max(2, (x1 - x0) / 220, (y1 - y0) / 150);
	const step = Math.ceil(stride);
	let path = '',
		full = true;
	const direction = incoming ? 1 : -1;
	for (let y = y0; y < y1; y += step) {
		const v = dy + (y + step / 2) * sy;
		let start = -1;
		for (let x = x0; x < x1; x += step) {
			const show = direction * dissolve.coverage(dx + (x + step / 2) * sx, v) >= 0.045;
			if (!show) full = false;
			if (show && start < 0) start = x;
			if (start >= 0 && (!show || x + step >= x1)) {
				const w = Math.round(Math.min(x1, show ? x + step : x) - start);
				path += 'M' + Math.round(start) + ' ' + Math.round(y) + 'h' + w + 'v' + step + 'h-' + w + 'Z';
				start = -1;
			}
		}
	}
	if (
		full &&
		x0 === bounds.left &&
		y0 === bounds.top &&
		x1 === bounds.left + bounds.width &&
		y1 === bounds.top + bounds.height
	)
		return 'none';
	return path ? 'path("' + path + '")' : 'inset(100%)';
}

/** Only visible DOM and the last presented surfaces survive the route swap.
 * Never read back a GPU frame or run the outgoing card renderers. */
export class SceneFlightLayers {
	readonly overlay?: HTMLElement;
	private scrollObserver?: MutationObserver;
	private foreground?: HTMLElement;
	private previousClip = '';
	private hero?: HTMLElement;
	private heroBox?: Box;
	private trail?: HTMLElement;
	private suffix: HTMLElement[] = [];
	private trailLabel?: HTMLElement;
	private labelOpacity = 1;
	private trailColour?: string;
	private trailNav?: HTMLElement;
	private hidden: Animation[] = [];
	private peers?: HTMLElement;
	private caption?: HTMLElement;
	private captionBox?: DOMRect;
	private moved: { canvas: HTMLCanvasElement; parent: HTMLElement }[] = [];
	private outputs: Animation[] = [];
	private enteringPage?: Animation;
	private readonly returning: boolean;
	constructor(source: SpatialHeroRegistration) {
		this.returning = !source.preview;
		const stage = source.canvas.closest?.<HTMLElement>('.stage');
		if (!stage) return;
		const host = stage.querySelector<HTMLElement>('.stage-dom-layer');
		if (!host) return;
		// In the same stacking context as the navigation (30), above the hero
		// (20). The real header keeps its sticky position, focus and handlers.
		this.overlay = layer('flight', 25);
		this.overlay.className = '';
		this.overlay.style.inset = '0 auto auto 0';
		this.overlay.style.width = '100vw';
		this.overlay.style.height = '100vh';
		host.append(this.overlay);
		// Browser history restores scroll while the new route is mounting,
		// sometimes several frames before the next WebGPU submission. Anchor
		// the flight to the viewport on that same DOM change, even while paused.
		const overlay = this.overlay;
		const anchor = () => {
			const m = new DOMMatrixReadOnly(host.style.transform || undefined);
			overlay.style.transform = `translate3d(${-m.m41}px,${-m.m42}px,0)`;
		};
		anchor();
		this.scrollObserver = new MutationObserver(anchor);
		this.scrollObserver.observe(host, { attributes: true, attributeFilter: ['style'] });
		this.foreground = stage.querySelector<HTMLElement>('.stage-webgpu-foreground') ?? undefined;
		this.previousClip = this.foreground?.style.clipPath ?? '';
		const trail = host.querySelector<HTMLElement>('[data-spatial-content-page] .breadcrumbs');
		if (trail) this.captureTrail(trail);
		const hero = source.canvas.closest<HTMLElement>('[data-spatial-hero]');
		if (hero) {
			this.heroBox = hero.getBoundingClientRect();
			const chrome = this.captureChrome(hero);
			this.hero = chrome;
			this.hide(hero);
		}
		// During the flight the list renderer is suspended. Its front and rear
		// outputs still contain the old page, including any visible carousel.
		for (const el of stage.querySelectorAll(
			'.stage-webgpu-foreground,.stage-webgpu-carousel-rear'
		)) {
			const fade = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1000, fill: 'both' });
			fade.pause();
			this.outputs.push(fade);
		}
		const card = source.preview?.hitArea;
		if (!card?.matches('.ps-card')) return;
		this.captureCaption(card);
		const grid = card.closest('.catalog');
		if (!grid) return;
		const peers = layer('peers', 1);
		for (const other of grid.querySelectorAll<HTMLElement>('.ps-card')) {
			if (other === card) continue;
			const rect = other.getBoundingClientRect();
			if (rect.bottom <= 0 || rect.top >= innerHeight || rect.right <= 0 || rect.left >= innerWidth)
				continue;
			const replica = copy(other);
			const canvas = other.querySelector<HTMLCanvasElement>(
				'[data-scene-preview][data-live] canvas'
			);
			if (canvas?.parentElement) {
				this.moved.push({ canvas, parent: canvas.parentElement });
				replica.querySelector('canvas')?.replaceWith(canvas);
			}
			place(replica, rect);
			peers.append(replica);
		}
		if (peers.childElementCount) {
			this.peers = peers;
			this.overlay.append(peers);
		}
	}
	private captureChrome(hero: HTMLElement) {
		const chrome = copy(hero, false);
		chrome.removeAttribute('data-spatial-hero');
		chrome.removeAttribute('data-catalog-transition-dom');
		chrome.removeAttribute('data-stage-fixed-overlay');
		chrome.dataset.sceneLayer = 'hero';
		place(chrome, hero.getBoundingClientRect());
		Object.assign(chrome.style, {
			background: 'transparent',
			boxShadow: 'none',
			zIndex: '4',
			transformOrigin: '0 0'
		});
		for (const child of hero.querySelectorAll<HTMLElement>(
			':scope > :is(.shade,.copy,.scan,.scroll,.brand)'
		))
			chrome.append(copy(child));
		this.overlay?.append(chrome);
		return chrome;
	}
	// Keep the strip of the collection that is already visible below a
	// shorter hero. Its models are still supplied by the old foreground.
	holdVisibleSections(canvas: HTMLCanvasElement, bottom: number) {
		const host = this.overlay;
		const page = host?.parentElement?.querySelector<HTMLElement>('[data-spatial-content-page]');
		if (!page || !host || bottom >= innerHeight) return;
		const strip = layer('collection', 1);
		strip.style.clipPath = 'inset(' + bottom + 'px 0 0)';
		strip.style.background = getComputedStyle(canvas.closest('.stage') ?? page).getPropertyValue('--ps-page-background') ||
			getComputedStyle(document.body).backgroundColor;
		const wrapper = copy(page, false);
		wrapper.removeAttribute('data-spatial-content-page');
		for (const section of page.querySelectorAll<HTMLElement>('[data-ps-section]:not([data-spatial-hero-placeholder])')) {
			const box = section.getBoundingClientRect();
			if (box.top >= innerHeight || box.bottom <= bottom || section.parentElement?.closest('[data-ps-section]')) continue;
			const replica = copy(section);
			place(replica, box);
			wrapper.append(replica);
		}
		strip.append(wrapper);
		host.append(strip);
		this.peers = strip;
	}

	private incoming?: HTMLElement;
	private incomingTrail?: HTMLElement;
	private displays: { node: HTMLElement; width: number; height: number; incoming: boolean; bounds: Box }[] =
		[];
	private disabledDisplays: HTMLElement[] = [];
	private landingCanvas?: HTMLCanvasElement;

	/** Freeze only the DOM on the cached room. The original component can now unmount. */
	holdSurfaces(registration: SpatialHeroRegistration, incoming = false) {
		if (!this.overlay || !registration.surfaces?.entries.size) return;
		const { width, height } = registration.frame();
		const group = layer('surfaces', 3);
		group.style.position = 'absolute';
		group.style.transformOrigin = '0 0';
		group.style.width = width + 'px';
		group.style.height = height + 'px';
		group.style.opacity = incoming ? '0' : '1';
		for (const { element } of registration.surfaces.entries.values()) {
			// SVG strips reference a shared definition. Preserve it once, including
			// local paint servers, when the original hero leaves the document.
			if (element.hasAttribute('data-backdrop-strip')) {
				const source = element.closest<HTMLElement>('[data-spatial-backdrop]');
				if (source && element.dataset.backdropStrip === '0') {
					const backdrop = source.cloneNode(true) as HTMLElement;
					for (const node of backdrop.querySelectorAll('[id]')) {
						const id = node.id;
						node.id = 'flight-' + id;
						for (const ref of backdrop.querySelectorAll('[href],[fill]')) {
							if (ref.getAttribute('href') === '#' + id) ref.setAttribute('href', '#' + node.id);
							if (ref.getAttribute('fill') === 'url(#' + id + ')') ref.setAttribute('fill', 'url(#' + node.id + ')');
						}
					}
					group.append(backdrop);
				}
				continue;
			}
			if (element.hidden) continue;
			const clone = copy(element);
			clone.removeAttribute('data-spatial-surface');
			group.append(clone);
			if (!element.inert) {
				element.inert = true;
				this.disabledDisplays.push(element);
			}
		}
		this.overlay.append(group);
		const base = group.getBoundingClientRect();
		const rects = Array.from(
			group.querySelectorAll<HTMLElement>(':scope > :not([data-spatial-backdrop]),[data-backdrop-strip]'),
			(node) => node.getBoundingClientRect()
		).filter((r) => r.width && r.height);
		if (!rects.length) return;
		const left = Math.floor(Math.min(...rects.map((r) => r.left)) - base.left) - 4;
		const top = Math.floor(Math.min(...rects.map((r) => r.top)) - base.top) - 4;
		const bounds = {
			left,
			top,
			width: Math.ceil(Math.max(...rects.map((r) => r.right)) - base.left) - left + 4,
			height: Math.ceil(Math.max(...rects.map((r) => r.bottom)) - base.top) - top + 4
		};
		this.displays.push({ node: group, width, height, incoming, bounds });
		if (incoming) this.landingCanvas = registration.canvas;
	}

	// Invert the crop and zoom in HeroDissolve.background for each frozen room.
	sampleSurfaces(
		box: Box,
		t: number,
		inward: boolean,
		origin: { x: number; y: number },
		dissolve?: HeroDissolve
	) {
		for (const { node, width, height, incoming, bounds } of this.displays) {
			const amount = (incoming ? 1 - t : t) * 0.06;
			const centre = incoming === inward ? origin : { x: 0.5, y: 0.5 };
			const scale = Math.max(box.width / width, box.height / height) / (1 - amount);
			const left =
				box.left + (box.width - width * scale) / 2 + ((0.5 - centre.x) * box.width * amount) / (1 - amount);
			const top =
				box.top + (box.height - height * scale) / 2 + ((0.5 - centre.y) * box.height * amount) / (1 - amount);
			node.style.transform = `translate3d(${left}px,${top}px,0) scale(${scale})`;
			if (dissolve) {
				node.style.clipPath = surfaceClip(bounds, { left, top, scale }, box, incoming, dissolve);
				node.style.opacity = '1';
			}
		}
	}

	beginHero(target: SpatialHeroRegistration) {
		this.holdSurfaces(target, true);
		const hero = target.canvas.closest<HTMLElement>('[data-spatial-hero]');
		if (hero) {
			this.hide(hero);
			this.incoming = this.captureChrome(hero);
			this.incoming.style.opacity = '0';
		}
		const trail = this.overlay?.parentElement?.querySelector<HTMLElement>('[data-spatial-content-page] .breadcrumbs');
		if (trail) {
			this.incomingTrail = copy(trail);
			place(this.incomingTrail, trail.getBoundingClientRect());
			this.incomingTrail.style.padding = getComputedStyle(trail).padding;
			this.incomingTrail.style.zIndex = '5';
			this.incomingTrail.style.opacity = '0';
			this.overlay?.append(this.incomingTrail);
		}
	}

	sampleHero(box: Box, progress: number) {
		this.sample(box, progress, [0, 0, 0, 0]);
		const enter = smooth(progress, 0.56, 0.98);
		const leave = 1 - smooth(progress, 0.02, 0.41);
		if (this.hero) {
			this.hero.style.opacity = String(leave);
			this.hero.style.transform = 'translateY(' + (-12 * (1 - leave)) + 'px)';
		}
		if (this.trail) this.trail.style.opacity = String(leave);
		if (this.incoming) {
			this.incoming.style.opacity = String(enter);
			this.incoming.style.transform = 'translateY(' + (14 * (1 - enter)) + 'px)';
		}
		if (this.incomingTrail) this.incomingTrail.style.opacity = String(enter);
	}

	private hide(el: HTMLElement) {
		this.hidden.push(el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'both' }));
	}
	private captureTrail(el: HTMLElement) {
		const nav = el.querySelector('nav');
		const rect = el.getBoundingClientRect();
		if (!nav || !rect.height || rect.bottom <= 0 || rect.top >= innerHeight) return;
		const trail = copy(el);
		trail.dataset.sceneLayer = 'trail';
		place(trail, rect);
		// The flight sits outside the page's responsive grid scope. Preserve
		// its resolved gutter, including the desktop breakpoint.
		trail.style.padding = getComputedStyle(el).padding;
		trail.style.zIndex = '5';
		this.trailNav = trail.querySelector('nav')!;
		this.trailNav.style.color = getComputedStyle(nav).color;
		this.overlay?.append(trail);
		trail.scrollLeft = el.scrollLeft;
		this.trail = trail;
		this.hide(el);
	}
	private matchTrail(target?: HTMLElement | null) {
		const from = this.trail;
		const sourceColour = this.trailNav?.style.color;
		const nav = target?.querySelector('nav');
		const end = target?.getBoundingClientRect();
		if (!target || !nav || !end?.height || end.bottom <= 0 || end.top >= innerHeight) {
			if (from) this.suffix = [from];
			return;
		}
		const collection = this.returning ? target : from;
		const current = collection?.querySelector<HTMLElement>('[aria-current=page]');
		if (current) this.labelOpacity = Number(getComputedStyle(current).opacity);
		if (!this.returning) {
			from?.remove();
			this.captureTrail(target);
		} else if (from) this.hide(target);
		if (!this.trail) return;
		const list = (el?: HTMLElement) =>
			Array.from(el?.querySelectorAll<HTMLElement>('ol > li') ?? []);
		const prefix = list(collection);
		const items = list(this.trail);
		let common = 0;
		while (
			common < Math.min(prefix.length, items.length) &&
			prefix[common].textContent === items[common].textContent
		)
			common++;
		this.suffix = items.slice(common);
		// The collection changes between an aria-current span and a link.
		// Interpolate the label alone, leaving its separator untouched.
		if (current && prefix[common - 1]?.contains(current)) {
			this.trailLabel = items[common - 1].querySelector('a') ?? undefined;
		}
		if (!from) return;
		this.trailNav?.style.setProperty('--flight-trail-colour', this.trailNav.style.color);
		this.trailColour = this.returning ? getComputedStyle(nav).color : sourceColour;
	}
	private captureCaption(card: HTMLElement) {
		if (!card.matches('[data-content-placement="overlay"]')) return;
		const content = card.querySelector<HTMLElement>('[data-ps-card-part="copy"]');
		if (!content) return;
		const rect = card.getBoundingClientRect();
		const plate = layer('caption', 3);
		const shell = copy(card, false);
		const text = copy(content);
		// The gradient covers the full moving frame. Keep the line breaks of
		// the original copy so its last line cannot jump during the dissolve.
		const style = getComputedStyle(content);
		text.style.padding = style.padding;
		text.style.height = style.height;
		text.style.setProperty('-webkit-text-size-adjust', 'none');
		text.style.setProperty('text-size-adjust', 'none');
		// clientWidth is integral. Even a fractional pixel, a flex shrink or
		// a different inherited grid font can wrap the last word differently.
		const selectors = ':scope > *, .title, .description, .eyebrow, .footer';
		const originals = content.querySelectorAll<HTMLElement>(selectors);
		text.querySelectorAll<HTMLElement>(selectors).forEach((el, i) => {
			const s = getComputedStyle(originals[i]);
			Object.assign(el.style, {
				boxSizing: s.boxSizing,
				width: s.width,
				maxWidth: 'none',
				flexShrink: '0',
				fontFamily: s.fontFamily,
				fontSize: s.fontSize,
				fontStyle: s.fontStyle,
				fontWeight: s.fontWeight,
				lineHeight: s.lineHeight,
				letterSpacing: s.letterSpacing,
				textWrap: s.textWrap
			});
		});
		shell.append(text);
		shell.style.cssText += ';width:100%;height:100%;--ps-border:transparent;--spatial-emphasis:0%';
		plate.append(shell);
		this.captionBox = rect;
		Object.assign(plate.style, {
			inset: 'auto',
			left: '0',
			top: '0',
			width: rect.width + 'px',
			height: rect.height + 'px',
			transformOrigin: '50% 100%',
			opacity: this.returning ? '0' : '1'
		});
		this.overlay?.append(plate);
		text.scrollTop = content.scrollTop;
		this.caption = plate;
		if (this.returning) this.hide(content);
	}
	begin(target: SpatialHeroRegistration) {
		if (this.returning && target.preview?.hitArea?.matches('.ps-card'))
			this.captureCaption(target.preview.hitArea);
		const page =
			target.canvas.closest('[data-spatial-content-page]') ??
			this.overlay?.parentElement?.querySelector('[data-spatial-content-page]');
		this.matchTrail(page?.querySelector<HTMLElement>('.breadcrumbs'));
		if (page?.animate) {
			this.enteringPage = page.animate([{ opacity: 0 }, { opacity: 1 }], {
				duration: 1000,
				fill: 'both'
			});
			this.enteringPage.pause();
		}
	}
	sample(box: Box, progress: number, clip: number[]) {
		if (this.foreground) {
			// The catalog foreground is a separate canvas above the DOM. Keep
			// neighbouring products visible only outside the traveling frame.
			const l = box.left + clip[3],
				r = box.left + box.width - clip[1];
			const t = box.top + clip[0],
				b = box.top + box.height - clip[2];
			this.foreground.style.clipPath = `polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${l}px ${t}px,${r}px ${t}px,${r}px ${b}px,${l}px ${b}px,${l}px ${t}px)`;
		}
		const heroWeight = this.returning ? 1 - smooth(progress, 0, 0.85) : smooth(progress, 0.3, 1);
		if (this.hero && this.heroBox) {
			// Keep the heading and actions inside the shrinking image. Scale
			// uniformly so the text doesn't reflow or distort in portrait.
			const start = this.heroBox;
			const width = box.width - clip[1] - clip[3];
			const height = box.height - clip[0] - clip[2];
			const scale = Math.min(width / start.width, height / start.height);
			const x = box.left + clip[3] - start.left + (width - start.width * scale) / 2;
			const y = box.top + clip[0] - start.top;
			this.hero.style.transform = `translate3d(${x}px,${y}px,0) scale(${scale})`;
			this.hero.style.opacity = String(heroWeight);
		}
		for (const part of this.suffix) part.style.opacity = String(heroWeight);
		if (this.trailLabel)
			this.trailLabel.style.opacity = String(this.labelOpacity + heroWeight * (1 - this.labelOpacity));
		if (this.trail && this.trailNav && this.trailColour) {
			this.trailNav.style.color = `color-mix(in srgb, ${this.trailColour} ${100 * (1 - heroWeight)}%, var(--flight-trail-colour))`;
		}
		const fade = this.returning ? smooth(progress, 0, 0.78) : smooth(progress, 0.78, 1);
		if (this.peers) this.peers.style.opacity = String(1 - fade);
		for (const output of this.outputs) output.currentTime = 1000 * fade;
		if (this.enteringPage)
			this.enteringPage.currentTime = 1000 * (this.returning ? smooth(progress, 0, 0.65) : fade);
		if (this.caption && this.captionBox) {
			const card = this.captionBox;
			const scale = Math.min(1.15, box.width / card.width);
			this.caption.style.width = box.width / scale + 'px';
			const x = box.left + (box.width - box.width / scale) / 2;
			const y = box.top + box.height - card.height;
			this.caption.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + scale + ')';
			this.caption.style.opacity = String(
				this.returning ? smooth(progress, 0.58, 1) : 1 - smooth(progress, 0, 0.56)
			);
		}
	}
	close(finished: boolean) {
		for (const element of this.disabledDisplays) if (element.isConnected && !element.hidden) element.inert = false;
		for (const { canvas, parent } of this.moved) if (parent.isConnected) parent.append(canvas);
		this.scrollObserver?.disconnect();
		const landing = finished && this.displays.find((display) => display.incoming);
		const overlay = this.overlay;
		if (overlay && landing && this.landingCanvas?.isConnected && !document.hidden) {
			// Keep only the inert, projected display over the first live submission.
			// The renderer and Svelte both commit synchronously after close(). Give
			// the browser a paint before retiring their cover, including on Android.
			const rect = this.landingCanvas.getBoundingClientRect();
			const node = landing.node;
			node.style.transform = 'translate3d(' + rect.left + 'px,' + rect.top + 'px,0)';
			node.style.clipPath = 'none';
			node.style.opacity = '1';
			for (const child of Array.from(overlay.children)) if (child !== node) child.remove();
			const release = () => overlay.remove();
			const timeout = setTimeout(release, 250);
			requestAnimationFrame(() =>
				requestAnimationFrame(() => {
					clearTimeout(timeout);
					release();
				})
			);
		} else overlay?.remove();
		if (this.foreground) this.foreground.style.clipPath = this.previousClip;
		for (const hidden of this.hidden) hidden.cancel();
		this.enteringPage?.cancel();
		for (const fade of this.outputs) {
			if (!finished) {
				fade.cancel();
				continue;
			}
			// Wait for the first new catalog submission before revealing its surface.
			fade.currentTime = 1000;
			requestAnimationFrame(() => requestAnimationFrame(() => fade.cancel()));
		}
	}
}
