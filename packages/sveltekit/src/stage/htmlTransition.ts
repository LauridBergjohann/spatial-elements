import {
	advancePortal,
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
	/** Defaults to the link. Return its window when only the title bar is a link. */
	preview?: (link: HTMLAnchorElement) => HTMLElement;
}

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
type Source = { hero: HTMLElement; panel: HTMLElement; backdrop: HTMLElement; target: string };

function identify(link: HTMLAnchorElement, url: URL): Source | undefined {
	const options = sources.get(link);
	if (
		!options?.target ||
		!options.backdrop ||
		link.href !== url.href ||
		url.hash ||
		link.origin !== location.origin ||
		link.hasAttribute('download') ||
		(link.target && link.target !== '_self')
	)
		return;
	const hero = link.closest<HTMLElement>('[data-spatial-hero]');
	const backdrop = hero?.querySelector<HTMLElement>(
		'[data-display][data-spatial-backdrop="' + CSS.escape(options.backdrop) + '"]'
	);
	if (
		!hero ||
		!backdrop ||
		hero.dataset.ready !== 'true' ||
		hero.dataset.progress !== '0.000' ||
		hero.hasAttribute('data-portal-copy') ||
		document.hidden ||
		Math.abs(scrollY) > 1 ||
		matchMedia('(prefers-reduced-motion: reduce)').matches
	)
		return;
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

const ramp = (t: number, from: number, to: number) => clamp((t - from) / (to - from));
const px = (value: number) => value + 'px';

function guard(signal: AbortSignal, finish: () => void) {
	const opts = { signal, capture: true, passive: true };
	for (const type of [
		'pagehide',
		'wheel',
		'pointerdown',
		'touchstart',
		'resize',
		'orientationchange',
		'popstate',
		'hashchange'
	])
		window.addEventListener(type, finish, opts);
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

	begin(route: Route, link: HTMLAnchorElement | undefined, driver: PortalDriver | null) {
		this.cancelPending();
		this.flight?.finish();
		if (!driver || !link || route.type !== 'link' || !route.event || !route.to) return false;
		try {
			const source = identify(link, route.to.url);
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

class HtmlFlight {
	readonly cleanup: (() => void)[] = [];
	private abort = new AbortController();
	private host = document.createElement('div');
	private root = document.documentElement;
	private manual = this.root.hasAttribute('data-portal-test');
	constructor(
		private driver: PortalDriver,
		private done: () => void
	) {}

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

	capture(stage: HTMLElement, source: Source, url: URL, complete: Promise<unknown>) {
		const { hero, backdrop, panel, target } = source;
		const before = new Set(targets(target));
		const rect = hero.getBoundingClientRect();
		const goal = { x: document.documentElement.clientWidth, y: innerHeight };
		if (Math.abs(rect.top) > 1 || Math.abs(rect.left) > 1 || rect.width < 1) return this.finish();
		const room = copyRoom(hero);
		const display = room.querySelector<HTMLElement>(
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
		const host = this.host;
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
		room.style.setProperty('--portal-height', px(rect.height));
		room.dataset.portalRoom = '';
		if (below) host.append(below);
		host.append(room);
		document.body.append(host);
		const release = this.finish;
		guard(this.abort.signal, release);
		const timeout = setTimeout(release, this.manual ? 90000 : 6000);
		this.cleanup.push(() => clearTimeout(timeout));
		if (!this.driver.detachPortal(room)) return release();
		this.cleanup.push(() => this.driver.closePortal(false));
		// Freeze the copy until the real page can be measured. Kit may now
		// destroy Stage, including its original canvas and its scroll bridge.
		const hold = this.driver.animatePortal(() => {});
		this.cleanup.unshift(hold);
		const rect0 = panel.getBoundingClientRect();
		const focus = {
			x: clamp((rect0.left + rect0.width / 2) / rect.width) - 0.5,
			y: clamp((rect0.top + rect0.height / 2) / rect.height) - 0.5
		};
		const compose = compositions.get(backdrop);
		void complete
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
				let elapsed = 0,
					last: number | undefined;
				let handoff: ReturnType<typeof lift> | undefined;
				const draw = (now: number) => {
					try {
						if (location.href !== url.href || !destination.isConnected) return release();
						const manual = this.manual && this.root.hasAttribute('data-portal-step');
						const next = manual
							? clamp(Number(this.root.dataset.portalStep)) * portalDuration
							: advancePortal(elapsed, last === undefined ? 0 : now - last);
						if (
							last !== undefined &&
							manual &&
							next === elapsed &&
							!this.root.hasAttribute('data-portal-swap')
						)
							return;
						last = now;
						elapsed = next;
						const t = elapsed / portalDuration;
						const p = portalProgress(elapsed);
						display.style.setProperty('--spatial-html-progress', String(p));
						project(goal, p);
						camera.draw(p);
						const fade = String(1 - ramp(t, 0, 0.26));
						for (const node of others)
							if (node !== surface) node.style.setProperty('--portal-copy', fade);
						canvas.style.setProperty('--portal-bezel', String(1 - ramp(t, 0.66, 0.92)));
						if (below) {
							below.style.translate = '0 ' + px(p * (goal.y - rect.height));
							below.style.opacity = String(1 - ramp(t, 0.45, 0.68));
						}
						room.style.opacity = String(1 - ramp(t, 0.55, 0.72));
						if (!handoff && t >= 0.32) {
							handoff = lift(host, preview, final, end, p);
							this.cleanup.push(handoff.reset);
						}
						if (handoff) handoff.paint(p, t, destination, box);
						host.dataset.elapsed = String(Math.round(elapsed));
						if (t === 1 && (!manual || this.root.hasAttribute('data-portal-swap'))) release();
					} catch {
						release();
					}
				};
				this.cleanup.unshift(this.driver.animatePortal(draw));
				draw(performance.now());
			})
			.catch(release);
	}
}

// Lift at the *current* projection, including the hover transform and the
// hero's canvas offset. Change the crop, never the aspect of either document.
function lift(
	host: HTMLElement,
	preview: HTMLElement,
	final: Quad,
	end: { radius: string; color: string; shadow: string },
	start: number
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
	const background = source.backgroundColor;
	host.append(shell);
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
		transition: 'none'
	});
	host.dataset.htmlHandoff = '';
	return {
		reset: () => outline.cancel(),
		paint(p: number, t: number, destination: HTMLElement, box: DOMRect) {
			const u = start >= 1 ? 1 : ramp(p, start, 1);
			const quad = interpolateQuad(origin, final, u);
			// Retain the exact 4-corner transform during the lift. The local
			// surface expands to CSS pixels as its perspective disappears.
			const w = mix(width, box.width, u);
			const h = mix(height, final[2].y - final[0].y, u);
			shell.style.width = px(w);
			shell.style.height = px(h);
			shell.style.transform = 'matrix3d(' + quadMatrix(quad, w, h).join(',') + ')';
			outline.currentTime = u * 1000;
			preview.style.transform = 'scale(' + Math.max(w / width, h / height) + ')';
			preview.style.opacity = String(1 - ramp(t, 0.54, 0.744));
			// At reveal the lens is frontal. Keep the real panel in normal
			// flow and expose only a viewport's worth of its top rows.
			const amount = ramp(t, 0.714, 0.89);
			shell.style.opacity = String(1 - amount);
			if (amount > 0) {
				const scale = (quad[1].x - quad[0].x) / box.width;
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
