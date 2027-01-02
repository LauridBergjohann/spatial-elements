import { compositionPose, type SpatialCompositionLayer } from '@spatial-elements/core/spatial-element/composition';
import { emitPortal } from './portalEvents.js';
import { spatialMotion, flightTiming, motionInterval, smoothFade } from '@spatial-elements/core/catalog/transitionTiming';
import { flushSync } from 'svelte';
import {
	advancePortal, clamp, interpolateQuad, portalDuration, portalProgress, quadMatrix, rectQuad,
	type PortalCamera, type PortalDriver, type Quad
} from '@spatial-elements/core/stage/portalGeometry';
import { backdropPlanes } from '../spatial-element/backdropPlanes.js';
import { backdropProjection, compositions } from '../spatial-element/backdropProjection.js';

import type { SpatialScene } from '@spatial-elements/core/spatial-element/spatialContent';

import { preparePanel } from './panelParts.js';
import { continuousBackdrop, panelBackdrop } from './continuousBackdrop.js';

export const portalReturnContext = Symbol('portal-return');
export type RegisterReturn = (room: SpatialScene) => () => void;

type Pair = { home: string; destination: string; id: string; item: string; width: number; height: number };

// Retain just the visible rows under the outgoing hero. Reuse the page's
// grid scope so responsive columns and themed backgrounds survive the swap.
export function copyBelow(stage: HTMLElement) {
	const placeholder = stage.querySelector<HTMLElement>('[data-spatial-hero-placeholder]');
	if (!placeholder?.parentElement) return;
	const scope = placeholder.parentElement;
	const bounds = scope.getBoundingClientRect();
	const layer = scope.cloneNode(false) as HTMLElement;
	for (let row = placeholder.nextElementSibling; row; row = row.nextElementSibling) {
		const rect = row.getBoundingClientRect();
		if (rect.top >= innerHeight) break;
		if (rect.bottom <= 0 || !rect.width) continue;
		const copy = row.cloneNode(true) as HTMLElement;
		Object.assign(copy.style, {
			position: 'absolute', top: rect.top - bounds.top + 'px', left: rect.left - bounds.left + 'px',
			width: rect.width + 'px', margin: '0'
		});
		layer.append(copy);
	}
	if (!layer.children.length) return;
	layer.inert = true;
	layer.setAttribute('aria-hidden', 'true');
	layer.dataset.portalContent = '';
	layer.removeAttribute('id');
	for (const el of layer.querySelectorAll('[id],a[href]')) {
		el.removeAttribute('id');
		el.removeAttribute('href');
	}
	Object.assign(layer.style, {
		position: 'fixed', top: bounds.top+'px', left: bounds.left+'px', width: bounds.width+'px',
		height: Math.max(0, innerHeight - bounds.top)+'px', overflow: 'clip', pointerEvents: 'none',
		zIndex: '18', margin: '0', padding: '0'
	});
	return layer;
}

const timing = spatialMotion.portal;
const exitDuration = timing.siblingExit;
function departures(scene: HTMLElement, cleanups: (() => void)[]) {
	return Array.from(scene.querySelectorAll<HTMLElement>('[data-portal-exit]'), node => {
		const shift = node.dataset.portalExit === 'right' ? 22 : 0;
		const { opacity, translate } = node.style;
		cleanups.push(() => Object.assign(node.style, { opacity, translate }));
		// Avoid cancelling a compositor animation on the same frame the
		// camera gives the live surface back to the room.
		return (time: number) => {
			const u = smoothFade(time / exitDuration, [0.08, 1]);
			node.style.opacity = String(1 - u);
			node.style.translate = u ? shift * u + '%' : translate;
		};
	});
}

// Menu links and history navigation use the same projected window as a
// direct click. Never treat another origin or a fragment as a portal.
function triggerFor(stage: HTMLElement, to: URL) {
	return Array.from(stage.querySelectorAll<HTMLAnchorElement>('[data-spatial-hero]:not([data-portal-copy]) a[data-portal-trigger]'))
		.find(link => link.origin === to.origin && link.pathname === to.pathname && !link.hash);
}

type Plan = { pair: Pair; reverse: boolean; skip: boolean };
type Route = { from: URL; to: URL; type: string };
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
	return view(copyRoom(source.hero), pair);
}

export function copyRoom(source: HTMLElement) {
	const hero = source.cloneNode(true) as HTMLElement;
	hero.dataset.portalCopy = '';
	// cloneNode retains a canvas element but never its submitted pixels.
	const originals = source.querySelectorAll<HTMLCanvasElement>('canvas[data-portal-snapshot]');
	hero.querySelectorAll<HTMLCanvasElement>('canvas[data-portal-snapshot]').forEach((copy, i) => {
		copy.getContext('2d')?.drawImage(originals[i], 0, 0);
	});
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
	return hero;
}

export const intentKeys = new Set(['Escape','Tab','Enter',' ','PageDown','PageUp','Home','End','ArrowDown','ArrowUp','ArrowLeft','ArrowRight']);

export class PortalNavigation {
	private pair?: Pair;
	private plan?: Plan;
	get reserved() { return !!this.plan && !this.plan.skip; }
	private active?: PortalJourney;

	cancel() {
		this.plan = undefined;
		this.active?.dispose();
		this.active = undefined;
	}

	begin({ from, to, type }: Route, stage: HTMLElement) {
		this.cancel();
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
		const skip = innerWidth !== selected.width ||
			innerHeight !== selected.height || Math.abs(scrollY) > 1 || document.hidden ||
			matchMedia('(prefers-reduced-motion: reduce)').matches;
		this.plan = { pair: selected, reverse, skip };
		return true;
	}

	capture(stage: HTMLElement, driver: PortalDriver | undefined, complete: Promise<unknown>) {
		const plan = this.plan;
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
			journey.prepare(() => {
				if (!journey.plan.reverse) this.pair = journey.plan.pair;
			});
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
	private below?: HTMLElement;
	private origin: Quad;
	private camera?: PortalCamera;
	private poster = false;
	private roomHeight = 0;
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
		const bounds = item.getBoundingClientRect();
		if (!bounds.width || !bounds.height || bounds.right <= 0 || bounds.left >= innerWidth ||
			bounds.bottom <= 0 || bounds.top >= innerHeight)
			throw new Error('Offscreen shared item');
		this.source = copyHero(view, pair);
		this.below = copyBelow(stage);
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
		if (reverse) {
			// A live renderer may take over its snapshot until cancellation or
			// arrival. Its owning route can already unmount during preparation.
			const copies = this.source.hero.querySelectorAll('canvas[data-portal-snapshot]');
			view.hero.querySelectorAll('canvas[data-portal-snapshot]').forEach((canvas, i) => {
				const target = copies[i];
				if (target instanceof HTMLCanvasElement)
					emitPortal(canvas, 'spatialportaltransfer', { target, signal: this.abort.signal });
			});
		}
	}

	// Freeze the source once. Routing, image decode and renderer preparation
	// are outside the animation clock, including on the very first visit.
	present() {
		const layer = required(this.stage, '.stage-dom-layer');
		if (this.below) layer.append(this.below);
		layer.append(this.source.hero);
	}

	prepare(started: () => void) {
		const target = mounted(this.stage, this.plan.pair);
		const pending = () => target.hero.querySelector('[data-portal-ready="false"]');
		const begin = () => {
			observer.disconnect();
			clearTimeout(timeout);
			if (this.disposed) return;
			// Let the destination reach the compositor before the lens starts.
			// A cold raster can span multiple queued frames. The return already
			// has a painted source and only needs the measured layout.
			let pendingFrames = this.plan.reverse || !target.hero.querySelector('[data-portal-reveal]') ? 2 : 6;
			const submit = () => {
				if (--pendingFrames > 0) {
					frame = requestAnimationFrame(submit);
					return;
				}
				try {
					if (this.start()) started();
				} catch { this.dispose(false); }
			};
			let frame = 0;
			const queue = () => { if (!this.disposed) frame = requestAnimationFrame(submit); };
			if (this.plan.reverse) void preparePanel(target.hero).then(queue, queue);
			else queue();
			this.cleanups.push(() => cancelAnimationFrame(frame));
		};
		const observer = new MutationObserver(() => { if (!pending()) begin(); });
		// A missing optional asset can fall back to its poster.
		const timeout = setTimeout(begin, 1800);
		this.cleanups.push(() => { observer.disconnect(); clearTimeout(timeout); });
		if (pending()) observer.observe(target.hero, {
			subtree: true, childList: true, attributes: true, attributeFilter: ['data-portal-ready']
		});
		else begin();
	}

	private hide(view: View) {
		const owner = view.item;
		const original = owner.style.visibility;
		owner.style.visibility = 'hidden';
		this.cleanups.push(() => { owner.style.visibility = original; });
	}

	private start(retried = false) {
		const { reverse, pair } = this.plan;
		if (this.disposed) return false;
		const target = mounted(this.stage, pair);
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
		const planes = reverse && backdrop.dataset.backdropCamera
			? backdropPlanes(scene, JSON.parse(backdrop.dataset.backdropCamera)) : undefined;
		// Foreground artwork travels in destination pixels, in front of the
		// flying item. Only the background travels through the monitor.
		const foreground = this.camera && this.composed
			? backdrop.querySelector<SVGSVGElement>('[data-backdrop-foreground]') : null;
		const front = foreground ? backdropProjection(backdrop, this.composed) : undefined;
		const background = front ? required(backdrop, '[data-backdrop-frame]') : backdrop;
		const prior = background.style.visibility;
		// Once the curved screen flattens, draw the full destination panorama
		// through its four corners. Keep the foreground in destination space.
		const strips = Array.from(room.backdrop.querySelectorAll<HTMLElement>('[data-backdrop-strip]'));
		const sheet = front && strips.length > 1 && backdrop.dataset.portalReady !== 'false'
			? continuousBackdrop(background, room.backdrop, strips, goal) : undefined;
		if (sheet) this.cleanups.push(sheet.reset);
		const roomSheet = this.camera && panelBackdrop(room.backdrop);
		if (roomSheet) this.cleanups.push(roomSheet.reset);
		const roomScene = required(room.hero, '.scene');
		this.hide(room);
		this.hide(hero);
		room.hero.style.setProperty('--portal-height', this.roomHeight + 'px');
		room.hero.dataset.portalRoom = '';
		hero.hero.dataset.portalDestination = '';
		if (this.camera && !sheet) background.style.visibility = 'hidden';
		scene.append(this.overlay);
		this.cleanups.push(() => {
			background.style.visibility = prior;
			front?.(goal, 1);
			foreground?.style.removeProperty('opacity');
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
		const stagger = fade(scene, ':scope > [data-portal-reveal=""], :scope > [data-portal-motion]', '--portal-time');
		// Scrub declarative motion even on a cloned return where no Svelte effects remain.
		const tracks = Array.from(scene.querySelectorAll<HTMLElement>('[data-composition-motion]'), node => {
			const motion: Pick<SpatialCompositionLayer, 'enter' | 'exit'> = JSON.parse(node.dataset.compositionMotion!);
			const { opacity, translate, scale, rotate } = node.style;
			this.cleanups.push(() => Object.assign(node.style, { opacity, translate, scale, rotate }));
			return (travel: number) => {
				const pose = compositionPose(motion, travel, reverse);
				const [x, y, z] = pose.position;
				node.style.opacity = String(pose.opacity);
				if (x || y || z || node.style.translate) node.style.translate = x + '% ' + y + '% ' + z + 'px';
				if (pose.scale !== 1 || node.style.scale) node.style.scale = String(pose.scale);
				if (pose.rotate || node.style.rotate) node.style.rotate = pose.rotate + 'deg';
			};
		});
		const exits = departures(roomScene, this.cleanups);
		const a = reverse ? final : this.origin;
		const b = reverse ? this.origin : final;
		const width = parseFloat(this.actor.style.width), height = parseFloat(this.actor.style.height);
		const transform = (p: number) =>
			'matrix3d(' + quadMatrix(interpolateQuad(a, b, p), width, height).join(',') + ')';
		// Scrub all tracks from the submitted camera frame. In particular,
		// a delayed frame must not let an independent fade run to completion.
		const animations: Animation[] = [];
		const play = (node: HTMLElement, keys: Keyframe[], backwards = reverse) => {
			const animation = node.animate(keys, {
				duration: portalDuration, direction: backwards ? 'reverse' : 'normal', fill: 'both'
			});
			animations.push(animation);
			animation.pause();
		};
		this.cleanups.push(() => animations.forEach(animation => animation.cancel()));
		play(this.actor, Array.from({ length: 61 }, (_, i) => ({
			transform: transform(portalProgress(portalDuration * i / 60))
		})));
		// Always crossfade the text rows in travel order, even going home.
		// No independent CSS clock may reveal the target while routing stalls.
		if (this.below) play(this.below, [
			{ opacity: 1 }, { opacity: 1, offset: timing.rowsOut[0] }, { opacity: 0, offset: timing.rowsOut[1] }, { opacity: 0 }
		], false);
		for (const row of this.stage.querySelectorAll<HTMLElement>('[data-spatial-hero-placeholder] ~ *')) {
			if (row.getBoundingClientRect().top >= innerHeight) break;
			play(row, [
				{ opacity: 0 }, { opacity: 0, offset: timing.rowsIn[0] }, { opacity: 1 }
			], false);
		}
		for (const node of scene.querySelectorAll<HTMLElement>('[data-portal-reveal]:not([data-portal-reveal=""],[data-composition-motion])')) {
			const [from, to] = node.dataset.portalReveal!.trim().split(/\s+/).map(Number);
			if (!(0 <= from && from < to && to <= 1)) continue;
			play(node, [
				{ opacity: 0 }, { opacity: 0, offset: from },
				{ opacity: 1, offset: to }, { opacity: 1 }
			]);
		}
		let previous: number | undefined, elapsed = 0;
		const paint = (now: number, warmup = false) => {
			if (this.disposed) return;
			try {
				const manual = this.manual && this.root.hasAttribute('data-portal-step');
				if (!manual && !warmup && previous === undefined) {
					previous = now;
					return;
				}
				const next = manual ? clamp(Number(this.root.dataset.portalStep)) * portalDuration
					: advancePortal(elapsed, previous === undefined ? 0 : now - previous);
				if (manual && next === elapsed && previous !== undefined && !this.root.hasAttribute('data-portal-swap')) return;
				if (!warmup || manual) previous = now;
				elapsed = next;
				const { motion: p, travel: t, time } = flightTiming(elapsed, portalDuration, reverse);
				const complete = elapsed >= portalDuration;
				const exitTime = reverse ? portalDuration - elapsed : elapsed;
				for (const exit of exits) exit(exitTime);
				if (this.poster) {
					// The first click can precede the first WebGPU frame. Carry the
					// visible poster and the same four window corners through instead.
					roomScene.style.scale = String(1 + 1.5 * p);
					roomScene.style.opacity = String(1 - p);
					backdrop.style.opacity = String(p);
				}
				reveal(motionInterval(p, timing.reveal));
				copyOpacity(1 - motionInterval(p, timing.copy));
				bezel(1 - motionInterval(p, timing.bezel));
				// Start the stagger with the measured path in both directions.
				stagger(time);
				for (const track of tracks) track(t);
				planes?.(this.depth[0] * p, this.depth[1] * p);
				emitPortal(scene, reverse ? 'spatialportalreturn' : 'spatialportalframe', t);
				if (reverse) {
					for (const node of [scene, room.backdrop]) {
						node.style.setProperty('--backdrop-x', String(this.depth[0] * p));
						node.style.setProperty('--backdrop-y', String(this.depth[1] * p));
					}
				}
				// Allocate the moving room buffer and submit its first pass at rest.
				// The first renderer tick starts the clock only after that warm-up.
				if (camera) {
					if (!sheet || p < timing.sheet[1]) project(goal, p);
					if (foreground && front) {
						// Keep the foreground off the desk until the display fills
						// the view, then reveal it in front of the travelling panel.
						const amount = smoothFade(p, timing.foreground);
						foreground.style.opacity = String(amount);
						if (amount) front(goal, p, !sheet);
					}
					camera.draw(p);
					roomSheet?.paint(p);
					sheet?.paint(p);
				}
				for (const animation of animations) animation.currentTime = elapsed;
				this.overlay.dataset.progress = p.toFixed(5);
				this.overlay.dataset.elapsed = String(Math.round(elapsed));
				if (complete && (!manual || this.root.hasAttribute('data-portal-swap'))) this.dispose();
			} catch { this.dispose(false); }
		};
		this.cleanups.push(this.driver.animatePortal(paint));
		paint(performance.now(), true);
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
		if (!this.plan.reverse && this.overlay.parentElement) {
			emitPortal(this.overlay.parentElement, 'spatialportalframe', 1);
		}
		this.below?.remove();
		this.source.hero.remove();
		this.overlay.remove();
		this.driver.closePortal(retain && !this.plan.reverse);
		delete this.root.dataset.spatialPortal;
		delete this.root.dataset.portalDirection;
	}
}
