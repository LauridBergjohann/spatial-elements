import { panelBackdrop } from './continuousBackdrop.js';
import { panelParts, preparePanel } from './panelParts.js';
import { reserveNavigation } from './navigationState.js';
import { spatialMotion, flightTiming, motionInterval, smoothFade } from '@spatial-elements/core/catalog/transitionTiming';
import { mediaId, matchingImage, sharedImage, visibleArea } from './sharedImage.js';
import {
	advancePortal,
	photoDuration,
	clamp,
	interpolateQuad,
	mix,
	portalDuration,
	portalProgress,
	quadMatrix,
	rectQuad,
	type PortalDriver,
	type Quad
} from '@spatial-elements/core/stage/portalGeometry';
import { backdropProjection, compositions } from '../spatial-element/backdropProjection.js';
import { copyBelow, copyRoom, intentKeys, projectedCorners } from './portalJourney.js';

/** An ordinary link inside a projected SpatialSurface. The receiving page
 * marks a single opaque panel with data-spatial-html-target. */
export interface HtmlTransitionOptions {
	/** ID of the SpatialBackdrop on the source display. */
	backdrop: string;
	/** Language-independent value of the receiving element's data attribute. */
	target: string;
	/** Reuse the visible panel on other links and history visits. Pathname
	 * allows a different query string. Fragments always keep native behaviour. */
	matchLinks?: 'exact' | 'pathname';
	/** Defaults to the link. Return its window when only the title bar is a link. */
	preview?: (link: HTMLAnchorElement) => HTMLElement;
}

// Forward fractions of the same clock in both directions. Keep the
// outgoing page opaque behind the panel throughout the crossfade.
const panelLift = spatialMotion.panel.lift;

const sources = new WeakMap<HTMLAnchorElement, HtmlTransitionOptions>();

export function htmlTransition(link: HTMLAnchorElement, options: HtmlTransitionOptions) {
	sources.set(link, options);
	return {
		update(next: HtmlTransitionOptions) {
			sources.set(link, next);
		},
		destroy() {
			sources.delete(link);
		}
	};
}

export const hasHtmlTransition = (link: HTMLAnchorElement) => sources.has(link);

type Route = { type: string; event?: Event; to: { url: URL } | null; complete: Promise<unknown> };
type Source = {
	hero: HTMLElement;
	panel: HTMLElement;
	backdrop?: HTMLElement;
	target: string;
	photo?: string;
	mediaId?: string;
	sectionId?: string;
};

function printFrame(hero: HTMLElement, placement: string) {
	const surface = hero.querySelector<HTMLElement>('[data-spatial-surface="' + CSS.escape(placement) + '"]');
	return surface?.querySelector<HTMLElement>('[data-spatial-photo]') ?? surface;
}

function returnFrame(hero: HTMLElement, photo: HTMLImageElement) {
	const id = mediaId(photo);
	if (id) {
		const links = Array.from(hero.querySelectorAll<HTMLAnchorElement>('a[data-hero-placement][data-spatial-image-target]'))
			.filter((a) => a.dataset.spatialMediaId === id);
		if (links.length === 1) return printFrame(hero, links[0].dataset.heroPlacement!);
		if (links.length) return;
	}
	const matches = Array.from(hero.querySelectorAll<HTMLElement>('[data-spatial-photo]')).filter(
		(el) => el.dataset.spatialPhoto && new URL(el.dataset.spatialPhoto, location.href).href === photo.src && visibleArea(el)
	);
	return matches.length === 1 ? matches[0] : undefined;
}

// A menu or prose link can share a registered panel without a synthetic click.
function panelFor(stage: HTMLElement, url: URL) {
	if (url.hash || url.origin !== location.origin) return;
	let match: Source | undefined;
	for (const anchor of stage.querySelectorAll<HTMLAnchorElement>('[data-spatial-hero] [data-spatial-surface] a[href]')) {
		const mode = sources.get(anchor)?.matchLinks;
		if (!mode || anchor.hash || anchor.pathname !== url.pathname ||
			(mode === 'exact' && anchor.search !== url.search) || !anchor.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
		const source = identify(anchor, new URL(anchor.href));
		if (!source) continue;
		if (match) return;
		match = source;
	}
	return match;
}

function identify(link: HTMLAnchorElement, url: URL): Source | undefined {
	const options = sources.get(link);
	if (
		(!options && !link.dataset.heroPlacement) ||
		link.href !== url.href ||
		(options && url.hash) ||
		link.origin !== location.origin ||
		link.hasAttribute('download') ||
		(link.target && link.target !== '_self')
	)
		return;
	const hero = link.closest<HTMLElement>('[data-spatial-hero]');

	if (
		!hero ||
		hero.dataset.ready !== 'true' ||
		hero.dataset.progress !== '0.000' ||
		hero.hasAttribute('data-portal-copy') ||
		document.hidden ||
		Math.abs(scrollY) > 1 ||
		matchMedia('(prefers-reduced-motion: reduce)').matches
	)
		return;
	if (!options) {
		const target = link.dataset.heroPlacement!;
		const panel = printFrame(hero, target);
		if (!panel || !visibleArea(panel)) return;
		const { spatialMediaId: mediaId, spatialImageTarget: sectionId } = link.dataset;
		if (mediaId && sectionId) {
			if (url.hash && decodeURIComponent(url.hash.slice(1)) !== sectionId) return;
			projection(panel);
			return { hero, panel, target, mediaId, sectionId };
		}
		if (!panel.dataset.spatialPhoto) return;
		projection(panel);
		return { hero, panel, target, photo: new URL(panel.dataset.spatialPhoto, location.href).href };
	}
	const backdrop = hero.querySelector<HTMLElement>(
		'[data-display][data-spatial-backdrop="' + CSS.escape(options.backdrop) + '"]'
	);
	if (!options.target || !backdrop) return;
	const panel = options.preview?.(link) ?? link;
	if (
		!panel.contains(link) ||
		!hero.contains(panel) ||
		!panel.closest('[data-spatial-surface]') ||
		!panel.offsetWidth ||
		!panel.offsetHeight
	)
		return;
	const bounds = panel.getBoundingClientRect();
	if (
		bounds.right <= 0 ||
		bounds.left >= innerWidth ||
		bounds.bottom <= 0 ||
		bounds.top >= innerHeight
	)
		return;
	projection(panel);
	return { hero, backdrop, panel, target: options.target };
}

function projection(node: HTMLElement) {
	const quad = projectedCorners(node);
	if (!quadMatrix(quad, node.offsetWidth, node.offsetHeight).every(Number.isFinite))
		throw new Error('Invalid surface projection');
	return quad;
}

// Resolve after Kit's layout and scroll pass. Exclude outgoing nodes, even
// when the old route has an outro that keeps its DOM connected.
function targets(id: string) {
	return Array.from(
		document.querySelectorAll<HTMLElement>('[data-spatial-html-target="' + CSS.escape(id) + '"]')
	);
}

const px = (value: number) => value + 'px';

function guard(signal: AbortSignal, finish: () => void) {
	const opts = { signal, capture: true, passive: true };
	for (const type of [
		'pagehide',
		'wheel',
		'pointerdown',
		'touchstart',
		'orientationchange',
		'popstate',
		'hashchange'
	])
		window.addEventListener(type, finish, opts);
	// A video reports its intrinsic size when metadata arrives. Capturing that
	// resize on window would abort the handoff to an article with a teaser.
	window.addEventListener('resize', finish, { signal });
	window.addEventListener(
		'keydown',
		(e) => {
			if (intentKeys.has(e.key)) finish();
		},
		opts
	);
	document.addEventListener('visibilitychange', finish, opts);
	matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', finish, opts);
	const observer = new MutationObserver(finish);
	observer.observe(document.documentElement, {
		attributes: true,
		attributeFilter: ['data-theme', 'data-ps-theme']
	});
	signal.addEventListener('abort', () => observer.disconnect(), { once: true });
}

export class HtmlNavigation {
	private pending?: { event: Event; source: Source; clear: () => void };
	private flight?: HtmlFlight;

	cancelPending() {
		this.pending?.clear();
	}

	begin(route: Route, link: HTMLAnchorElement | undefined, driver: PortalDriver | null, stage?: HTMLElement) {
		this.cancelPending();
		this.flight?.finish();
		if (!driver || !route.to || !route.event || (route.type !== 'link' && route.type !== 'popstate')) return false;
		if (route.type === 'link' && (!link || link.href !== route.to.url.href || link.hasAttribute('download') ||
			(link.target && link.target !== '_self'))) return false;
		try {
			const source = route.type === 'link' && link && (sources.has(link) || link.dataset.heroPlacement)
				? identify(link, route.to.url)
				: stage && panelFor(stage, route.to.url);
			if (!source) return false;
			// Hold the last submitted pose while Kit loads the route. No goto,
			// competing transition, or wait on navigation.complete.
			const release = driver.animatePortal(() => {});
			const abort = new AbortController();
			const clear = () => {
				if (abort.signal.aborted) return;
				abort.abort();
				clearTimeout(timer);
				release();
				this.pending = undefined;
			};
			const timer = setTimeout(clear, 6000);
			this.pending = { source, event: route.event, clear };
			guard(abort.signal, clear);
			void route.complete.then(clear, clear);
			return true;
		} catch {
			this.cancelPending();
			return false;
		}
	}

	capture(route: Route, stage: HTMLElement, driver: PortalDriver | null) {
		const pending = this.pending;
		this.cancelPending();
		if (!pending || pending.event !== route.event || !route.to || !driver) return false;
		const flight = new HtmlFlight(driver, () => {
			this.flight = undefined;
		});
		this.flight = flight;
		try {
			flight.capture(stage, pending.source, route.to.url, route.complete);
		} catch {
			flight.finish();
		}
		// Leave focus, history, scroll and the commit entirely to SvelteKit.
		return true;
	}

	// Only the transferred scene and its existing renderer outlive the page.
	// All stage subscriptions and virtual scrolling end at their normal time.
	releaseStage(dispose: () => void) {
		this.cancelPending();
		if (this.flight) this.flight.cleanup.push(dispose);
		else dispose();
	}
}

function pageColor() {
	for (const node of [document.body, document.documentElement]) {
		const color = getComputedStyle(node).backgroundColor;
		if (color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') return color;
	}
	return 'Canvas';
}

class Flight {
	readonly cleanup: (() => void)[] = [];
	protected abort = new AbortController();
	protected host = document.createElement('div');
	protected root = document.documentElement;
	protected manual = this.root.hasAttribute('data-portal-test');
	constructor(protected done: () => void) {}

	finish = () => {
		if (this.abort.signal.aborted) return;
		this.abort.abort();
		this.done();
		for (const release of this.cleanup.splice(0)) {
			try {
				release();
			} catch {
				/* Continue releasing independent resources. */
			}
		}
		this.host.remove();
	};

	private watchdog?: ReturnType<typeof setTimeout>;
	private watch() {
		clearTimeout(this.watchdog);
		this.watchdog = setTimeout(this.finish, this.manual ? 90000 : 6000);
	}

	open(hero: HTMLElement, target: string) {
		const host = this.host;
		const release = this.finish;
		host.inert = true;
		host.setAttribute('aria-hidden', 'true');
		host.dataset.spatialHtmlFlight = target;
		host.style.cssText =
			'position:fixed;inset:0;pointer-events:none;overflow:clip;z-index:18;isolation:isolate';
		const inherited = getComputedStyle(hero);
		host.style.colorScheme = inherited.colorScheme;
		host.style.fontFamily = inherited.fontFamily;
		for (const key of inherited)
			if (key.startsWith('--')) host.style.setProperty(key, inherited.getPropertyValue(key));
		guard(this.abort.signal, release);
		this.watch();
		this.cleanup.push(() => clearTimeout(this.watchdog));

		return host;
	}

	play(
		driver: PortalDriver,
		url: URL,
		destination: HTMLElement,
		reverse: boolean,
		paint: (t: number, p: number) => void,
		photo = false
	) {
		const release = this.finish,
			host = this.host;
		// Route loading and GPU warm-up must not consume the flight's own deadline.
  this.watch();
  const duration = photo ? photoDuration : portalDuration;
		let elapsed = 0,
			last: number | undefined;

		const draw = (now: number) => {
			try {
				if (location.href !== url.href || !destination.isConnected) return release();
				const manual = this.manual && this.root.hasAttribute('data-portal-step');
				const next = manual
					? clamp(Number(this.root.dataset.portalStep)) * duration
					: advancePortal(elapsed, last === undefined ? 0 : now - last, duration);
				if (
					last !== undefined &&
					manual &&
					next === elapsed &&
					!this.root.hasAttribute('data-portal-swap')
				)
					return;
				last = now;
				elapsed = next;
				const { travel: t, time, motion } = flightTiming(elapsed, duration, reverse);
				paint(time, motion);
				host.dataset.elapsed = String(Math.round(elapsed));
				if (t === 1 && (!manual || this.root.hasAttribute('data-portal-swap'))) release();
			} catch {
				release();
			}
		};
		this.cleanup.unshift(driver.animatePortal(draw));
		draw(performance.now());
	}

	protected wall(
		driver: PortalDriver,
		url: URL,
		frame: HTMLElement,
		image: HTMLImageElement,
		old: HTMLElement[],
		reverse: boolean
	) {
		// Ease the two text layers through the page colour so they never
		// compete with the photograph at the midpoint.
		const wash = document.createElement('div');
		wash.style.cssText = 'position:absolute;inset:0;z-index:24';
		// A projected surface can be transparent. Use the actual document
		// colour from the HTML endpoint for both directions.
		wash.style.backgroundColor = reverse ? old[0].style.backgroundColor : pageColor();
		this.host.append(wash);
		const picture = sharedImage(this.host, frame, image);
		if (!picture) return this.finish();
		this.cleanup.push(picture.reset);
		this.host.dataset.htmlHandoff = '';
		this.play(
			driver,
			url,
			image,
			reverse,
			(t, p) => {
				picture.paint(p);
				wash.style.opacity = String(spatialMotion.photo.wash * Math.sin(Math.PI * p) ** 2);
				for (const node of old) node.style.opacity = String(motionInterval(reverse ? t : 1 - t, spatialMotion.photo.copy));
			},
			true
		);
	}
}
class HtmlFlight extends Flight {
	constructor(
		private driver: PortalDriver,
		done: () => void
	) {
		super(done);
	}
	capture(stage: HTMLElement, source: Source, url: URL, complete: Promise<unknown>) {
		const { hero, backdrop, panel, target } = source;
		const before = new Set(targets(target));
		const rect = hero.getBoundingClientRect();
		const goal = { x: document.documentElement.clientWidth, y: innerHeight };
		if (Math.abs(rect.top) > 1 || Math.abs(rect.left) > 1 || rect.width < 1) return this.finish();
		const room = copyRoom(hero);
		const display =
			backdrop &&
			room.querySelector<HTMLElement>(
				'[data-display][data-spatial-backdrop="' +
					CSS.escape(backdrop.dataset.spatialBackdrop!) +
					'"]'
			)!;
		// Use a path through element children, not a document-wide selector.
		const indices: number[] = [];
		for (let el = panel; el !== hero; el = el.parentElement!)
			indices.unshift(Array.prototype.indexOf.call(el.parentElement!.children, el));
		const preview = indices.reduce((el, i) => el.children[i] as HTMLElement, room);
		if (!preview || !preview.closest('[data-spatial-surface]')) return this.finish();
		const below = copyBelow(stage);
		const host = this.open(hero, target);
		room.style.setProperty('--portal-height', px(rect.height));
		room.dataset.portalRoom = '';
		if (below) host.append(below);
		host.append(room);
		document.body.append(host);
		const release = this.finish;
		if (!this.driver.detachPortal(room)) return release();
		this.cleanup.push(() => this.driver.closePortal(false));
		// Freeze the copy until the real page can be measured. Kit may now
		// destroy Stage, including its original canvas and its scroll bridge.
		const hold = this.driver.animatePortal(() => {});
		this.cleanup.unshift(hold);
		if (!backdrop || !display) {
			void complete
				.then(async () => {
					// Let hash scrolling and any application afterNavigate hooks settle.
					await new Promise(requestAnimationFrame);
					if (this.abort.signal.aborted || location.href !== url.href) return release();
					const id = url.hash ? decodeURIComponent(url.hash.slice(1)) : source.sectionId;
					const section = id ? document.getElementById(id) : document;
					// A partly visible section may still be scrolling. Settle the
					// destination before matching the image, respecting scroll-margin.
					if (url.hash && section instanceof HTMLElement)
						section.scrollIntoView({ behavior: 'instant' });
					const image = section && matchingImage(section, source.photo, source.mediaId);
					if (!image) return release();
					await image.decode();
					if (this.abort.signal.aborted || location.href !== url.href || !image.isConnected)
						return release();
					// Decoding can change the height of content preceding this anchor.
					if (url.hash && section instanceof HTMLElement)
						section.scrollIntoView({ behavior: 'instant' });
					hold();
					this.wall(this.driver, url, preview, image, below ? [room, below] : [room], false);
				})
				.catch(release);
			return;
		}
		const rect0 = panel.getBoundingClientRect();
		const focus = {
			x: clamp((rect0.left + rect0.width / 2) / rect.width) - 0.5,
			y: clamp((rect0.top + rect0.height / 2) / rect.height) - 0.5
		};
		const compose = compositions.get(backdrop);
		void Promise.all([complete, preparePanel(preview)])
			.then(() => {
				if (this.abort.signal.aborted || location.href !== url.href) return release();
				const matches = targets(target).filter((node) => !before.has(node));
				if (matches.length !== 1) return release();
				const destination = matches[0];
				const box = destination.getBoundingClientRect();
				const height = Math.min(innerHeight - box.top, box.height);
				if (box.top < 0 || height <= 0 || !box.width || box.right <= 0 || box.left >= innerWidth)
					return release();
				hold();
				const camera = this.driver.openPortal(
					backdrop.dataset.spatialBackdrop!,
					goal,
					false,
					focus
				);
				if (!camera) return release();
				this.cleanup.unshift(() => camera.release());
				const project = backdropProjection(display, compose);
				const sheet = panelBackdrop(display);
				if (sheet) this.cleanup.push(sheet.reset);
				const surface = preview.closest<HTMLElement>('[data-spatial-surface]')!;
				const others = room.querySelectorAll<HTMLElement>(
					'.copy,.scan,.scroll,.surfaces > [data-spatial-surface]'
				);
				const final = rectQuad(box.left, box.top, box.width, height);
				const style = getComputedStyle(destination);
				const end = {
					radius: style.borderTopLeftRadius,
					color: style.backgroundColor,
					shadow: style.boxShadow
				};
				const hadStyle = destination.hasAttribute('style');
				const saved = ['opacity', 'transform', 'transform-origin', 'clip-path'].map((key) => [
					key,
					destination.style.getPropertyValue(key)
				]);
				this.cleanup.push(() => {
					for (const [key, value] of saved) destination.style.setProperty(key, value);
					if (!hadStyle && destination.style.length === 0) destination.removeAttribute('style');
				});
				destination.style.opacity = '0';
				destination.style.transformOrigin = '0 0';
				const canvas = room.querySelector('canvas')!;

				let handoff: ReturnType<typeof lift> | undefined;
				this.play(this.driver, url, destination, false, (t, p) => {
					display.style.setProperty('--spatial-html-progress', String(p));
					project(goal, p);
					camera.draw(p);
					sheet?.paint(p);
					const fade = String(1 - motionInterval(t, spatialMotion.panel.copy));
					for (const node of others)
						if (node !== surface) node.style.setProperty('--portal-copy', fade);
					canvas.style.setProperty('--portal-bezel', String(1 - motionInterval(t, spatialMotion.panel.bezel)));
					if (below) {
						below.style.translate = '0 ' + px(p * (goal.y - rect.height));
						below.style.opacity = String(1 - motionInterval(t, spatialMotion.panel.below));
					}
					room.style.opacity = String(1 - motionInterval(t, spatialMotion.panel.room));
					if (!handoff && t >= panelLift) {
						handoff = lift(host, preview, destination, final, end, p);
						this.cleanup.push(handoff.reset);
					}
					if (handoff) handoff.paint(p, t, destination, box);
				});
			})
			.catch(release);
	}
}

// Lift at the *current* projection, including the hover transform and the
// hero's canvas offset. Change the crop, never the aspect of either document.
function lift(
	host: HTMLElement,
	preview: HTMLElement,
	destination: HTMLElement,
	final: Quad,
	end: { radius: string; color: string; shadow: string },
	start: number,
	reverse = false
) {
	const origin = projection(preview);
	const width = preview.offsetWidth,
		height = preview.offsetHeight;
	const source = getComputedStyle(preview);
	const shell = document.createElement('div');
	shell.style.cssText =
		'position:absolute;left:0;top:0;overflow:clip;transform-origin:0 0;z-index:25;pointer-events:none';
	shell.style.backgroundColor = end.color;
	const outline = shell.animate(
		[
			{ borderRadius: source.borderTopLeftRadius, boxShadow: source.boxShadow },
			{ borderRadius: end.radius, boxShadow: end.shadow }
		],
		{ duration: 1000, fill: 'both' }
	);
	outline.pause();
	const startRadius = source.borderTopLeftRadius;
	const background = source.backgroundColor;
	host.append(shell);
	if (reverse) preview = preview.cloneNode(true) as HTMLElement;
	shell.append(preview);
	Object.assign(preview.style, {
		position: 'absolute',
		top: '0',
		left: '0',
		margin: '0',
		width: px(width),
		height: px(height),
		transformOrigin: '0 0',
		borderRadius: '0',
		boxShadow: 'none',
		backgroundColor: background,
		transition: 'none',
		transform: 'none'
	});
	const parts = panelParts(host, preview, destination, shell);
	host.dataset.htmlHandoff = '';
	return {
		reset: () => {
			parts?.reset();
			outline.cancel();
			shell.remove();
		},
		paint(p: number, t: number, destination: HTMLElement, box: DOMRect, dock?: Quad) {
			const u = start >= 1 ? 1 : motionInterval(p, [start, 1]);

			const quad = dock ?? interpolateQuad(origin, final, u);
			// Retain the exact 4-corner transform during the lift. The local
			// surface expands to CSS pixels as its perspective disappears.
			const w = mix(width, box.width, u);
			const h = mix(height, final[2].y - final[0].y, u);
			shell.style.width = px(w);
			shell.style.height = px(h);
			const matrix = quadMatrix(quad, w, h);
			shell.style.transform = 'matrix3d(' + matrix.join(',') + ')';
			outline.currentTime = u * 1000;
			parts?.paint(u, px(mix(parseFloat(startRadius) || 0, parseFloat(end.radius) || 0, u)));
			const zoom = box.width < box.height ? w / width : Math.max(w / width, h / height);
			const scale = (quad[1].x - quad[0].x) / box.width;
			preview.style.transform = 'scale(' + zoom + ')';
			// Composite the entire opaque preview over the real panel. Only
			// the top layer fades, so the two contributions always sum to one.
			const amount = smoothFade(t, spatialMotion.panel.crossfade);
			shell.style.opacity = String(1 - amount);
			if (!amount) destination.style.opacity = '0';
			if (amount > 0) {
				const clip = Math.max(0, box.height - (quad[3].y - quad[0].y) / scale);
				destination.style.clipPath = 'inset(0 0 ' + px(clip) + ' 0 round ' + end.radius + ')';
				destination.style.transform =
					'translate(' +
					px(quad[0].x - box.x) +
					',' +
					px(quad[0].y - box.y) +
					') scale(' +
					scale +
					')';
				destination.style.opacity = '1';
				if (t === 1) destination.style.clipPath = 'none';
			}
		}
	};
}

// A regular document has no Stage. The shared layout opts into a return
// before Kit unmounts that document. Resolve the incoming renderer only
// after navigation, without constructing a hidden second scene.
export function registerHtmlStage(node: HTMLElement, get: () => PortalDriver | null) {
	returning?.mount(node, get);
	return () => returning?.unmount(node);
}

export interface HtmlReturnOptions {
	/** Positioned siblings to retain until the scene is ready, back to front. */
	layers?: HTMLElement[];
	/** A marked panel, or the document images that correspond to projected prints. */
	panel?: HTMLElement | null;
	images?: HTMLImageElement[];
}

let returning: ReturnFlight | undefined;

export function returnToSpatial(navigation: Route, options: HtmlReturnOptions = {}): boolean {
	returning?.finish();
	const { to, type } = navigation;
	if (
		!to ||
		(type !== 'link' && type !== 'popstate') ||
		to.url.origin !== location.origin ||
		to.url.hash ||
		document.hidden ||
		!('gpu' in navigator) ||
		!navigator.gpu ||
		matchMedia('(prefers-reduced-motion: reduce)').matches
	)
		return false;
	const layers = options.layers ?? Array.from(document.querySelectorAll<HTMLElement>('[data-spatial-return-layer]'));
	const panel = options.panel === undefined
		? layers.map(layer => layer.matches('[data-spatial-html-target]') ? layer : layer.querySelector<HTMLElement>('[data-spatial-html-target]')).find(Boolean)
		: options.panel;
	const target = panel?.dataset.spatialHtmlTarget;
	const images = options.images ?? layers.flatMap(layer =>
		Array.from(layer.querySelectorAll<HTMLImageElement>('img[data-spatial-media-id], [data-spatial-media-id] img'))
	);
	const photo = images
		.filter((img) => img.naturalWidth && visibleArea(img))
		.sort(
			(a, b) =>
				visibleArea(b) - visibleArea(a) ||
				Number(!!b.closest(':target')) - Number(!!a.closest(':target'))
		)[0];
	if (!layers.length || (!photo && (!target || !panel))) return false;
	const flight = (returning = new ReturnFlight(() => {
		returning = undefined;
	}));
	try {
		if (!flight.capture(navigation.complete, to.url, layers, photo ? undefined : target, photo)) return false;
		reserveNavigation(navigation, 'return');
		return true;
	} catch {
		flight.finish();
		return false;
	}
}

class ReturnFlight extends Flight {
	private scene?: { stage: HTMLElement; driver: () => PortalDriver | null };

	mount(stage: HTMLElement, driver: () => PortalDriver | null) {
		this.scene = { stage, driver };

		// Keep the live navigation above the snapshot, in its own stacking context.
		const layer = stage.querySelector<HTMLElement>('.stage-dom-layer');
		if (layer && this.host.isConnected) {
			this.host.style.zIndex = '29';
			this.host.style.height = '100dvh';
			layer.append(this.host);
			// Kit can restore the scroll position after mounting. Counter the
			// virtual scroll translation until the desk is in its resting pose.
			const pin = () => {
				const transform = layer.style.transform;
				const m = transform && transform !== 'none' ? new DOMMatrix(transform) : null;
				this.host.style.translate = m ? px(-m.m41) + ' ' + px(-m.m42) : '';
			};
			pin();
			const observer = new MutationObserver(pin);
			observer.observe(layer, { attributes: true, attributeFilter: ['style'] });
			this.cleanup.push(() => observer.disconnect());
		}
	}
	unmount(node: HTMLElement) {
		if (this.scene?.stage === node) this.finish();
	}
	capture(
		complete: Promise<unknown>,
		url: URL,
		layers: HTMLElement[],
		target?: string,
		photo?: HTMLImageElement
	) {
		const host = this.open(photo ?? layers[layers.length - 1], target ?? 'image');
		host.dataset.htmlReturn = '';
		const old = document.createElement('div');
		old.style.cssText = 'position:absolute;inset:0;overflow:hidden';
		old.style.backgroundColor = pageColor();
		host.append(old);
		const snapshot = document.createElement('div');
		old.append(snapshot);
		for (const layer of layers) {
			const box = layer.getBoundingClientRect();
			const copy = layer.cloneNode(true) as HTMLElement;
			Object.assign(copy.style, {
				position: 'absolute',
				inset: 'auto',
				left: px(box.left),
				top: px(box.top),
				width: px(box.width),
				margin: '0'
			});
			snapshot.append(copy);
		}
		document.body.append(host);
		// Restore the overview's first row in the snapshot only. Kit keeps
		// the actual history entry (including its original scroll position).
		const rewind =
			target && scrollY > 0
				? snapshot.animate(
						[{ transform: 'translateY(0)' }, { transform: 'translateY(' + px(scrollY) + ')' }],
						{ duration: spatialMotion.panel.rewind(scrollY), easing: 'ease-out', fill: 'forwards' }
					)
				: undefined;
		if (rewind) this.cleanup.push(() => rewind.cancel());
		const endpoint = photo
			? matchingImage(old, photo.src, mediaId(photo))
			: old.querySelector<HTMLElement>('[data-spatial-html-target="' + CSS.escape(target!) + '"]');
		if (!endpoint) {
			this.finish();
			return false;
		}
		const release = this.finish;
		let request = 0;
		this.cleanup.push(() => cancelAnimationFrame(request));
		const ready = () => {
			if (this.abort.signal.aborted || location.href !== url.href) return release();
			try {
				const stage = this.scene?.stage;
				if (stage?.dataset.stageState === 'fallback') return release();
				const hero = stage?.querySelector<HTMLElement>(
					'[data-spatial-hero][data-ready="true"]:not([data-portal-copy])'
				);
				const driver = this.scene?.driver();
				if (!hero || !driver || !hero.querySelector('canvas.loaded')) {
					request = requestAnimationFrame(ready);
					return;
				}
				if (hero.dataset.progress !== '0.000' || Math.abs(hero.getBoundingClientRect().top) > 1)
					return release();
				if (endpoint instanceof HTMLImageElement) {
					const frame = returnFrame(hero, endpoint);
					if (!frame || !visibleArea(frame)) return release();
					return this.wall(driver, url, frame, endpoint, [old], true);
				}
				const link = Array.from(hero.querySelectorAll('a')).find(
					(link) => sources.get(link)?.target === target
				);
				const source = link && identify(link, new URL(link.href));
				if (!source?.backdrop) return release();
				const display = source.backdrop;
				void preparePanel(source.panel)
					.then(() => {
						if (this.abort.signal.aborted || location.href !== url.href || !hero.isConnected) return release();
						this.dock(driver, url, old, endpoint, source.hero, source.panel, display);
					})
					.catch(release);
			} catch {
				release();
			}
		};
		void Promise.all([complete, rewind?.finished]).then(() => {
			if (!this.abort.signal.aborted) request = requestAnimationFrame(ready);
		}, release);
		return true;
	}

	private dock(
		driver: PortalDriver,
		url: URL,
		old: HTMLElement,
		destination: HTMLElement,
		hero: HTMLElement,
		preview: HTMLElement,
		display: HTMLElement
	) {
		const goal = { x: document.documentElement.clientWidth, y: innerHeight };
		const box = destination.getBoundingClientRect();
		const height = Math.min(box.height, innerHeight - box.top);
		if (box.top < 0 || height <= 0 || !box.width) return this.finish();
		const style = getComputedStyle(destination);
		const end = {
			radius: style.borderTopLeftRadius,
			color: style.backgroundColor,
			shadow: style.boxShadow
		};
		const rect = hero.getBoundingClientRect();
		const area = preview.getBoundingClientRect();
		const camera = driver.openPortal(display.dataset.spatialBackdrop!, goal, true, {
			x: clamp((area.left + area.width / 2) / rect.width) - 0.5,
			y: clamp((area.top + area.height / 2) / rect.height) - 0.5
		});
		if (!camera) return this.finish();
		this.cleanup.unshift(() => camera.release());
		const project = backdropProjection(display, compositions.get(display));
		const sheet = panelBackdrop(display);
		if (sheet) this.cleanup.push(sheet.reset);
		const surface = preview.closest('[data-spatial-surface]');
		const others = Array.from(
			hero.querySelectorAll<HTMLElement>('.copy,.scan,.scroll,.surfaces > [data-spatial-surface]')
		).filter((n) => n !== surface);
		const canvas = hero.querySelector('canvas')!;
		const below = Array.from(
			hero.closest('.stage')!.querySelectorAll<HTMLElement>('[data-spatial-hero-placeholder] ~ *')
		).filter((n) => n.getBoundingClientRect().top < innerHeight);
		for (const row of below) {
			const { translate, opacity } = row.style;
			this.cleanup.push(() => Object.assign(row.style, { translate, opacity }));
		}
		hero.dataset.portalRoom = '';
		const saved = preview.style.opacity;
		this.cleanup.push(() => {
			if (hero.isConnected) project(goal, 0);
			delete hero.dataset.portalRoom;
			hero.style.removeProperty('--portal-height');
			display.style.removeProperty('--spatial-html-progress');
			canvas.style.removeProperty('--portal-bezel');
			for (const node of others) node.style.removeProperty('--portal-copy');
			preview.style.opacity = saved;
		});
		// Project once at the same lens position where the forward
		// animation lifts. The final few frames use the real surface.
		const start = portalProgress(panelLift * portalDuration);
		camera.draw(start);
		const handoff = lift(
			this.host,
			preview,
			destination,
			rectQuad(box.x, box.y, box.width, height),
			end,
			start,
			true
		);
		delete this.host.dataset.htmlHandoff;
		let docked = false;
		this.cleanup.push(() => {
			if (!docked) handoff.reset();
		});
		preview.style.opacity = '0';
		destination.style.transformOrigin = '0 0';
		this.play(driver, url, destination, true, (t, p) => {
			display.style.setProperty('--spatial-html-progress', String(p));
			project(goal, p);
			camera.draw(p);
			sheet?.paint(p);
			for (const node of others)
				node.style.setProperty('--portal-copy', String(1 - motionInterval(t, spatialMotion.panel.copy)));
			canvas.style.setProperty('--portal-bezel', String(1 - motionInterval(t, spatialMotion.panel.bezel)));
			old.style.opacity = String(motionInterval(t, spatialMotion.panel.returnPage));
			for (const row of below) {
				row.style.translate = '0 ' + px(p * (goal.y - rect.height));
				row.style.opacity = String(1 - motionInterval(t, spatialMotion.panel.below));
			}
			if (docked) return;
			// Warm the live window behind the travelling shell. Follow its
			// projection during the overlap so there is never an empty frame.
			const landing = t <= panelLift;
			if (landing) preview.style.opacity = saved;
			if (t <= spatialMotion.panel.dock) {
				docked = true;
				handoff.reset();
				this.host.dataset.htmlHandoff = '';
			} else {
				handoff.paint(p, t, destination, box, landing ? projection(preview) : undefined);
			}
		});
	}
}
