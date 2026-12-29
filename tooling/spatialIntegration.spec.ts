import { afterEach, expect, it, vi } from 'vitest';
import { preloadData } from '$app/navigation';
import { createHeroResolver, preloadSpatialRoute } from '../packages/sveltekit/src/stage/preload.js';
import { reserveNavigation, spatialNavigationKind } from '../packages/sveltekit/src/stage/navigationState.js';
import { emitPortal, onSpatialPortal } from '../packages/sveltekit/src/stage/portalEvents.js';
import { messageText } from '../packages/sveltekit/src/spatial-element/messagesContext.js';

vi.mock('$app/navigation', () => ({ preloadData: vi.fn() }));
afterEach(() => {
	vi.resetAllMocks();
	vi.unstubAllGlobals();
});

it('shares a Kit request, drops a cancelled selection and releases settled data', async () => {
	const url = new URL('https://example.test/desk/?lang=en');
	vi.stubGlobal('location', url);
	const scene = vi.fn();
	const pick = createHeroResolver({ accepts: target => target.pathname === '/desk/', scene });
	const request = Promise.withResolvers<Awaited<ReturnType<typeof preloadData>>>();
	vi.mocked(preloadData).mockReturnValueOnce(request.promise);
	const first = new AbortController();
	const second = new AbortController();
	const a = pick(url, first.signal);
	const b = pick(url, second.signal);
	const c = preloadSpatialRoute(url.href + '#photo');
	first.abort();
	request.resolve({ type: 'loaded', status: 200, data: { id: 'desk' } });
	await Promise.all([a, b, c]);
	expect(preloadData).toHaveBeenCalledTimes(1);
	expect(scene).toHaveBeenCalledExactlyOnceWith({ id: 'desk' }, url);
	vi.mocked(preloadData).mockResolvedValueOnce({ type: 'redirect', status: 301, location: '/' })
		.mockResolvedValueOnce({ type: 'loaded', status: 404, data: {} });
	await pick(url, second.signal);
	await pick(url, second.signal);
	expect(preloadData).toHaveBeenCalledTimes(3);
	expect(scene).toHaveBeenCalledTimes(1);
	for (const target of ['/elsewhere', '#fragment', 'https://remote.test/desk/'])
		expect(pick(new URL(target, url), second.signal)).toBeUndefined();
});

it('scopes takeover to one Kit navigation and releases both outcomes', async () => {
	const a = Promise.withResolvers<void>(), b = Promise.withResolvers<void>();
	reserveNavigation({ complete: a.promise }, 'hero');
	reserveNavigation({ complete: b.promise }, 'portal');
	a.reject(new Error('cancelled'));
	await Promise.resolve();
	expect(spatialNavigationKind({ complete: a.promise })).toBeUndefined();
	expect(spatialNavigationKind({ complete: b.promise })).toBe('portal');
	b.resolve();
	await Promise.resolve();
	expect(spatialNavigationKind({ complete: b.promise })).toBeUndefined();
});

it('disposes portal listeners and substitutes tokens exactly once', () => {
	const node = new EventTarget();
	const frame = vi.fn();
	const dispose = onSpatialPortal(node, 'spatialportalreturn', frame);
	emitPortal(node, 'spatialportalreturn', 0.3);
	dispose();
	emitPortal(node, 'spatialportalreturn', 1);
	expect(frame).toHaveBeenCalledExactlyOnceWith(0.3);
	expect(messageText('{title}: {step} / {total}', { title: '$&{step}', step: 5 })).toBe('$&{step}: 5 / {total}');
});
