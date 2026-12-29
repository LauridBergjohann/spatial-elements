import { preloadData } from '$app/navigation';
import type { HeroResolver } from './heroNavigation.js';
import type { SpatialScene } from '@spatial-elements/core';

const requests = new Map<string, ReturnType<typeof preloadData>>();
const loaders = new WeakSet<HeroResolver>();

export function loadsRouteData(resolve?: HeroResolver) {
	return !!resolve && loaders.has(resolve);
}

/** Share only concurrent same-origin loads. SvelteKit alone owns the page cache. */
export function preloadSpatialRoute(href: URL | string) {
	if (typeof location === 'undefined') return Promise.resolve(undefined);
	const url = new URL(href, location.href);
	if (url.origin !== location.origin) return Promise.resolve(undefined);
	url.hash = '';
	const pending = requests.get(url.href);
	if (pending) return pending;
	const request = preloadData(url.href).finally(() => requests.delete(url.href));
	requests.set(url.href, request);
	return request;
}

export interface HeroResolverOptions {
	/** Synchronous eligibility check. The site owns its route graph. */
	accepts: (url: URL) => boolean;
	scene: (data: Record<string, unknown>, url: URL) => SpatialScene | null | undefined;
}

export function createHeroResolver({ accepts, scene }: HeroResolverOptions): HeroResolver {
	const resolve: HeroResolver = (url, signal) => {
		if (signal.aborted || url.hash || typeof location === 'undefined' ||
			url.origin !== location.origin || !accepts(url)) return;
		return preloadSpatialRoute(url).then(result => {
			if (!signal.aborted && result?.type === 'loaded' && result.status >= 200 && result.status < 300)
				return scene(result.data, url);
		});
	};
	loaders.add(resolve);
	return resolve;
}
