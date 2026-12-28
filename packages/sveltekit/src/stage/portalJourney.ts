import { flushSync } from 'svelte';
import {
	advancePortal, clamp, interpolateQuad, portalDuration, portalPathDuration, portalProgress, quadMatrix, rectQuad,
	type PortalCamera, type PortalDriver, type Quad
} from '@spatial-elements/core/stage/portalGeometry';
import { backdropProjection, compositions } from '../spatial-element/backdropProjection.js';

import type { SpatialScene } from '@spatial-elements/core/spatial-element/spatialContent';

export const portalReturnContext = Symbol('portal-return');
export type RegisterReturn = (room: SpatialScene) => () => void;

type Pair = { home: string; destination: string; id: string; item: string; width: number; height: number };
// The browser can keep moving the desk while Kit fetches and mounts the
// destination. The live lens takes over at this exact magnification.
function opticalZoom(elapsed: number, progress = 0) {
	const ms = Math.min(4 * portalDuration, elapsed);
	return 1 + 0.65 * ms / (750 + ms) * (1 - progress) ** 2;
}
function zoom(scene: HTMLElement, start: number) {
	// Continue the same diminishing motion if the first route request
	// outlasts the nominal shot, without ever zooming through the display.
	const segment = (delay: number, duration: number) => {
		const keys = Array.from({ length: 25 }, (_, i) => ({
			scale: String(opticalZoom(delay + duration * i / 24))
		}));
		const flight = scene.animate(keys, { delay, duration, fill: delay ? 'forwards' : 'both' });
		flight.startTime = start;
		return flight;
	};
	return [segment(0, portalDuration), segment(portalDuration, 3 * portalDuration)];
}

const exitDuration = 240;
function departures(scene: HTMLElement, start?: number) {
	return Array.from(scene.querySelectorAll<HTMLElement>('[data-portal-exit]'), node => {
		const shift = node.dataset.portalExit === 'right' ? '22%' : '0%';
		const animation = node.animate([{ opacity: 1, translate: '0%' }, { opacity: 0, translate: shift }],
			{ duration: exitDuration, easing: 'ease-out', fill: 'both' });
		if (start === undefined) animation.pause();
		else animation.startTime = start;
		return animation;
	});
}

// Menu links and history navigation use the same projected window as a
// direct click. Never treat another origin or a fragment as a portal.
function triggerFor(stage: HTMLElement, to: URL) {
	return Array.from(stage.querySelectorAll<HTMLAnchorElement>('[data-spatial-hero]:not([data-portal-copy]) a[data-portal-trigger]'))
		.find(link => link.origin === to.origin && link.pathname === to.pathname && !link.hash);
}

type Plan = { pair: Pair; reverse: boolean; start: number; skip: boolean };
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
	private press?: { anchor: HTMLAnchorElement; animations: Animation[]; timer: ReturnType<typeof setTimeout> };

	// Run in capture phase, before routing, layout measurement or the next
	// renderer callback. Do not hijack native navigation or modified clicks.
	activate(event: MouseEvent, stage: HTMLElement) {
		if (event.button || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
			innerWidth < 720 || innerWidth <= innerHeight || Math.abs(scrollY) > 1 || document.hidden ||
			document.documentElement.hasAttribute('data-portal-test') ||
			matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const anchor = event.composedPath().find(node => node instanceof HTMLAnchorElement);
		if (!(anchor instanceof HTMLAnchorElement) || anchor.origin !== location.origin ||
			anchor.hash || anchor.hasAttribute('download') || (anchor.target && anchor.target !== '_self')) return;
		const scene = triggerFor(stage, new URL(anchor.href))?.closest<HTMLElement>('.scene');
		if (!scene?.closest('[data-progress="0.000"]')) return;
		this.launch(anchor, scene, event.timeStamp || performance.now());
	}

	private launch(anchor: HTMLAnchorElement, scene: HTMLElement, start: number) {
		this.releasePress();
		const animations = [...zoom(scene, start), ...departures(scene, start)];
		// A prevented click may never be claimed by the router.
		const timer = setTimeout(() => this.releasePress(), 250);
		this.press = { anchor, animations, timer };
	}

	private releasePress() {
		if (!this.press) return;
		clearTimeout(this.press.timer);
		this.press.animations.forEach(animation => animation.cancel());
		this.press = undefined;
	}

	get firstPaint() { return this.active?.firstPaint; }

	cancel(next?: HTMLAnchorElement | URL) {
		this.plan = undefined;
		if (this.press?.anchor.href !== next?.href) this.releasePress();
		this.active?.dispose();
		this.active = undefined;
	}

	begin({ from, to, type, anchor, time }: Route, stage: HTMLElement) {
		this.cancel(to);
		let pair = this.pair;
		this.pair = undefined;
		if (from.origin !== to.origin || to.hash) return false;
		// A direct URL, a reload and the menu have no previous flight to reverse.
		const room = stage.querySelector<HTMLElement>('[data-spatial-backdrop][data-portal-home]');
		const home = room?.dataset.portalHome;
		if (room && home && URL.canParse(home, from) && new URL(home, from).origin === to.origin && new URL(home, from).pathname === to.pathname) {
			const item = room.closest('[data-spatial-hero]')?.querySelector<HTMLElement>('[data-portal-item]')?.dataset.portalItem;
			const id = room.dataset.spatialBackdrop;
			if (item && id) pair = { home: to.pathname, destination: from.pathname, item, id, width: innerWidth, height: innerHeight };
		}
		const reverse = (type === 'popstate' || type === 'link') && !!pair && from.pathname === pair.destination && to.pathname === pair.home;
		const trigger = !reverse && (type === 'link' || type === 'popstate' || type === 'goto') ? triggerFor(stage, to) : undefined;
		const id = trigger?.dataset.portalTrigger;
		const item = trigger?.querySelector<HTMLElement>('[data-portal-item]')?.dataset.portalItem;
		const selected = reverse ? pair : id && item ? {
			id, item, home: from.pathname, destination: to.pathname, width: innerWidth, height: innerHeight
		} : undefined;
		if (!selected) return false;
		const skip = innerWidth < 720 || innerWidth <= innerHeight || innerWidth !== selected.width ||
			innerHeight !== selected.height || Math.abs(scrollY) > 1 || document.hidden ||
			matchMedia('(prefers-reduced-motion: reduce)').matches;
		const start = time || performance.now();
		this.plan = { pair: selected, reverse, start, skip };
		if (skip) this.releasePress();
		else if (trigger && !document.documentElement.hasAttribute('data-portal-test')) {
			const scene = trigger.closest<HTMLElement>('.scene');
			if (!this.press && scene) this.launch(anchor ?? trigger, scene, start);
			if (this.press) clearTimeout(this.press.timer);
		}
		return true;
	}

	// Measure in unscaled scene coordinates. The visual desk continues the
	// same compositor animation across the route commit.
	capture(stage: HTMLElement, driver: PortalDriver | undefined, complete: Promise<unknown>) {
		const plan = this.plan;
		this.releasePress();
		this.plan = undefined;
		if (!plan) return false;
		if (!driver || plan.skip) return true;
		try {
			const source = mounted(stage, plan.pair);
			if (source.hero.dataset.progress !== '0.000' || !source.item.getClientRects().length ||
				(!plan.reverse && !source.backdrop.hasAttribute('data-display'))) return true;
			const journey = new PortalJourney(stage, driver, source, plan, () => {
				if (this.active === journey) this.active = undefined;
			});
			this.active = journey;
			journey.present();
			void complete.catch(() => journey.dispose(false));
		} catch { this.active?.dispose(false); driver.closePortal(false); }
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
	private zoom: Animation[] = [];
	private exits: Animation[] = [];
	private poster = false;
	private roomHeight = 0;
	firstPaint?: Promise<void>;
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
		this.roomHeight = view.hero.getBoundingClientRect().height;
		if (this.origin.some(({x,y}) => x < 0 || y < 0 || x > innerWidth || y > innerHeight))
			throw new Error('Clipped shared item');
		this.source = copyHero(view, pair);
		// Inert copies lose :hover. Preserve the actual scale at the click
		// until the independent editor takes its place.
		const trigger = view.item.closest<HTMLElement>('[data-portal-trigger]');
		const copy = this.source.item.closest<HTMLElement>('[data-portal-trigger]');
		if (copy && trigger) {
			copy.style.transition = 'none';
			copy.style.transform = getComputedStyle(trigger).transform;
		}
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
		if (!reverse) {
			this.poster = view.hero.dataset.ready !== 'true';
			if (!this.poster && !driver.detachPortal(this.source.hero)) throw new Error('Missing active desk');
		}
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
		// Only guard against a lost renderer. Route latency and frame time
		// must never act as deadlines for the visible shot.
		this.timer = setTimeout(finish, this.manual ? 90000 : 15000);
	}

	// Submit one frame of the persistent canvas before synchronous layout
	// work. Data loading is already complete and never waits on the flight.
	present() {
		if (this.plan.reverse || this.manual) return;
		const room = this.source.hero;
		const scene = required(room, '.scene');
		required(this.stage, '.stage-dom-layer').append(room);
		this.zoom = zoom(scene, this.plan.start);
		this.exits = departures(scene, this.plan.start);
		this.firstPaint = new Promise<void>(resolve => {
			const deadline = setTimeout(resolve, 50);
			const frame = requestAnimationFrame(() => setTimeout(resolve, 0));
			this.cleanups.push(() => {
				cancelAnimationFrame(frame);
				clearTimeout(deadline);
				resolve();
			});
		});
	}

	private hide(view: View) {
		const owner = view.item;
		const original = owner.style.visibility;
		owner.style.visibility = 'hidden';
		this.cleanups.push(() => { owner.style.visibility = original; });
	}

	start(retried = false) {
		const { reverse, pair, start } = this.plan;
		if (this.disposed) return false;
		// Keep the launch on the compositor through Kit's synchronous
		// layout and focus restoration. Start counting camera frames only
		// when the browser is actually ready to draw the new page.
		if (!retried && this.zoom.length) {
			const frame = requestAnimationFrame(() => {
				try { this.start(true); } catch { this.dispose(false); }
			});
			this.cleanups.push(() => cancelAnimationFrame(frame));
			return true;
		}
		const target = mounted(this.stage, pair);
		// Avoid laying out a second desk during the route commit.
		if (!this.source.hero.isConnected) required(this.stage, '.stage-dom-layer').append(this.source.hero);
		const room = reverse ? target : this.source;
		const hero = reverse ? this.source : target;
		const rect = hero.hero.getBoundingClientRect();
		const goal = { x: rect.width, y: rect.height };
		if (!rect.width || !rect.height || Math.abs(rect.top) > 1 || Math.abs(rect.left) > 1 ||
			innerWidth !== pair.width || innerHeight !== pair.height || Math.abs(scrollY) > 1) {
			this.dispose(false);
			return false;
		}
		if (!this.poster) this.camera = this.driver.openPortal(pair.id, goal, reverse);
		// On a direct visit the desk may still be loading at the first
		// breadcrumb click. Keep the inert source on top, never block Kit.
		const ready = this.driver.spatialHeroReady;
		if (!this.camera && reverse && ready && !retried) {
			void ready.then(() => {
				this.start(true);
			}).catch(() => this.dispose(false));
			return false;
		}
		if (!this.camera && !this.poster) {
			this.dispose(false);
			return false;
		}
		// A resumed desk projects the windows synchronously. Commit its
		// ready state too, or the poster's parent scale and inset are applied
		// a second time when measuring the four docking corners.
		if (reverse && room.hero.dataset.ready !== 'true') flushSync();
		if (!target.item.getClientRects().length) {
			this.dispose(false);
			return false;
		}
		const final = projectedCorners(target.item);
		const project = backdropProjection(room.backdrop, this.composed);
		const scene = required(hero.hero, '.scene');
		const backdrop = hero.backdrop;
		const prior = backdrop.style.visibility;
		const roomScene = required(room.hero, '.scene');
		for (const animation of this.zoom) animation.cancel();
		this.hide(room);
		this.hide(hero);
		room.hero.style.setProperty('--portal-height', this.roomHeight + 'px');
		room.hero.dataset.portalRoom = '';
		hero.hero.dataset.portalDestination = '';
		if (this.camera) backdrop.style.visibility = 'hidden';
		scene.append(this.overlay);
		this.cleanups.push(() => {
			backdrop.style.visibility = prior;
			if (this.poster) backdrop.style.removeProperty('opacity');
			delete room.hero.dataset.portalRoom;
			delete hero.hero.dataset.portalDestination;
			room.hero.style.removeProperty('--portal-height');
			room.backdrop.style.removeProperty('--backdrop-x');
			room.backdrop.style.removeProperty('--backdrop-y');
			if (reverse) project(goal, 0);
		});
		const camera = this.camera;
		// Scope changing properties to the elements that actually use
		// them. Inheriting every value through every panel invalidates
		// the entire SVG and both editors on each camera update.
		const fade = (owner: HTMLElement, selector: string, key: string) => {
			const nodes = Array.from(owner.querySelectorAll<HTMLElement>(selector));
			this.cleanups.push(() => nodes.forEach(node => node.style.removeProperty(key)));
			let last = '';
			return (value: number) => {
				const next = String(value);
				if (last === next) return;
				last = next;
				for (const node of nodes) node.style.setProperty(key, next);
			};
		};
		const copyOpacity = fade(room.hero, ':scope > :is(.copy,.scroll,.scan), .surfaces > [data-spatial-surface]:not(:has([data-portal-exit]))', '--portal-copy');
		const bezel = fade(roomScene, ':scope > canvas', '--portal-bezel');
		const reveal = fade(hero.hero, ':scope > :is(.copy,.scroll,.scan), :scope > .scene > :is([data-portal-tint],[data-portal-reveal=""])', '--portal-amount');
		const stagger = fade(scene, ':scope > [data-portal-reveal=""]', '--portal-time');
		if (!this.exits.length) this.exits = departures(roomScene);
		for (const animation of this.exits) animation.pause();
		const pathStart = performance.now();
		const lead = this.zoom.length ? Math.max(0, pathStart - start) : 0;
		const duration = portalPathDuration(lead);
		// Bake the launch zoom into the starting quad just once. Applying
		// a second, changing zoom to the moving editor made it overshoot.
		const scale = opticalZoom(lead);
		const a = reverse ? final : this.origin.map(({ x, y }) => ({
			x: x + (x - goal.x / 2) * (scale - 1),
			y: y + (y - this.roomHeight / 2) * (scale - 1)
		})) as Quad;
		const b = reverse ? this.origin : final;
		const width = parseFloat(this.actor.style.width), height = parseFloat(this.actor.style.height);
		const transform = (p: number) =>
			'matrix3d(' + quadMatrix(interpolateQuad(a, b, p), width, height).join(',') + ')';
		// Scrub all tracks from the submitted camera frame. In particular,
		// a delayed frame must not let an independent fade run to completion.
		const animations: Animation[] = [];
		const play = (node: HTMLElement, keys: Keyframe[]) => {
			const animation = node.animate(keys, {
				duration: portalDuration, direction: reverse ? 'reverse' : 'normal', fill: 'both'
			});
			animations.push(animation);
			animation.pause();
		};
		this.cleanups.push(() => animations.forEach(animation => animation.cancel()));
		play(this.actor, Array.from({ length: 61 }, (_, i) => ({
			transform: transform(portalProgress(portalDuration * i / 60))
		})));
		for (const node of scene.querySelectorAll<HTMLElement>(':scope > [data-portal-reveal]:not([data-portal-reveal=""])')) {
			const [from, to] = node.dataset.portalReveal!.trim().split(/\s+/).map(Number);
			if (!(0 <= from && from < to && to <= 1)) continue;
			play(node, [
				{ opacity: 0 }, { opacity: 0, offset: from },
				{ opacity: 1, offset: to }, { opacity: 1 }
			]);
		}
		let previous = pathStart, elapsed = 0;
		const paint = (now: number) => {
			if (this.disposed) return;
			try {
				const manual = this.manual && this.root.hasAttribute('data-portal-step');
				const next = manual ? clamp(Number(this.root.dataset.portalStep)) * portalDuration
					: advancePortal(elapsed, now - previous, duration);
				if (manual && next === elapsed && previous !== pathStart && !this.root.hasAttribute('data-portal-swap')) return;
				previous = now;
				elapsed = next;
				const p = portalProgress(elapsed, reverse);
				const complete = elapsed >= portalDuration;
				const t = elapsed / portalDuration;
				const exitTime = reverse ? (1 - t) * duration : lead + t * duration;
				for (const animation of this.exits) animation.currentTime = Math.min(exitDuration, exitTime);
				if (this.poster) {
					// The first click can precede the first WebGPU frame. Carry the
					// visible poster and the same four window corners through instead.
					roomScene.style.scale = String(scale + (2.5 - scale) * p);
					roomScene.style.opacity = String(1 - p);
					backdrop.style.opacity = String(p);
				} else if (this.zoom.length) roomScene.style.scale = String(opticalZoom(exitTime, p));
				reveal(clamp((p - 0.24) / 0.7));
				copyOpacity(clamp(1 - p / 0.24));
				bezel(clamp((1 - p) * 3));
				// Start the stagger with the measured path in both directions.
				stagger(reverse ? 1 - t : t);
				if (reverse) {
					for (const node of [scene, room.backdrop]) {
						node.style.setProperty('--backdrop-x', String(this.depth[0] * p));
						node.style.setProperty('--backdrop-y', String(this.depth[1] * p));
					}
				}
				// The submitted canvas and strips are already at the launch pose.
				// Keep that frame through mount instead of drawing the desk twice.
				if (camera && (reverse || this.manual || p > 0)) {
					project(goal, p);
					camera.draw(p);
				}
				for (const animation of animations) animation.currentTime = elapsed;
				this.overlay.dataset.progress = p.toFixed(5);
				this.overlay.dataset.elapsed = String(Math.round(elapsed));
				if (complete && (!manual || this.root.hasAttribute('data-portal-swap'))) this.dispose();
			} catch { this.dispose(false); }
		};
		this.cleanups.push(this.driver.animatePortal(paint));
		paint(pathStart);
		return !this.disposed;
	}

	dispose(retain = true) {
		if (this.disposed) return;
		this.disposed = true;
		this.onDispose();
		this.abort.abort();
		clearTimeout(this.timer);
		for (const animation of this.zoom) animation.cancel();
		for (const animation of this.exits) animation.cancel();
		this.camera?.release();
		for (const cleanup of this.cleanups.reverse()) cleanup();
		this.source.hero.remove();
		this.overlay.remove();
		this.driver.closePortal(retain && !this.plan.reverse);
		delete this.root.dataset.spatialPortal;
		delete this.root.dataset.portalDirection;
	}
}
