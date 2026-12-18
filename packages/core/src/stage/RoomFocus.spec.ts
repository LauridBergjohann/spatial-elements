import { expect, it, vi } from 'vitest';
import * as THREE from 'three/webgpu';
import { RoomFocus } from './RoomFocus.js';
import { acquireWorld, createContact, placeContact } from './SpatialEnvironmentWorld.js';

it('filters once per camera pose at reduced resolution and releases all three targets', () => {
	const support = new THREE.Group();
	const focus = new RoomFocus({ near: 4, far: 9, radius: 0.018 }, support);
	const parent = new THREE.RenderTarget(1440, 900);
	let target = parent;
	const seen = new Set<THREE.RenderTarget>();
	const draw = vi.fn(() => {
		seen.add(target);
	});
	const renderer = {
		getRenderTarget: () => target,
		setRenderTarget: (next: THREE.RenderTarget) => {
			target = next;
		},
		autoClear: false,
		render: draw
	} as unknown as THREE.WebGPURenderer;
	const camera = new THREE.PerspectiveCamera();
	camera.layers.set(30);
	focus.render(renderer, camera);
	focus.render(renderer, camera.clone());
	expect(draw).toHaveBeenCalledTimes(3);
	expect(seen.size).toBe(3);
	for (const t of seen) expect([t.width, t.height]).toEqual(t === focus['capture'] ? [814, 522] : [407, 261]);
	parent.setSize(448, 304);
	focus.render(renderer, camera);
	for (const t of seen) expect([t.width, t.height]).toEqual(t === focus['capture'] ? [612, 426] : [306, 213]);
	const disposals = [...seen].map((t) => {
		return vi.spyOn(t, 'dispose');
	});
	expect(camera.layers.mask).toBe(1 << 30);
	expect(renderer.autoClear).toBe(false);
	expect(target).toBe(parent);
	camera.position.x += 1;
	camera.updateMatrixWorld();
	focus.render(renderer, camera);
	expect(draw).toHaveBeenCalledTimes(9);
	camera.zoom = 2;
	camera.updateProjectionMatrix();
	draw.mockImplementationOnce(() => {
		throw new Error('render failed');
	});
	expect(() => focus.render(renderer, camera)).toThrow('render failed');
	expect(renderer.autoClear).toBe(false);
	expect(target).toBe(parent);
	expect(focus.render(renderer, camera)).toBe(3);
	expect(focus.render(renderer, camera)).toBe(0);
	focus.dispose();
	expect(support.children).toHaveLength(0);
	for (const dispose of disposals) expect(dispose).toHaveBeenCalledOnce();
	parent.dispose();
});

it('holds the detail room crop across flight, scroll and warm-up targets until the display resizes', () => {
	const focus = new RoomFocus({ near: 5, far: 12, radius: 0.013 }, new THREE.Group());
	const output = new THREE.RenderTarget(1916, 908);
	const eye = new THREE.PerspectiveCamera();
	eye.setViewOffset(1916, 908, 173, 25, 1916, 908);
	const size = new THREE.Vector2(1916, 908);
	let target: THREE.RenderTarget | null = null;
	const renderer = {
		getDrawingBufferSize: (out: THREE.Vector2) => out.copy(size),
		getRenderTarget: () => target,
		setRenderTarget: (next: THREE.RenderTarget | null) => { target = next; },
		render: vi.fn()
	} as unknown as THREE.WebGPURenderer;
	const draw = () => focus.renderDetail(renderer, eye, 0, 1);
	try {
		expect(draw()).toBe(3);
		const crop = focus['crop'].value.clone();
		const projection = focus['camera'].projectionMatrix.clone();
		target = output;
		for (const [w, h] of [[1916, 908], [1571, 745], [1051, 498], [1916, 908]]) {
			output.setSize(w, h);
			expect(draw()).toBe(0);
			expect(focus['crop'].value).toEqual(crop);
			expect(focus['camera'].projectionMatrix).toEqual(projection);
		}
		eye.position.y -= 0.2;
		eye.updateMatrixWorld();
		expect(draw()).toBe(3);
		expect(focus['crop'].value).toEqual(crop);
		size.set(908, 1916);
		expect(draw()).toBe(3);
		expect(focus['crop'].value).not.toEqual(crop);
	} finally {
		focus.dispose();
		output.dispose();
	}
});

it('allows fine room details to use a denser card buffer without resizing the full view', () => {
	const focus = new RoomFocus({ near: 1, far: 3, radius: 0.012, previewResolution: 320 }, new THREE.Group());
	const output = new THREE.RenderTarget(480, 360);
	const renderer = {
		getRenderTarget: () => output,
		setRenderTarget: vi.fn(),
		render: vi.fn()
	} as unknown as THREE.WebGPURenderer;
	const eye = new THREE.PerspectiveCamera();
	try {
		focus.render(renderer, eye, 0, 1, true);
		expect(focus['capture'].width).toBe(2 * (320 + 18));
		focus.render(renderer, eye);
		expect(focus['capture'].width).toBe(2 * (288 + 18));
	} finally {
		focus.dispose();
		output.dispose();
	}
});

it('reprojects room points at their own depths without new passes during passive motion', () => {
	const focus = new RoomFocus({ near: 1, far: 3, radius: 0.012 }, new THREE.Group());
	const output = new THREE.RenderTarget(480, 360);
	let current = output;
	let mrt: THREE.MRTNode | null = null;
	const renderer = {
		getRenderTarget: () => current,
		setRenderTarget: (target: THREE.RenderTarget) => { current = target; },
		getMRT: () => mrt,
		setMRT: (next: THREE.MRTNode | null) => { mrt = next; },
		render: vi.fn()
	};
	const origin = new THREE.PerspectiveCamera(42, 4 / 3, 0.05, 1000);
	origin.setViewOffset(480, 360, 20, 32, 480, 360);
	origin.position.set(0.1, 0.5, 1.5);
	origin.lookAt(0, 0.3, 0);
	origin.updateMatrixWorld();
	const eye = origin.clone();
	const draw = (anchor?: THREE.PerspectiveCamera) =>
		focus.render(renderer as unknown as THREE.WebGPURenderer, eye, 0, 1, true, anchor);
	try {
		expect(draw(origin)).toBe(3);
		expect(mrt).toBeNull();
		eye.position.x += 0.075;
		eye.position.y -= 0.02;
		eye.lookAt(0, 0.3, 0);
		eye.updateMatrixWorld();
		expect(draw(origin)).toBe(0);
		expect(renderer.render).toHaveBeenCalledTimes(3);
		for (const point of [new THREE.Vector3(0.2, 0.1, -0.5), new THREE.Vector3(-0.2, 0.4, -4)]) {
			const projected = point.clone().project(eye);
			const ray = new THREE.Vector3(0.5 + projected.x / 2, 0.5 - projected.y / 2, 1)
				.applyMatrix3(focus['rays'].value);
			const offset = focus['origin'].value;
			const depth = -point.clone().applyMatrix4(origin.matrixWorldInverse).z;
			ray.multiplyScalar((1 - offset.z / depth) / ray.z).addScaledVector(offset, 1 / depth);
			const expected = point.clone().project(focus['camera']);
			expect(ray.x).toBeCloseTo(0.5 + expected.x / 2, 8);
			expect(ray.y).toBeCloseTo(0.5 - expected.y / 2, 8);
		}
		expect(draw()).toBe(3);
		expect(focus['origin'].value.length()).toBeCloseTo(0);
		expect(draw(origin)).toBe(3);
		origin.position.y += 0.1;
		origin.updateMatrixWorld();
		renderer.render.mockImplementationOnce(() => { throw new Error('interrupted'); });
		expect(() => draw(origin)).toThrow('interrupted');
		expect(mrt).toBeNull();
		expect(current).toBe(output);
		expect(draw(origin)).toBe(3);
	} finally {
		focus.dispose();
		output.dispose();
	}
});

it('anchors an atlas shadow to the same floor position across desktop and portrait', () => {
	const owned: { dispose(): void }[] = [];
	const placement = {
		restOnSurface: true,
		scale: 1.6,
		rotation: [0, -0.39, 0],
		shadowTile: { index: 1, size: 2.6, offset: [0.24, -0.125] }
	} as const;
	const group = createContact(new THREE.Texture(), true, placement, new THREE.Box3(), owned, {
		map: new THREE.Texture(),
		columns: 3
	})!;
	const mesh = group.children[0] as THREE.Mesh;
	for (const x of [1.62, 0.72]) {
		placeContact(group, placement, { ...placement, position: [x, 0, -4] });
		const center = mesh.getWorldPosition(new THREE.Vector3());
		expect(center.x).toBeCloseTo(x + 1.6 * 0.24);
		expect(center.z).toBeCloseTo(-4 - 1.6 * 0.125);
	}
	const uv = mesh.geometry.attributes.uv;
	expect(uv.getX(0)).toBeCloseTo(1 / 3);
	expect(uv.getX(1)).toBeCloseTo(2 / 3);
	for (const resource of owned) resource.dispose();
});

it('filters the original room at a fixed resolution, with stable brightness and a cached idle frame', () => {
	const focus = new RoomFocus({ radius: 0.013, near: 5, far: 12 }, new THREE.Group());
	const output = new THREE.RenderTarget(1916, 902);
	const eye = new THREE.PerspectiveCamera();
	eye.setViewOffset(1916, 902, 180, 34, 1916, 902);
	const original = eye.projectionMatrix.clone();
	let current = output;
	const renderer = {
		autoClear: false,
		getRenderTarget: () => current,
		setRenderTarget: (target: THREE.RenderTarget) => { current = target; },
		render: vi.fn()
	};
	const draw = (softness: number, floor: number) =>
		focus.render(renderer as unknown as THREE.WebGPURenderer, eye, softness, floor);
	try {
		for (const t of [0, 0.25, 0.5, 0.75, 1, 0]) {
			expect(draw(t, 1)).toBe(3);
			expect(draw(t, 1)).toBe(0);
			expect(draw(t, 0)).toBe(3);
			expect(current).toBe(output);
			expect(renderer.autoClear).toBe(false);
			expect(eye.projectionMatrix).toEqual(original);
			expect(focus['capture'].texture.generateMipmaps).toBe(false);
			const energy = focus['taps'].reduce((sum, tap) => sum + 2 * tap.value.y, focus['centre'].value);
			expect(energy).toBeCloseTo(1, 10);
			const horizontal = focus['coverage'].reduce((sum, tap) => sum + 2 * tap.value, focus['centre'].value);
			expect(horizontal).toBeCloseTo(1, 10);
			const crop = focus['crop'].value;
			const projection = focus['camera'].projectionMatrix.elements;
			for (const i of [0, 4, 8, 12]) {
				expect(projection[i] / crop.x).toBeCloseTo(original.elements[i], 9);
				expect(projection[i + 1] / crop.y).toBeCloseTo(original.elements[i + 1], 9);
			}
		}
	} finally {
		focus.dispose();
		output.dispose();
	}
});

it('filters only the room around a tabletop and releases it after the last owner', async () => {
	const props = ['room', 'legs', 'display'].map((name) => ({
		scene: Object.assign(new THREE.Group(), { name }),
		dispose: vi.fn()
	}));
	const assets = {
		acquire: ({ url }: { url: string }) => ({
			createInstance: async () => props.find(({ scene }) => scene.name === url)!,
			release: vi.fn()
		})
	};
	const cache = {} as never;
	const env = {
		depthOfField: { near: 1, far: 3, radius: 0.016 },
		surface: { size: [1.6, 0.8] },
		objects: [
			{ layer: 'room', resource: { url: 'room', format: 'glb', revision: '1' } },
			{ resource: { url: 'legs', format: 'glb', revision: '1' } },
			{ resource: { url: 'display', format: 'glb', revision: '1' }, spatialElementId: 'camera' }
		]
	} as const;
	const hero = acquireWorld(env, assets as never, cache);
	const detail = acquireWorld(env, assets as never, cache, 'camera');
	await hero.value.loaded;
	const world = hero.value;
	expect(world.focus?.scene.children).toEqual([props[0].scene]);
	expect(world.solids).not.toContain(props[0].scene);
	for (const { scene } of props.slice(1)) expect(scene.parent).toBe(world.support);
	expect(world.accessories.get(props[2].scene)).toBe('camera');
	const dispose = vi.spyOn(world.focus!, 'dispose');
	hero.release();
	expect(dispose).not.toHaveBeenCalled();
	detail.release();
	expect(dispose).toHaveBeenCalledOnce();
	for (const prop of props) expect(prop.dispose).toHaveBeenCalledOnce();
});
