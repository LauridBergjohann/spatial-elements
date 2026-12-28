import {
	clamp, interpolateQuad, portalDuration, portalProgress, quadMatrix, rectQuad,
	type PortalCamera, type PortalDriver, type Quad
} from '@spatial-elements/core/stage/portalGeometry';
import { backdropProjection, compositions } from '../spatial-element/backdropProjection.js';

type Pair = { home: string; destination: string; id: string; item: string; width: number; height: number };
type Plan = { pair: Pair; reverse: boolean; start: number; requested: number; skip: boolean };
type Route = { from: URL; to: URL; type: string; anchor?: HTMLAnchorElement; time?: number };
const required = (root: ParentNode, selector: string) => {
	const node = root.querySelector<HTMLElement>(selector);
	if (!node) throw new Error('Missing portal endpoint ' + selector);
	return node;
};

// Zero-area probes include every ancestor transform, transform-origin, page
// offset and the current hover scale, including an in-flight CSS transition.
export function projectedCorners(node: HTMLElement): Quad {
	const previous = node.style.position;
	if (getComputedStyle(node).position === 'static') node.style.position = 'relative';
	const probes = rectQuad(-node.clientLeft, -node.clientTop, node.offsetWidth, node.offsetHeight).map(({ x, y }) => {
		const probe = document.createElement('span');
		probe.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:0;height:0;pointer-events:none`;
		node.append(probe);
		return probe;
	});
	try {
		return probes.map(probe => {
			const { x, y } = probe.getBoundingClientRect();
			return { x, y };
		}) as Quad;
	} finally {
		probes.forEach(probe => probe.remove());
		node.style.position = previous;
	}
}

function view(hero: HTMLElement, pair: Pair) {
	const backdrop = required(hero, '[data-spatial-backdrop="' + CSS.escape(pair.id) + '"]');
	const item = required(hero, '[data-portal-item="' + CSS.escape(pair.item) + '"]');
	return { backdrop, hero, item };
}

function mounted(stage: HTMLElement, pair: Pair) {
	const hero = required(stage, '[data-spatial-hero]:not([data-portal-copy])');
	return view(hero, pair);
}

type View = ReturnType<typeof view>;

function copyHero(source: View, pair: Pair) {
	const hero = source.hero.cloneNode(true) as HTMLElement;
	hero.dataset.portalCopy = '';
	hero.inert = true;
	hero.setAttribute('aria-hidden', 'true');
	hero.removeAttribute('data-catalog-transition-dom');
	hero.querySelector('.model-links')?.remove();
	hero.querySelector('[data-portal-prepare]')?.remove();
	for (const node of hero.querySelectorAll('a,button')) node.removeAttribute('href');
	// A temporary illustration and the new route can coexist for a frame.
	const refs = hero.querySelectorAll('[href],[fill]');
	for (const node of hero.querySelectorAll('[id]')) {
		const old = node.id;
		node.id = 'portal-' + old;
		for (const ref of refs) {
			if (ref.getAttribute('href') === '#' + old) ref.setAttribute('href', '#' + node.id);
			if (ref.getAttribute('fill') === 'url(#' + old + ')') ref.setAttribute('fill', 'url(#' + node.id + ')');
		}
	}
	return view(hero, pair);
}

const intentKeys = new Set(['Escape','Tab','Enter',' ','PageDown','PageUp','Home','End','ArrowDown','ArrowUp','ArrowLeft','ArrowRight']);

export class PortalNavigation {
	private pair?: Pair;
	private plan?: Plan;
	private active?: PortalJourney;

	cancel() {
		this.plan = undefined;
		this.active?.dispose();
		this.active = undefined;
	}

	begin({ from, to, type, anchor, time }: Route) {
		this.cancel();
		const pair = this.pair;
		this.pair = undefined;
		if (from.origin !== to.origin || to.hash) return false;
		const reverse = (type === 'popstate' || type === 'link') && !!pair && from.pathname === pair.destination && to.pathname === pair.home;
		const trigger = type === 'link' && anchor?.href === to.href ? anchor : undefined;
		const id = trigger?.dataset.portalTrigger;
		const item = trigger?.querySelector<HTMLElement>('[data-portal-item]')?.dataset.portalItem;
		const selected = reverse ? pair : id && item ? {
			id, item, home: from.pathname, destination: to.pathname, width: innerWidth, height: innerHeight
		} : undefined;
		if (!selected) return false;
		const skip = innerWidth < 720 || innerWidth <= innerHeight || innerWidth !== selected.width ||
			innerHeight !== selected.height || Math.abs(scrollY) > 1 || document.hidden ||
			matchMedia('(prefers-reduced-motion: reduce)').matches;
		// Queueing an input during a busy frame is not a slow route. Keep
		// the activation deadline but measure data latency from Kit's request.
		const requested = performance.now();
		this.plan = { pair: selected, reverse, start: time || requested, requested, skip };
		return true;
	}

	// Called synchronously once Kit has data. Returning a boolean never holds
	// the route commit or prolongs the scroll controller's navigation token.
	capture(stage: HTMLElement, driver: PortalDriver | undefined, complete: Promise<unknown>) {
		const plan = this.plan;
		this.plan = undefined;
		if (!plan) return false;
		if (!driver || plan.skip || performance.now() - plan.requested > 160) return true;
		try {
			const source = mounted(stage, plan.pair);
			if (source.hero.dataset.progress !== '0.000' || !source.item.getClientRects().length ||
				source.backdrop.querySelector('[data-portal-decoded="false"]') ||
				(!plan.reverse && (!source.backdrop.hasAttribute('data-display') || source.hero.dataset.ready !== 'true'))) return true;
			const journey = new PortalJourney(stage, driver, source, plan, () => {
				if (this.active === journey) this.active = undefined;
			});
			this.active = journey;
			void complete.catch(() => journey.dispose(false));
		} catch { driver.closePortal(false); }
		return true;
	}

	restore() {
		const journey = this.active;
		if (!journey) return;
		try {
			if (!journey.start()) return;
			if (!journey.plan.reverse) this.pair = journey.plan.pair;
		} catch {
			journey.dispose(false);
		}
	}
}

class PortalJourney {
	private root = document.documentElement;
	private overlay = document.createElement('div');
	private actor: HTMLElement;
	private source: View;
	private origin: Quad;
	private camera?: PortalCamera;
	private cleanups: (() => void)[] = [];
	private abort = new AbortController();
	private disposed = false;
	private manual;
	private depth;
	private composed;
	private timer;

	constructor(private stage: HTMLElement, private driver: PortalDriver, view: View, readonly plan: Plan, private onDispose: () => void) {
		const { pair, reverse } = plan;
		this.manual = this.root.hasAttribute('data-portal-test') && this.root.hasAttribute('data-portal-step');
		this.composed = compositions.get(view.backdrop);
		const style = getComputedStyle(view.backdrop);
		this.depth = ['--backdrop-x','--backdrop-y'].map(key => Number(style.getPropertyValue(key)) || 0);
		const item = view.item;
		this.origin = projectedCorners(item);
		if (this.origin.some(({x,y}) => x < 0 || y < 0 || x > innerWidth || y > innerHeight))
			throw new Error('Clipped shared item');
		this.source = copyHero(view, pair);
		this.actor = item.cloneNode(true) as HTMLElement;
		const font = getComputedStyle(item);
		Object.assign(this.actor.style, {
			position: 'absolute', top: '0', left: '0', margin: '0', transformOrigin: '0 0',
			fontFamily: font.fontFamily, fontWeight: font.fontWeight, fontSize: font.fontSize,
			width: item.offsetWidth+'px', height: item.offsetHeight+'px', transition: 'none'
		});
		this.overlay.dataset.portalFlight = reverse ? 'return' : 'forward';
		this.overlay.setAttribute('aria-hidden', 'true');
		this.overlay.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:1';
		this.overlay.inert = true;
		this.overlay.append(this.actor);
		if (!reverse && !driver.detachPortal(this.source.hero)) throw new Error('Missing active desk');
		this.root.dataset.spatialPortal = pair.id;
		this.root.dataset.portalDirection = this.overlay.dataset.portalFlight;
		const finish = () => this.dispose();
		const opts = { signal: this.abort.signal, capture: true, passive: true };
		for (const type of ['wheel','touchstart','pointerdown','resize','pagehide','orientationchange'])
			window.addEventListener(type, finish, opts);
		window.addEventListener('keydown', e => { if (intentKeys.has(e.key)) finish(); }, opts);
		window.addEventListener('focusin', e => {
			if (e.target instanceof HTMLElement && e.target !== document.body && e.target.matches('a,button,input,textarea,select,[tabindex]') &&
				!e.target.hasAttribute('data-catalog-restoring-focus')) finish();
		}, opts);
		document.addEventListener('visibilitychange', finish, opts);
		matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', finish, opts);
		const theme = () => this.root.dataset.theme ?? this.root.dataset.psTheme;
		const initialTheme = theme();
		const observer = new MutationObserver(() => { if (theme() !== initialTheme) finish(); });
		observer.observe(this.root, { attributes: true, attributeFilter: ['data-theme', 'data-ps-theme'] });
		this.cleanups.push(() => observer.disconnect());
		this.timer = setTimeout(finish, this.manual ? 90000 : 1500);
	}

	private hide(view: View) {
		const owner = view.item;
		const original = owner.style.visibility;
		owner.style.visibility = 'hidden';
		this.cleanups.push(() => { owner.style.visibility = original; });
	}

	start() {
		const { reverse, pair, start } = this.plan;
		if (this.disposed) return false;
		const target = mounted(this.stage, pair);
		// Avoid laying out a second desk during the route commit.
		required(this.stage, '.stage-dom-layer').append(this.source.hero);
		const room = reverse ? target : this.source;
		const hero = reverse ? this.source : target;
		const rect = hero.hero.getBoundingClientRect();
		const goal = { x: rect.width, y: rect.height };
		if (!rect.width || !rect.height || Math.abs(rect.top) > 1 || Math.abs(rect.left) > 1 ||
			innerWidth !== pair.width || innerHeight !== pair.height || Math.abs(scrollY) > 1 ||
			(!this.manual && performance.now() - start > portalDuration / 2)) {
			this.dispose(false);
			return false;
		}
		this.camera = this.driver.openPortal(pair.id, goal, reverse);
		if (!this.camera || !target.item.getClientRects().length) {
			this.dispose(false);
			return false;
		}
		const final = projectedCorners(target.item);
		const [a,b] = reverse ? [final, this.origin] : [this.origin, final];
		const project = backdropProjection(room.backdrop, this.composed);
		const scene = required(hero.hero, '.scene');
		const backdrop = hero.backdrop;
		const prior = backdrop.style.visibility;
		this.hide(room);
		this.hide(hero);
		room.hero.dataset.portalRoom = '';
		hero.hero.dataset.portalDestination = '';
		backdrop.style.visibility = 'hidden';
		scene.append(this.overlay);
		this.cleanups.push(() => {
			backdrop.style.visibility = prior;
			delete room.hero.dataset.portalRoom;
			delete hero.hero.dataset.portalDestination;
			room.hero.style.removeProperty('--portal-height');
			room.hero.style.removeProperty('--portal-copy');
			room.hero.style.removeProperty('--portal-bezel');
			hero.hero.style.removeProperty('--portal-reveal');
			hero.hero.style.removeProperty('--portal-time');
			room.backdrop.style.removeProperty('--backdrop-x');
			room.backdrop.style.removeProperty('--backdrop-y');
			if (reverse) project(goal, 0);
		});
		const camera = this.camera;
		// The first paint must still show the clicked pose after a cold route
		// mount. Fit the full path into the remaining activation budget.
		const mountedAt = this.manual ? 0 : performance.now() - start;
		let last = -1;
		const paint = (now: number) => {
			if (this.disposed) return;
			try {
				const manual = this.manual && this.root.hasAttribute('data-portal-step');
				const elapsed = manual ? clamp(Number(this.root.dataset.portalStep)) * portalDuration : now - start;
				if (manual && elapsed === last && !this.root.hasAttribute('data-portal-swap')) return;
				last = elapsed;
				const p = portalProgress(elapsed, reverse, mountedAt);
				const complete = elapsed >= portalDuration;
				const reveal = clamp((p - 0.18) / 0.76);
				const roomOpacity = clamp(1 - p / 0.24);
				room.hero.style.setProperty('--portal-copy', String(roomOpacity));
				room.hero.style.setProperty('--portal-bezel', String(clamp((1 - p) * 3)));
				hero.hero.style.setProperty('--portal-reveal', String(reveal));
				// Staggered reveals use elapsed time, independent of the camera easing.
				const t = clamp(elapsed / portalDuration);
				hero.hero.style.setProperty('--portal-time', String(reverse ? 1 - t : t));
				if (reverse) {
					for (const node of [scene, room.backdrop]) {
						node.style.setProperty('--backdrop-x', String(this.depth[0] * p));
						node.style.setProperty('--backdrop-y', String(this.depth[1] * p));
					}
				}
				project(goal, p);
				camera.draw(p);
				const corners = interpolateQuad(a, b, p);
				const matrix = quadMatrix(corners, parseFloat(this.actor.style.width), parseFloat(this.actor.style.height));
				this.actor.style.transform = 'matrix3d(' + matrix.join(',') + ')';
				this.overlay.dataset.progress = p.toFixed(5);
				this.overlay.dataset.elapsed = String(Math.round(elapsed));
				if (complete && (!manual || this.root.hasAttribute('data-portal-swap'))) this.dispose();
			} catch { this.dispose(false); }
		};
		this.cleanups.push(this.driver.animatePortal(paint));
		paint(performance.now());
		return !this.disposed;
	}

	dispose(retain = true) {
		if (this.disposed) return;
		this.disposed = true;
		this.onDispose();
		this.abort.abort();
		clearTimeout(this.timer);
		this.camera?.release();
		for (const cleanup of this.cleanups.reverse()) cleanup();
		this.source.hero.remove();
		this.overlay.remove();
		this.driver.closePortal(retain && !this.plan.reverse);
		delete this.root.dataset.spatialPortal;
		delete this.root.dataset.portalDirection;
	}
}
