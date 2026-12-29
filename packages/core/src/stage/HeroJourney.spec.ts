import { expect, it, vi } from 'vitest';
import {
	BoxGeometry,
	Mesh,
	MeshBasicMaterial,
	PlaneGeometry,
	Texture,
	PerspectiveCamera,
	Scene,
	Group,
	Vector3,
	type WebGPURenderer
} from 'three/webgpu';
import type { SpatialHeroScene } from './SpatialHeroScene.js';
import { interpolateLens, pairHeroObjects, prepareHeroRoom, trackHeroPair } from './HeroJourney.js';

it('pairs all shared objects once, reserving exact repeated placements before matching by object id', () => {
	const old = [
		{ id: 'tool', placement: 'left', index: 0 },
		{ id: 'tool', placement: 'right', index: 1 },
		{ id: 'desk', index: 2 },
		{ id: 'car', index: 3 }
	];
	const next = [
		{ id: 'car', index: 0 },
		{ id: 'tool', placement: 'right', index: 1 },
		{ id: 'room', index: 2 },
		{ id: 'tool', placement: 'centre', index: 3 }
	];
	const pairs = pairHeroObjects([...old].reverse(), next);
	expect(pairs.map(({ from, to }) => [from.index, to.index]).sort()).toEqual([
		[0, 3],
		[1, 1],
		[3, 0]
	]);
	expect(pairHeroObjects(old, [next[1]])).toEqual([{ from: old[1], to: next[1] }]);
	expect(pairHeroObjects([old[2]], next)).toHaveLength(0);
});

it('matches both endpoint projections after a manual orbit, pan and zoom', () => {
	const a = new PerspectiveCamera(38, 2, 0.05, 1000),
		b = new PerspectiveCamera(55, 1.6, 0.02, 1000);
	a.position.set(-1, 1, 2);
	a.rotation.set(0.13, -0.5, 0.05);
	a.zoom = 2.5;
	a.setViewOffset(2, 1, 0.12, -0.08, 2, 1);
	b.position.set(1, 2, 1);
	const camera = new PerspectiveCamera();
	for (const [t, end] of [
		[0, a],
		[1, b]
	] as const) {
		interpolateLens(camera, a, b, t, end.aspect);
		end.updateMatrixWorld();
		for (const key of ['projectionMatrix', 'matrixWorldInverse'] as const) {
			camera[key].elements.forEach((v, i) => expect(v).toBeCloseTo(end[key].elements[i], 6));
		}
	}
	interpolateLens(camera, a, b, 0.5, 1.8);
	expect(camera.position.toArray()).toEqual([0, 1.5, 1.5]);
	expect(camera.quaternion.angleTo(a.quaternion)).toBeCloseTo(
		a.quaternion.angleTo(b.quaternion) / 2
	);
});

it('reuses each room only while its frame, shared models and lens are current', () => {
	const frame = { width: 1440, height: 900, progress: 0, reducedMotion: false };
	function endpoint() {
		const root = new Group();
		const scene = new Scene();
		scene.add(root);
		const view = {
			camera: new PerspectiveCamera(),
			scene,
			models: [{ id: 'pickup', index: 0, root }],
			lights: [],
			exposure: 1,
			roomRevision: 22,
			registration: { canvas: { getBoundingClientRect: () => frame }, frame: () => frame },
			draw: vi.fn(() => expect(root.visible).toBe(false))
		} as unknown as NonNullable<ReturnType<SpatialHeroScene['journeyView']>>;
		return {
			view,
			hero: { journeyView: () => view, render: vi.fn() } as unknown as SpatialHeroScene
		};
	}
	const from = endpoint(),
		to = endpoint();
	const renderer = { shadowMap: {}, backend: {} } as unknown as WebGPURenderer;
	for (const name of [
		'getCanvasTarget',
		'setCanvasTarget',
		'getOutputRenderTarget',
		'setOutputRenderTarget',
		'getRenderTarget',
		'setRenderTarget',
		'getClearColor',
		'getClearAlpha',
		'setClearColor',
		'getViewport',
		'setViewport',
		'getScissor',
		'setScissor',
		'getScissorTest',
		'setScissorTest',
		'setPixelRatio',
		'setSize',
		'render'
	])
		Object.assign(renderer, { [name]: vi.fn() });
	const result = prepareHeroRoom(renderer, from.hero, to.hero)!;
	try {
		for (const { view } of [from, to]) {
			expect(view.draw).toHaveBeenCalledOnce();
			expect(view.models[0].root.parent).toBe(view.scene);
			expect(view.models[0].root.visible).toBe(true);
		}
		expect(result.matchesSource(from.view)).toBe(true);
		expect(result.matchesSource({ ...from.view, roomRevision: 23 })).toBe(false);
		const box = { ...frame, left: 0, top: 0 };
		expect(result.matches(box, to.view.camera, to.view.models)).toBe(true);
		expect(result.matches(box, to.view.camera, [])).toBe(false);
		expect(result.matches({ ...box, height: 700 }, to.view.camera, to.view.models)).toBe(false);
		to.view.camera.zoom = 2;
		to.view.camera.updateProjectionMatrix();
		expect(result.matches(box, to.view.camera, to.view.models)).toBe(false);
	} finally {
		result.composite.dispose();
	}
});

it.each([true, false])(
	'keeps projected centres on course with the contact patch (returning %s)',
	(back) => {
		function endpoint(height: number, top: number, scale: number) {
			const root = new Group();
			const contact = new Group();
			const mesh = new Mesh(new BoxGeometry());
			mesh.position.set(0.35, 0.6, 0);
			root.add(mesh);
			root.position.set(0.5 - scale, 0, scale / 3);
			root.rotation.y = scale;
			root.scale.setScalar(scale);
			contact.position.copy(root.position).y -= 0.2;
			const camera = new PerspectiveCamera(38 + scale * 10, 1200 / height, 0.01, 100);
			camera.position.set(-scale, 1.8, 2 + 3 * scale);
			camera.lookAt(0, 0.35, 0);
			camera.setViewOffset(1200, height, 25, top, 1200, height);
			camera.updateMatrixWorld();
			return { root, contact, camera, box: { left: 0, top, width: 1200, height } };
		}
		const ends = [endpoint(560, 32, 0.08), endpoint(900, 0, 1.4)];
		const [a, b] = back ? ends.reverse() : ends;
		const centre = new Vector3(0.35, 0.6, 0);
		const y = ({ root, camera, box }: typeof a) =>
			box.top + ((1 - root.localToWorld(centre.clone()).project(camera).y) * box.height) / 2;
		const start = y(a),
			end = y(b);
		const path = trackHeroPair(a, b, a.camera, a.box);
		const camera = new PerspectiveCamera();
		const position = a.root.position.clone();
		for (const t of [0, 0.1, 0.4, 0.6, 0.95, 1]) {
			const box = {
				...a.box,
				top: a.box.top + (b.box.top - a.box.top) * t,
				height: a.box.height + (b.box.height - a.box.height) * t
			};
			interpolateLens(camera, a.camera, b.camera, t, box.width / box.height);
			path.sample(t, camera, box, b.camera, b.box);
			expect(y({ ...a, camera, box })).toBeCloseTo(start + (end - start) * t, 6);
			expect(a.root.position.y - a.contact.position.y).toBeCloseTo(0.2, 8);
			const original = position.clone().lerp(b.root.position, t * (1.45 - 0.45 * t));
			const offset = a.root.position
				.clone()
				.sub(original)
				.applyQuaternion(camera.quaternion.clone().invert());
			expect(offset.x).toBeCloseTo(0, 8);
			expect(offset.z).toBeCloseTo(0, 8);
		}
		path.reset();
		expect(a.root.position).toEqual(position);
		expect(y(a)).toBeCloseTo(start, 6);
	}
);

it('crossfades two baked shadows in the tracked pose and restores both rooms', () => {
	const make = (opacity: number) => {
		const contact = new Group();
		const patch = new Mesh(new PlaneGeometry(), new MeshBasicMaterial({
			map: new Texture(), transparent: true, opacity
		}));
		contact.add(patch);
		return { root: new Group(), contact, patch };
	};
	const a = make(0.8), b = make(0.6);
	const eye = new PerspectiveCamera();
	const box = { top: 0, left: 0, width: 900, height: 600 };
	const path = trackHeroPair(a, b, eye, box);
	const copy = a.contact.children[1] as typeof b.patch;
	expect(copy.geometry).toBe(b.patch.geometry);
	expect(copy.material.map).toBe(b.patch.material.map);
	const release = vi.spyOn(copy.material, 'dispose');
	for (const t of [0, 0.25, 0.5, 0.75, 1]) {
		path.sample(t, eye, box, eye, box);
		expect(a.patch.material.opacity).toBeCloseTo((1 - t) * 0.8);
		expect(copy.material.opacity).toBeCloseTo(t * 0.6);
		expect(b.patch.material.opacity).toBe(0.6);
	}
	path.reset();
	expect(release).toHaveBeenCalledOnce();
	expect(a.contact.children).toEqual([a.patch]);
	expect(a.patch.material.opacity).toBe(0.8);
});
