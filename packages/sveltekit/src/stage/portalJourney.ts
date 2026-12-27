import {
	ease, handoff, interpolateBackdrop, interpolateQuad, mix, portalCameras, portalCover,
	quadMatrix, rectQuad, type PortalCamera, type Quad
} from '@spatial-elements/core/stage/portalGeometry';
import { backdropPose, backdropTransform, type BackdropLayout } from '@spatial-elements/core/spatial-element/backdrop';

type Pair = { home: string; destination: string; id: string; item: string };
type Route = { from: URL; to: URL; type: string; anchor?: HTMLAnchorElement };
const nextPaint = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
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

function illustrationCopy(source: HTMLElement) {
	const copy = source.cloneNode(true) as HTMLElement;
	copy.style.cssText += ';position:absolute;inset:0;transform-origin:0 0;visibility:visible';
	// A temporary SVG may coexist with both endpoints. Keep paint servers local.
	for (const node of copy.querySelectorAll('[id]')) {
		const old = node.id;
		node.id = 'flight-' + old;
		for (const fill of copy.querySelectorAll('[fill]'))
			if (fill.getAttribute('fill') === 'url(#' + old + ')') fill.setAttribute('fill', 'url(#' + node.id + ')');
	}
	return copy;
}

function view(stage: HTMLElement, pair: Pair) {
	const backdrop = required(stage, '[data-spatial-backdrop="' + CSS.escape(pair.id) + '"]');
	const hero = backdrop.closest<HTMLElement>('[data-spatial-hero]')!;
	const item = required(hero, '[data-portal-item="' + CSS.escape(pair.item) + '"]');
	const frame = required(backdrop, '[data-backdrop-frame]');
	return { backdrop, hero, item, frame };
}

type View = ReturnType<typeof view>;

// At full dolly the strips must be front-facing, adjacent and already cover
// the viewport. Never reveal the second frame on progress alone.
function coversDisplay(view: View, width: number, height: number) {
	const pieces = view.backdrop.querySelectorAll<HTMLElement>('[data-backdrop-strip]:not([hidden])');
	let edge = 0;
	for (const piece of pieces) {
		const { top, bottom, left, right } = piece.getBoundingClientRect();
		if (top > 0.1 || bottom < height-0.1 || left > edge+0.1) return false;
		edge = right;
	}
	return edge >= width-0.1;
}

export class PortalNavigation {
	private pair?: Pair;
	private active?: PortalJourney;

	cancel() {
		this.active?.dispose();
		this.active = undefined;
	}

	capture(stage: HTMLElement, route: Route, complete: Promise<unknown>) {
		this.cancel();
		const { from, to, type, anchor } = route;
		const back = this.pair && from.pathname === this.pair.destination && to.pathname === this.pair.home;
		const pair = back ? this.pair : undefined;
		this.pair = undefined;
		if (from.origin !== to.origin || to.hash || innerWidth < 720 || innerWidth <= innerHeight ||
			matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const trigger = type === 'link' && anchor?.href === to.href ? anchor : undefined;
		const id = trigger?.dataset.portalTrigger;
		const item = trigger?.querySelector<HTMLElement>('[data-portal-item]')?.dataset.portalItem;
		const chosen = pair ?? (id && item ? { id, item, home: from.pathname, destination: to.pathname } : undefined);
		if (!chosen) return;
		try {
			const start = view(stage, chosen);
			if (start.hero.dataset.progress !== '0.000' || !start.item.getClientRects().length ||
				(!back && (!start.backdrop.hasAttribute('data-display') || start.hero.dataset.ready !== 'true'))) return;
			const journey = new PortalJourney(stage, chosen, start, !!back);
			this.active = journey;
			void complete.catch(() => journey.dispose());
			return journey.depart().catch(() => journey.dispose());
		} catch { return; }
	}

	async restore() {
		const journey = this.active;
		if (!journey) return;
		try {
			await journey.arrive();
			if (!journey.cancelled && !journey.reverse) this.pair = journey.pair;
		} catch {
			// A missing target, GPU failure or changed layout simply reveals the routed page.
		} finally {
			journey.dispose();
			if (this.active === journey) this.active = undefined;
		}
	}
}

class PortalJourney {
	private root = document.documentElement;
	private width = this.root.clientWidth;
	private height = innerHeight;
	private overlay = document.createElement('div');
	private actor: HTMLElement;
	private cover;
	private layout;
	private bridge: Quad;
	private camera?: PortalCamera;
	private cleanups: (() => void)[] = [];
	private timeout;
	private debug;
	cancelled = false;

	constructor(private stage: HTMLElement, readonly pair: Pair, private start: View, readonly reverse: boolean) {
		this.layout = JSON.parse(start.backdrop.dataset.layout!) as BackdropLayout;
		this.cover = portalCover(this.layout, this.width, this.height);
		this.debug = new URL(location.href).searchParams.has('stage-test') || this.root.hasAttribute('data-portal-test');
		const item = start.item;
		const width = Math.min(this.width * 0.27, this.height * 0.46);
		const height = width * item.offsetHeight / item.offsetWidth;
		this.bridge = rectQuad(this.width * 0.76 - width/2, this.height * 0.63 - height/2, width, height);
		const corners = projectedCorners(item);
		if (corners.some(p => p.x < 0 || p.y < 0 || p.x > this.width || p.y > this.height))
			throw new Error('Clipped shared item');
		this.actor = item.cloneNode(true) as HTMLElement;
		const style = getComputedStyle(item);
		Object.assign(this.actor.style, {
			position: 'absolute', top: '0', left: '0', margin: '0', transformOrigin: '0 0',
			fontFamily: style.fontFamily, fontWeight: style.fontWeight, fontSize: style.fontSize,
			width: item.offsetWidth+'px', height: item.offsetHeight+'px', transition: 'none'
		});
		this.place(corners);
		this.overlay.dataset.portalFlight = reverse ? 'return' : 'forward';
		this.overlay.setAttribute('aria-hidden', 'true');
		this.overlay.style.cssText = 'position:fixed;inset:0;overflow:hidden;z-index:2147483645;touch-action:none;cursor:progress';
		this.actor.inert = true;
		this.overlay.append(this.actor);
		document.body.append(this.overlay);
		this.root.dataset.spatialPortal = pair.id;
		this.root.dataset.portalDirection = this.overlay.dataset.portalFlight;
		const abort = () => this.dispose();
		const reduced = matchMedia('(prefers-reduced-motion: reduce)');
		const stop = (event: Event) => event.preventDefault();
		const key = (event: KeyboardEvent) => {
			if (event.key === 'Escape') abort();
			if (['Tab','Enter',' ','PageDown','PageUp','ArrowDown','ArrowUp'].includes(event.key)) event.preventDefault();
		};
		window.addEventListener('keydown', key, true);
		window.addEventListener('resize', abort);
		window.addEventListener('wheel', stop, { passive: false });
		reduced.addEventListener('change', abort);
		this.cleanups.push(() => {
			window.removeEventListener('keydown', key, true);
			window.removeEventListener('resize', abort);
			window.removeEventListener('wheel', stop);
			reduced.removeEventListener('change', abort);
		});
		this.timeout = setTimeout(abort, this.debug && this.root.hasAttribute('data-portal-step') ? 90000 : 8000);
	}

	private place(quad: Quad) {
		const matrix = quadMatrix(quad, parseFloat(this.actor.style.width), parseFloat(this.actor.style.height));
		this.actor.style.transform = 'matrix3d(' + matrix.join(',') + ')';
	}

	private hide(view: View) {
		const owner = view.item.closest<HTMLElement>('[data-portal-trigger]') ?? view.item;
		const previous = owner.style.visibility;
		owner.style.visibility = 'hidden';
		this.cleanups.push(() => {
			owner.style.visibility = previous;
			delete view.hero.dataset.portalRoom;
			for (const property of ['--portal-height','--portal-copy']) view.hero.style.removeProperty(property);
		});
	}

	private async run(room: boolean, update: (p: number) => Promise<void> | void) {
		const from = room ? 0 : handoff, to = room ? handoff : 1;
		let p = this.reverse ? to : from;
		let last = performance.now();
		while (!this.cancelled) {
			await update(p);
			if (this.cancelled) return;
			this.overlay.dataset.side = room ? 'room' : 'hero';
			this.overlay.dataset.progress = p.toFixed(5);
			const manual = this.debug && this.root.hasAttribute('data-portal-step');
			const end = this.reverse ? from : to;
			if (p === end && (!manual || end === 0 || end === 1 || this.root.hasAttribute('data-portal-swap') ||
				(this.reverse ? Number(this.root.dataset.portalStep) < end : Number(this.root.dataset.portalStep) > end))) return;
			if (!room || manual) await nextPaint();
			const now = performance.now();
			const value = manual ? Number(this.root.dataset.portalStep) :
				p + (this.reverse ? -1 : 1) * Math.min(now - last, 130) / 1400;
			last = now;
			p = Math.max(from, Math.min(to, value));
		}
	}

	private async room(view: View) {
		const canvas = required(view.hero, 'canvas') as HTMLCanvasElement;
		const corners = projectedCorners(view.item);
		const camera = portalCameras.get(canvas)?.(this.pair.id, this.cover, {x: this.width, y: this.height});
		if (!camera) throw new Error('No active display');
		this.camera = camera;
		view.hero.dataset.portalRoom = '';
		this.hide(view);
		await this.run(true, async p => {
			const t = p / handoff;
			await camera.present(t);
			if (this.cancelled) return;
			if (t === 1 && !coversDisplay(view, this.width, this.height)) throw new Error('Portal mask does not cover the viewport');
			if (this.reverse) this.shield?.remove();
			const opacity = 1 - ease(p / 0.2);
			view.hero.style.setProperty('--portal-copy', String(opacity));
			this.root.style.setProperty('--portal-nav', String(1-ease((p-0.18)/0.28)));
			const path = interpolateQuad(corners, this.bridge, ease(t), this.height * 0.10);
			// Leave room for the illustration's focal point as the item crosses its axis.
			const clearance = this.height * 0.095 * Math.sin(Math.PI * ease(t * 1.94));
			const shift = Math.min(clearance, this.height-4-Math.max(...path.map(point => point.y)));
			this.place(path.map(({x,y}) => ({x, y: y+shift})) as Quad);
		});
	}

	private shield?: HTMLElement;
	private hold(view: View) {
		if (this.cancelled) return;
		this.shield = illustrationCopy(view.frame);
		this.shield.style.transform = backdropTransform(this.cover);
		this.overlay.prepend(this.shield);
		this.overlay.dataset.side = 'cover';
	}

	private async destination(view: View) {
		const rect = view.hero.getBoundingClientRect();
		const corners = projectedCorners(view.item);
		const final = backdropPose(this.layout, rect.width, rect.height);
		const original = view.frame.style.transform;
		const originalHeight = view.hero.style.height;
		const copy = required(view.hero, '.copy');
		const scene = required(view.hero, '.scene');
		const tint = view.hero.querySelector<HTMLElement>('[data-portal-tint]');
		const depth = getComputedStyle(view.backdrop);
		const dx = Number(depth.getPropertyValue('--backdrop-x')) || 0;
		const dy = Number(depth.getPropertyValue('--backdrop-y')) || 0;
		this.hide(view);
		view.frame.dataset.portalCrop = '';
		this.cleanups.push(() => {
			delete view.frame.dataset.portalCrop;
			view.hero.style.height = originalHeight;
			scene.style.removeProperty('height');
			copy.style.removeProperty('opacity');
			tint?.style.removeProperty('opacity');
			view.frame.style.transform = original;
			view.frame.style.removeProperty('--backdrop-x');
			view.frame.style.removeProperty('--backdrop-y');
		});
		await this.run(false, p => {
			const t = ease((p-handoff)/(1-handoff));
			const height = mix(this.height, rect.height, t);
			view.hero.style.height = scene.style.height = height + 'px';
			view.frame.style.transform = backdropTransform(interpolateBackdrop(this.cover, final, t));
			view.frame.style.setProperty('--backdrop-x', String(dx * t));
			view.frame.style.setProperty('--backdrop-y', String(dy * t));
			this.place(interpolateQuad(this.bridge, corners, t));
			this.root.style.setProperty('--portal-nav', String(t));
			copy.style.opacity = String(ease((p-0.73)/0.27));
			if (tint) tint.style.opacity = String(t);
			this.shield?.remove();
		});
	}

	async depart() {
		if (this.reverse) await this.destination(this.start);
		else await this.room(this.start);
		this.hold(this.start);
	}

	async arrive() {
		while (!this.cancelled) {
			const backdrop = this.stage.querySelector<HTMLElement>('[data-spatial-backdrop]');
			if (backdrop && backdrop !== this.start.backdrop && backdrop.dataset.spatialBackdrop === this.pair.id) {
				const target = view(this.stage, this.pair);
				if (!this.reverse || (target.hero.dataset.ready === 'true' && target.item.getClientRects().length)) {
					await nextPaint();
					if (this.cancelled) return;
					if (this.reverse) await this.room(target);
					else await this.destination(target);
					return;
				}
			}
			await nextPaint();
		}
	}

	dispose() {
		if (this.cancelled) return;
		this.cancelled = true;
		clearTimeout(this.timeout);
		this.camera?.release();
		for (const cleanup of this.cleanups.reverse()) cleanup();
		this.overlay.remove();
		delete this.root.dataset.spatialPortal;
		delete this.root.dataset.portalDirection;
		this.root.style.removeProperty('--portal-nav');
	}
}
