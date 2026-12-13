import { expect, it, vi } from 'vitest';
import * as THREE from 'three/webgpu';
import { RoomFocus } from './RoomFocus.js';
import { createContact, placeContact } from './SpatialEnvironmentWorld.js';

it('filters once per camera pose at reduced resolution and releases both targets', () => {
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
	expect(draw).toHaveBeenCalledTimes(2);
	expect(seen.size).toBe(2);
	const disposals = [...seen].map((t) => {
		expect([t.width, t.height]).toEqual([288, 180]);
		return vi.spyOn(t, 'dispose');
	});
	expect(camera.layers.mask).toBe(1 << 30);
	expect(renderer.autoClear).toBe(false);
	expect(target).toBe(parent);
	camera.position.x += 1;
	camera.updateMatrixWorld();
	focus.render(renderer, camera);
	expect(draw).toHaveBeenCalledTimes(4);
	camera.zoom = 2;
	camera.updateProjectionMatrix();
	draw.mockImplementationOnce(() => {
		throw new Error('render failed');
	});
	expect(() => focus.render(renderer, camera)).toThrow('render failed');
	expect(renderer.autoClear).toBe(false);
	expect(target).toBe(parent);
	expect(focus.render(renderer, camera)).toBe(2);
	expect(focus.render(renderer, camera)).toBe(0);
	focus.dispose();
	expect(support.children).toHaveLength(0);
	for (const dispose of disposals) expect(dispose).toHaveBeenCalledOnce();
	parent.dispose();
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
