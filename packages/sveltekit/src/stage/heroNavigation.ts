import { linkedHero, type SpatialHeroRegistration } from '@spatial-elements/core/spatial-element/spatialHero';
import { spatialHeroFrom, type SpatialScene } from '@spatial-elements/core/spatial-element/spatialContent';

export type HeroResolver = (url: URL, signal: AbortSignal) =>
	SpatialScene | null | undefined | Promise<SpatialScene | null | undefined>;

export interface HeroTransitionEvent {
	phase: 'resolving' | 'start' | 'finish' | 'cancel' | 'skip';
	from: URL;
	to: URL;
	objectId?: string;
	reason?: 'no-destination' | 'different-path' | 'same-scene' | 'no-shared-object' |
		'resolver-failed' | 'timeout' | 'reduced-motion' | 'collapsed' | 'unavailable';
}

type Reason = NonNullable<HeroTransitionEvent['reason']>;
type Route = Pick<HeroTransitionEvent, 'from' | 'to'>;

/** At most one asynchronous candidate per mounted source. The router owns
 * page data and history. Nothing here follows links or commits a route. */
export class HeroNavigation {
	private lookup?: { url: string; abort: AbortController; done?: Promise<void>; scene?: SpatialScene; reason?: Reason };
	private active?: Route & { objectId?: string };
	private registration?: SpatialHeroRegistration;
	constructor(private options: () => {
		resolveHero?: HeroResolver;
		diagnostics?: boolean;
		onHeroTransition?: (event: HeroTransitionEvent) => void;
	}, private warm: (scene: ReturnType<typeof spatialHeroFrom>, url: URL) => void) {}

	register(registration?: SpatialHeroRegistration) {
		this.clear();
		this.registration = registration;
		if (!registration) return;
		return {
			...registration,
			destinations: () => {
				const explicit = registration.destinations?.();
				const lazy = this.lookup?.scene;
				return lazy ? [...(explicit ?? []), lazy] : explicit;
			}
		};
	}

	private emit(event: HeroTransitionEvent) {
		if (event.phase === 'skip' && this.options().diagnostics)
			console.warn('[Spatial Elements] Hero transition skipped', event.reason, event.from.pathname, event.to.pathname);
		try { this.options().onHeroTransition?.(event); }
		catch (error) { console.warn('[Spatial Elements] Hero observer failed', error); }
	}

	private clear() {
		const previous = this.lookup;
		this.lookup = undefined;
		previous?.abort.abort();
	}

	prepare(from: URL, to: URL) {
		const source = this.registration;
		const resolve = this.options().resolveHero;
		if (!source || !resolve || to.hash || from.origin !== to.origin || from.pathname === to.pathname) return;
		const frame = source.frame();
		if (frame.reducedMotion || frame.progress !== 0 ||
			linkedHero(source.read(), source.destinations?.(), from, to)) return;
		if (this.lookup?.url === to.href && !this.lookup.reason) return;
		this.clear();
		const item: NonNullable<typeof this.lookup> = { url: to.href, abort: new AbortController() };
		this.lookup = item;
		const accept = (scene: SpatialScene | null | undefined) => {
			if (item !== this.lookup) return;
			item.done = undefined;
			if (!scene) { item.reason = 'no-destination'; return; }
			// A resolver can serve several localized paths with one scene definition.
			const candidate = { ...scene, href: scene.href ?? to.href };
			const actual = new URL(candidate.href, from);
			if (actual.origin !== to.origin || actual.pathname !== to.pathname || actual.hash)
				item.reason = 'different-path';
			else if (scene.id === source.read().sceneId) item.reason = 'same-scene';
			else if (!linkedHero(source.read(), [candidate], from, to)) item.reason = 'no-shared-object';
			else {
				this.warm(spatialHeroFrom(candidate), to);
				item.scene = candidate;
			}
		};
		const fail = () => { item.done = undefined; item.reason = 'resolver-failed'; };
		try {
			const result = resolve(new URL(to), item.abort.signal);
			if (result && 'then' in result) item.done = Promise.resolve(result).then(accept).catch(fail);
			else accept(result);
		} catch { fail(); }
	}

	begin(from: URL, to: URL, known: boolean) {
		this.end(false);
		if (this.lookup && this.lookup.url !== to.href) this.clear();
		if (!this.registration || to.hash || from.origin !== to.origin || from.pathname === to.pathname) return;
		if (!known && !this.options().resolveHero && !this.registration.destinations?.()?.length) return;
		if (!known || this.lookup?.url !== to.href) this.prepare(from, to);
		this.active = { from, to };
		this.emit({ from, to, phase: 'resolving' });
		const frame = this.registration.frame();
		return !frame.reducedMotion && frame.progress === 0 &&
			(known || !!this.lookup?.done || !!this.lookup?.scene);
	}

	/** Preserve synchronous capture for prepared routes. A cold tap may use
	 * the last 120 ms of preparation, even when there was no hover. */
	capture(to: URL, known: boolean, capture: () => Promise<void> | undefined) {
		const route = this.active;
		const entry = this.lookup;
		const run = () => {
			const result = capture();
			if (route && this.active === route && !route.objectId) {
				const frame = this.registration?.frame();
				const reason = frame?.reducedMotion ? 'reduced-motion' : frame?.progress ? 'collapsed' :
					known || entry?.scene ? 'unavailable' : entry?.reason ?? 'no-destination';
				this.active = undefined;
				this.emit({ ...route, phase: 'skip', reason });
			}
			return result;
		};
		if (known || !route || route.to.href !== to.href || entry?.url !== to.href || !entry.done) return run();
		return new Promise<void>(resolve => {
			const timer = setTimeout(() => {
				if (entry === this.lookup) {
					entry.reason = 'timeout';
					this.clear();
				}
				resolve();
			}, 120);
			void entry.done!.then(() => { clearTimeout(timer); resolve(); });
		}).then(() => this.active === route ? run() : undefined);
	}

	start(objectId: string) {
		if (!this.active) return;
		this.active.objectId = objectId;
		this.emit({ ...this.active, phase: 'start' });
	}

	end(finished: boolean) {
		const route = this.active;
		this.active = undefined;
		if (route) this.emit({ ...route, phase: finished ? 'finish' : 'cancel' });
	}
}
