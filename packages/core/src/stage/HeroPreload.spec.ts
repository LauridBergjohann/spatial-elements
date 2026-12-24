import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { WebGPURenderer } from 'three/webgpu';
import type { SpatialHeroRegistration } from '../spatial-element/spatialHero.js';
import type { SpatialHeroScene } from './SpatialHeroScene.js';
import { HeroPreload } from './HeroPreload.js';

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal('document', { hidden: false, createElement: vi.fn() });
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

function fixture() {
	const preload = new HeroPreload();
	const registration = (sceneId: string): SpatialHeroRegistration => ({
		canvas: {} as HTMLCanvasElement,
		frame: () => ({ progress: 0, reducedMotion: true, width: 900, height: 600 }),
		onReady: vi.fn(),
		onHover: vi.fn(),
		read: () => ({
			sceneId,
			environment: {},
			elements: [],
			camera: { position: [1, 0, 0], target: [0, 0, 0] }
		})
	});
	const source = { presented: true, activeRegistration: registration('desk') } as SpatialHeroScene;
	const create = vi.fn(
		() =>
			({
				loaded: Promise.resolve(),
				journeyView: vi.fn(() => ({})),
				resume: vi.fn(() => true),
				dispose: vi.fn()
			}) as unknown as SpatialHeroScene
	);
	const load = (id: string) =>
		preload.start(registration(id).read(), source, create, {} as WebGPURenderer, () => false);
	return { preload, create, registration, load, source };
}

it('deduplicates pointer and focus, then transfers ownership without a later expiry', async () => {
	const { preload, create, registration, load } = fixture();
	load('playground');
	await vi.advanceTimersByTimeAsync(15000);
	load('playground');
	await vi.advanceTimersByTimeAsync(16000);
	expect(create).toHaveBeenCalledOnce();
	const prepared = create.mock.results[0].value;
	expect(preload.adopt(registration('playground'), undefined, false)).toBe(prepared);
	expect(preload.stats).toBeNull();
	await vi.runAllTimersAsync();
	expect(prepared.dispose).not.toHaveBeenCalled();
});

it('limits speculation to one scene, releases unrelated loads and expires an unused hover', async () => {
	const { preload, create, registration, load } = fixture();
	load('desk');
	expect(create).not.toHaveBeenCalled();
	load('playground');
	load('workbench');
	expect(create.mock.results[0].value.dispose).toHaveBeenCalledOnce();
	expect(preload.adopt(registration('elsewhere'), undefined, false)).toBeUndefined();
	expect(create.mock.results[1].value.dispose).toHaveBeenCalledOnce();
	load('playground');
	await vi.advanceTimersByTimeAsync(30001);
	expect(create.mock.results[2].value.dispose).toHaveBeenCalledOnce();
	expect(preload.stats).toBeNull();
});

it('drops failed preparations so a real navigation can retry', async () => {
	const { preload, create, load } = fixture();
	load('playground');
	const prepared = create.mock.results[0].value;
	prepared.journeyView.mockReturnValue(undefined);
	await vi.advanceTimersByTimeAsync(0);
	expect(prepared.dispose).toHaveBeenCalledOnce();
	expect(preload.stats).toBeNull();
});

it('retains the detached previous scene for a minute and gives it back without a second load', async () => {
	const { preload, create, registration, source } = fixture();
	const desk = registration('previous');
	const hero = create();
	const park = () =>
		preload.start(desk.read(), source, create, {} as WebGPURenderer, () => false, {
			hero,
			config: desk.read(),
			frame: desk.frame()
		});
	park();
	expect(preload.retained).toEqual({ id: 'previous', prepared: false });
	expect(preload.stats).toBeNull();
	await vi.advanceTimersByTimeAsync(59999);
	expect(hero.dispose).not.toHaveBeenCalled();
	expect(preload.adopt(desk, undefined, false)).toBe(hero);
	expect(preload.retained).toBeNull();
	await vi.advanceTimersByTimeAsync(1);
	expect(hero.dispose).not.toHaveBeenCalled();
	park();
	await vi.advanceTimersByTimeAsync(60000);
	expect(preload.retained).toBeNull();
	expect(hero.dispose).toHaveBeenCalledOnce();
	expect(create).toHaveBeenCalledOnce();
});
