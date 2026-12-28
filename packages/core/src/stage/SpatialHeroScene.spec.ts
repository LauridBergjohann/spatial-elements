import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
	BoxGeometry,
	Mesh,
	Vector2,
	Group,
	Matrix4,
	NoColorSpace,
	SRGBColorSpace,
	Texture,
	TextureLoader,
	type WebGPURenderer
} from 'three/webgpu';
import { heroPixelRatio, previewDistance, SpatialHeroScene } from './SpatialHeroScene.js';
import { SpatialElementAssetManager } from '../catalog/assets/SpatialElementAssetManager.js';
import type { EnvironmentCache } from '../catalog/EnvironmentCache.js';
import type { SpatialHeroRegistration } from '../spatial-element/spatialHero.js';

beforeEach(() => { vi.stubGlobal('window', new EventTarget()); });
afterEach(() => { vi.unstubAllGlobals(); });

function registration(): SpatialHeroRegistration {
	const canvas = Object.assign(new EventTarget(), {
		closest: () => null,
		setAttribute: vi.fn(),
		removeAttribute: vi.fn(),
		width: 100,
		height: 100,
		style: {}
	}) as unknown as HTMLCanvasElement;
	return {
		canvas,
		read: () => ({
			environment: {},
			camera: { position: [0, 1, 2], target: [0, 0, 0] },
			elements: [
				{
					element: {
						id: 'car',
						href: '/car/',
						title: 'Car',
						eyebrow: '',
						features: [],
						geometry: { low: '/car.glb', high: '/car.glb' }
					}
				}
			]
		}),
		frame: () => ({ width: 100, height: 100, progress: 0, reducedMotion: false }),
		onReady: vi.fn(),
		onHover: vi.fn()
	};
}

it('keeps color and linear surface maps aligned and releases them on unmount', async () => {
	const options = registration();
	const config = options.read();
	options.read = () => ({
		...config,
		elements: [],
		environment: {
			surface: {
				size: [2, 1],
				texture: 'wood',
				normalMap: 'normal',
				roughnessMap: 'roughness',
				textureRepeat: [2, 1],
				normalScale: 0.6
			}
		}
	});
	const maps = new Map<string, Texture>();
	const load = vi.spyOn(TextureLoader.prototype, 'loadAsync').mockImplementation(async (url) => {
		const map = new Texture();
		vi.spyOn(map, 'dispose');
		maps.set(url, map);
		return map;
	});
	const manager = new SpatialElementAssetManager({
		loader: { load: async () => ({ scene: new Group() }) }
	});
	try {
		const hero = new SpatialHeroScene(options, vi.fn(), manager, {} as EnvironmentCache);
		await hero.loaded;
		expect(maps.get('wood')?.colorSpace).toBe(SRGBColorSpace);
		for (const url of ['normal', 'roughness']) expect(maps.get(url)?.colorSpace).toBe(NoColorSpace);
		for (const map of maps.values()) expect(map.repeat.toArray()).toEqual([2, 1]);
		hero.dispose();
		for (const map of maps.values()) expect(map.dispose).toHaveBeenCalledOnce();
	} finally {
		manager.dispose();
		load.mockRestore();
	}
});

it('reuses scene resources across a detail trip without retaining canvas listeners', async () => {
	const source = registration(),
		destination = registration();
	const config = {
		...source.read(),
		elements: [],
		environment: { surface: { size: [1, 1] as const, texture: 'wood' } }
	};
	source.read = destination.read = () => config;
	const texture = new Texture();
	const dispose = vi.spyOn(texture, 'dispose');
	const load = vi.spyOn(TextureLoader.prototype, 'loadAsync').mockResolvedValue(texture);
	const manager = new SpatialElementAssetManager({
		loader: { load: async () => ({ scene: new Group() }) }
	});
	const on = vi.spyOn(source.canvas, 'addEventListener');
	const globalOn = vi.spyOn(window, 'addEventListener');
	const hero = new SpatialHeroScene(source, vi.fn(), manager, {} as EnvironmentCache);
	try {
		await hero.loaded;
		const off = vi.spyOn(source.canvas, 'removeEventListener');
		const globalOff = vi.spyOn(window, 'removeEventListener');
		hero['orbit'].turn(75, 35, 100, 100, undefined, false);
		hero['orbit'].step(0, true);
		expect(hero.manuallyAdjusted).toBe(true);
		expect(hero.suspend()).toBe(true);
		for (const [type, handler] of on.mock.calls)
			expect(off.mock.calls.some(([name, fn]) => name === type && fn === handler)).toBe(true);
		for (const [type, handler] of globalOn.mock.calls)
			expect(globalOff.mock.calls.some(([name, fn]) => name === type && fn === handler)).toBe(true);
		expect(hero.resume(registration())).toBe(false);
		expect(hero.resume(destination)).toBe(true);
		expect(hero.manuallyAdjusted).toBe(false);
		expect(hero.canvas).toBe(destination.canvas);
		expect(load).toHaveBeenCalledTimes(1);
		expect(dispose).not.toHaveBeenCalled();
	} finally {
		hero.dispose();
		manager.dispose();
		load.mockRestore();
	}
	expect(dispose).toHaveBeenCalledOnce();
});

it('can bind an in-flight hover load without registering any speculative input handlers', async () => {
	const draft = registration(), destination = registration();
	const listen = vi.spyOn(window, 'addEventListener');
	const load = vi.fn(async () => ({ scene: new Group() }));
	const manager = new SpatialElementAssetManager({ loader: { load } });
	const hero = new SpatialHeroScene(draft, vi.fn(), manager, {} as EnvironmentCache,
		undefined, false, undefined, new Set(['car']));
	try {
		expect(listen).not.toHaveBeenCalled();
		expect(hero.resume(destination)).toBe(true);
		expect(hero.canvas).toBe(destination.canvas);
		await hero.loaded;
		expect(hero.journeyView()?.registration).toBe(destination);
		expect(hero.journeyView()?.models.map(model => model.id)).toEqual(['car']);
		expect(load).toHaveBeenCalledOnce();
		expect(listen).toHaveBeenCalled();
	} finally {
		hero.dispose();
		manager.dispose();
	}
});

it('releases a hero unmounted while its shared model is still loading', async () => {
	let complete!: (asset: { scene: Group; dispose: () => void }) => void;
	const dispose = vi.fn(),
		invalidate = vi.fn();
	const manager = new SpatialElementAssetManager({
		maxIdleEntries: 0,
		loader: {
			load: () =>
				new Promise((resolve) => {
					complete = resolve;
				})
		}
	});
	const hero = new SpatialHeroScene(registration(), invalidate, manager, {} as EnvironmentCache);
	await vi.waitFor(() => expect(complete).toBeTypeOf('function'));
	hero.dispose();
	complete({ scene: new Group(), dispose });
	await vi.waitFor(() => expect(dispose).toHaveBeenCalledTimes(1));
	expect(invalidate).not.toHaveBeenCalled();
	manager.dispose();
});

it('shares model resources with other stage consumers and releases the live instance', async () => {
	const load = vi.fn(async () => ({ scene: new Group() }));
	const manager = new SpatialElementAssetManager({ loader: { load } });
	const other = manager.acquire({ url: '/car.glb', revision: 'url-versioned', format: 'glb' });
	await other.ready;
	const hero = new SpatialHeroScene(registration(), vi.fn(), manager, {} as EnvironmentCache);
	await vi.waitFor(() => expect(hero.getStats().ready).toBe(true));
	expect(hero.getStats().instances).toBe(1);
	expect(load).toHaveBeenCalledTimes(1);
	hero.dispose();
	other.release();
	manager.dispose();
});

it.each([Math.PI / 4, Math.PI / 2])(
	'uses the same asset axes on both legs with a detail rotation of %f',
	async (x) => {
		const options = registration();
		const config = options.read();
		config.elements[0].element.model = { rotation: { x } };
		options.read = () => config;
		options.canvas.getBoundingClientRect = () =>
			({ left: 0, top: 0, width: 100, height: 100 }) as DOMRect;
		const manager = new SpatialElementAssetManager({
			loader: { load: async () => ({ scene: new Group() }) }
		});
		const environment = { pinTexture: () => undefined } as unknown as EnvironmentCache;
		const hero = new SpatialHeroScene(options, vi.fn(), manager, environment);
		vi.stubGlobal('innerWidth', 100);
		vi.stubGlobal('innerHeight', 100);
		try {
			await hero.loaded;
			vi.spyOn(hero, 'render').mockImplementation(() => {});
			const model = hero.getEndpoint('car')!;
			model.root.rotation.set(0.7, -0.15, 0.1);
			model.root.position.set(0, 0.1, -2);
			model.root.scale.setScalar(0.1);
			model.root.updateMatrixWorld(true);
			const table = model.root.matrixWorld.clone();
			const detailPose = new Matrix4().makeRotationX(x);
			const check = (matrix: Matrix4) => {
				table.elements.forEach((value, i) => expect(matrix.elements[i]).toBeCloseTo(value, 8));
			};
			const capture = hero.capture('car', {} as WebGPURenderer)!;
			check(capture.sourceProjection.model.clone().multiply(detailPose));
			capture.model.matrix.makeRotationY(1.2);
			capture.dispose();
			const target = hero.prepareDestination('car', {} as WebGPURenderer)!;
			check(target.model.clone().multiply(detailPose));
			hero.reveal();
			model.instance.scene.updateWorldMatrix(true, false);
			check(model.instance.scene.matrixWorld);
		} finally {
			hero.dispose();
			manager.dispose();
		}
	}
);

it.each([true, false])(
	'keeps only the moving instance alive until release (cancelled: %s)',
	async (cancelled) => {
		const options = registration();
		options.canvas.getBoundingClientRect = () =>
			({ left: 0, top: 0, width: 100, height: 100 }) as DOMRect;
		const manager = new SpatialElementAssetManager({
			loader: { load: async () => ({ scene: new Group() }) }
		});
		const environment = { pinTexture: () => undefined } as unknown as EnvironmentCache;
		const hero = new SpatialHeroScene(options, vi.fn(), manager, environment);
		await hero.loaded;
		vi.spyOn(hero, 'render').mockImplementation(() => {});
		vi.stubGlobal('innerWidth', 100);
		vi.stubGlobal('innerHeight', 100);
		try {
			const capture = hero.capture('car', {} as WebGPURenderer)!;
			expect(capture).toBeDefined();
			expect(hero.capture('car', {} as WebGPURenderer)).toBeUndefined();
			if (!cancelled) hero.dispose();
			expect(manager.getStats().activeInstances).toBe(1);
			capture.dispose();
			if (cancelled) {
				expect(hero.getStats().instances).toBe(1);
				hero.dispose();
			}
			expect(manager.getStats().activeInstances).toBe(0);
			expect(manager.getStats().activeLeases).toBe(0);
		} finally {
			vi.unstubAllGlobals();
			manager.dispose();
		}
	}
);

it.each([true, false])(
	'loads only the preview and preserves the same pose on refinement (success=%s)',
	async (success) => {
		const source = registration(),
			destination = registration();
		const config = source.read();
		config.elements[0].element.geometry = { low: '/light.glb', high: '/full.glb' };
		config.elements[0].element.model = { rotation: { y: 0.3 } };
		source.read = destination.read = () => config;
		const style = { setProperty: vi.fn(), removeProperty: vi.fn() };
		const hitArea = Object.assign(new EventTarget(), {
			setAttribute: vi.fn(),
			removeAttribute: vi.fn(),
			style,
			matches: (selector: string) => selector === '.ps-card',
			getBoundingClientRect: () => ({ left: 100, top: 100, width: 400, height: 300 })
		}) as unknown as HTMLElement;
		source.preview = { occurrence: 'first', hitArea };
		const requests: string[] = [];
		const manager = new SpatialElementAssetManager({
			maxIdleEntries: 0,
			loader: {
				load: async ({ url }) => {
					requests.push(url);
					if (!success && url === '/full.glb') throw new Error('offline');
					const scene = new Group();
					scene.name = url;
					return { scene };
				}
			}
		});
		const scene = new SpatialHeroScene(source, vi.fn(), manager, {} as EnvironmentCache);
		try {
			await scene.loaded;
			expect(requests).toEqual(['/light.glb']);
			const model = scene.getEndpoint('car')!;
			const parent = model.instance.scene.parent;
			scene.approachPreview({ x: 66, y: 200 });
			expect(style.setProperty).toHaveBeenCalledWith('--spatial-card-proximity', '50%');
			expect(scene.suspend()).toBe(true);
			expect(style.removeProperty).toHaveBeenCalledWith('--spatial-card-proximity');
			expect(scene.resume(destination)).toBe(true);
			scene['refineAfterArrival']();
			await vi.waitFor(() => {
				expect(requests).toEqual(['/light.glb', '/full.glb']);
				if (success) expect(scene['swapGeometry']).toBeTypeOf('function');
				else expect(manager.getStats().activeLeases).toBe(1);
			});
			// The rendered preview stays live until the frame boundary.
			expect(model.instance.scene.name).toBe('/light.glb');
			scene['swapGeometry']?.();
			scene['swapGeometry'] = undefined;
			expect(requests).toEqual(['/light.glb', '/full.glb']);
			expect(model.instance.scene.name).toBe(success ? '/full.glb' : '/light.glb');
			expect(model.instance.scene.parent).toBe(parent);
			expect(parent?.children).toHaveLength(1);
			expect(manager.getStats()).toMatchObject({ activeInstances: 1, activeLeases: 1 });
		} finally {
			scene.dispose();
			manager.dispose();
		}
		expect(manager.getStats()).toMatchObject({ activeInstances: 0, activeLeases: 0 });
	}
);

it('interpolates per-scene distances without moving the hero or breaking old shots', () => {
	const camera = { previewDistance: 0.8 };
	expect(previewDistance(camera, 1, 0.045)).toBe(0.8);
	expect(previewDistance(camera, 0.5, 0.045)).toBeCloseTo(0.9);
	expect(previewDistance(camera, 0, 0.045)).toBe(1);
	for (const value of [undefined, 0, -1, Infinity, NaN])
		expect(previewDistance({ previewDistance: value }, 1, 0.045)).toBe(1.045);
});

it('keeps opaque decoration in the hit test without offering it as a target', async () => {
	const options = registration();
	const config = options.read();
	const car = config.elements[0];
	const front = { ...car, href: null };
	options.read = () => ({ ...config, elements: [front, car], highlight: true });
	const load = async () => ({ scene: new Group().add(new Mesh(new BoxGeometry())) });
	const assets = new SpatialElementAssetManager({ loader: { load } });
	const hero = new SpatialHeroScene(options, vi.fn(), assets, {} as EnvironmentCache);
	try {
		await hero.loaded;
		const camera = hero['camera'];
		camera.position.set(0, 0, 5);
		camera.updateMatrixWorld();
		camera.updateProjectionMatrix();
		const place = (x: number) => {
			for (const { index, root } of hero['models']) {
				root.position.set(index === 0 ? x : 0, 0, index === 0 ? 2 : 0);
				root.updateMatrixWorld();
			}
			hero['updateModelAnchors'](true, 0);
		};
		place(0);
		expect(hero['pick'](new Vector2(0, 0))).toBeUndefined();
		expect(hero.getEndpoint('car')?.index).toBe(1);
		place(2);
		expect(hero['pick'](new Vector2(0, 0))).toBe(1);
	} finally {
		hero.dispose();
		assets.dispose();
	}
});

it('refines and shrinks an auto mesh only after crossing its hysteresis band', async () => {
	const source = registration();
	const config = source.read();
	config.elements[0].element.geometry = { low: '/low.glb', high: '/high.glb', heroLod: 'auto', heroLodPixels: 60 };
	source.read = () => config;
	const requests: string[] = [];
	const manager = new SpatialElementAssetManager({
		maxIdleEntries: 0,
		loader: { load: async ({ url }) => {
			requests.push(url);
			const scene = new Group();
			scene.name = url;
			return { scene };
		} }
	});
	const scene = new SpatialHeroScene(source, vi.fn(), manager, {} as EnvironmentCache);
	try {
		await scene.loaded;
		const model = scene.getEndpoint('car')!;
		const resize = (width: number) => {
			model.projected.min.set(0, 0, 0);
			model.projected.max.set(width / 50, 0.1, 0.1);
			scene['refineAfterArrival']();
		};
		const commit = async () => {
			await vi.waitFor(() => expect(scene['swapGeometry']).toBeTypeOf('function'));
			scene['swapGeometry']!();
			scene['swapGeometry'] = undefined;
		};
		resize(40);
		expect(requests).toEqual(['/low.glb']);
		resize(80);
		await commit();
		expect(model.instance.scene.name).toBe('/high.glb');
		resize(54);
		expect(scene['refining']).toBeUndefined();
		resize(42);
		await commit();
		expect(model.instance.scene.name).toBe('/low.glb');
		expect(manager.getStats()).toMatchObject({ activeInstances: 1, activeLeases: 1 });
	} finally { scene.dispose(); manager.dispose(); }
	expect(manager.getStats().activeLeases).toBe(0);
});

it('supersamples detailed heroes within budget without changing preview or portal targets', () => {
	const area = 1920 * 800;
	expect(heroPixelRatio(area)).toBe(1);
	expect(heroPixelRatio(area, 2)).toBe(2);
	expect(heroPixelRatio(area, NaN)).toBe(1);
	expect(heroPixelRatio(area, 5)).toBe(2);
	expect(heroPixelRatio(3840 * 2160, 2) ** 2 * 3840 * 2160).toBeCloseTo(6220800);
	expect(heroPixelRatio(area, 2, true)).toEqual(heroPixelRatio(area, 1, true));
	expect(heroPixelRatio(area, 2, false, true)).toEqual(heroPixelRatio(area, 1, false, true));
});
