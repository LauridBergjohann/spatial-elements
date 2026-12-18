import * as THREE from 'three/webgpu';
import { afterEach, expect, test, vi } from 'vitest';
import { CatalogModelOutline } from './CatalogModelOutline.js';
import { DEFAULT_INTERACTION_THEME } from '../stage/stageConstants.js';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function fixture() {
	vi.stubGlobal('innerWidth', 1440); vi.stubGlobal('innerHeight', 900);
	let target: THREE.RenderTarget | null = null, scissorTest = true, alpha = 1;
	const scissor = new THREE.Vector4(0, 0, 0, 0), viewport = new THREE.Vector4(0, 0, 1440, 900), color = new THREE.Color(0xffffff);
	const renderer = {
		copyFramebufferToTexture:vi.fn(), getPixelRatio:()=>1, getDrawingBufferSize:(out: THREE.Vector2)=>out.set(1440,900),toneMappingExposure:1,
		getRenderTarget: () => target, setRenderTarget: (value: THREE.RenderTarget | null) => { target = value; },
		getViewport: (out: THREE.Vector4) => out.copy(viewport), setViewport: (value: THREE.Vector4) => viewport.copy(value),
		getScissor: (out: THREE.Vector4) => out.copy(scissor), setScissor: (value: THREE.Vector4) => scissor.copy(value),
		getScissorTest: () => scissorTest, setScissorTest: (value: boolean) => { scissorTest = value; },
		getClearColor: (out: THREE.Color) => out.copy(color), getClearAlpha: () => alpha,
		setClearColor: (value: THREE.ColorRepresentation, opacity: number) => { color.set(value); alpha = opacity; },
		clear: vi.fn(), render: vi.fn(() => { expect(target).not.toBeNull(); expect(scissorTest).toBe(false); })
	} as unknown as THREE.WebGPURenderer;
	const model = new THREE.Group();
	const camera = new THREE.PerspectiveCamera(); camera.position.z = 5; camera.updateMatrixWorld();
	const outline = new CatalogModelOutline();
	const draw = (width = 200, height = 200) => outline.render(renderer, camera, model, { left: 400, top: 200, width, height },
		{ left: 0, top: 0, width: 1440, height: 900 }, 0.5, DEFAULT_INTERACTION_THEME);
	return { renderer, outline, model, draw, scissor, viewport, color, get target() { return target; },
		get scissorTest() { return scissorTest; }, get alpha() { return alpha; } };
}

test('idle preparation renders its mask but preserves the zero-area Canvas output scissor', () => {
	const f = fixture();
	const quad = vi.spyOn(THREE.QuadMesh.prototype, 'render').mockImplementation(() => {
		expect(f.target).toBeNull(); expect(f.scissorTest).toBe(true);
		expect(f.scissor.toArray()).toEqual([0, 0, 0, 0]);
	});
	try {
		f.draw();
		expect(f.renderer.render).toHaveBeenCalledOnce(); expect(quad).toHaveBeenCalledOnce();
		expect(f.renderer.copyFramebufferToTexture).not.toHaveBeenCalled();
		expect(f.viewport.toArray()).toEqual([0, 0, 1440, 900]);
		expect(f.scissorTest).toBe(true); expect(f.color.getHex()).toBe(0xffffff); expect(f.alpha).toBe(1);
	} finally { f.outline.dispose(); }
});

test('outline masks preserve small silhouettes, reuse allocation during hover and cap large targets', () => {
	const f = fixture();
	vi.spyOn(THREE.QuadMesh.prototype, 'render').mockImplementation(() => {});
	try {
		f.draw();
		const capture = f.outline.getRenderTargets()[0];
		expect([capture.width, capture.height]).toEqual([256, 256]);
		const dispose = vi.spyOn(capture, 'dispose');
		f.draw(205, 202);
		expect(dispose).not.toHaveBeenCalled();
		// Oscillate just above and below the padded 256px boundary.
		f.draw(250, 202);
		expect(capture.width).toBe(320);
		dispose.mockClear();
		f.draw(242, 202);
		f.draw(250, 202);
		expect(dispose).not.toHaveBeenCalled();
		f.draw(200, 202);
		expect(capture.width).toBe(256);
		vi.stubGlobal('innerWidth', 4000); vi.stubGlobal('innerHeight', 3000);
		f.draw(2000, 1500);
		expect(capture.width).toBe(1024);
		expect(capture.height).toBeLessThanOrEqual(1024);
	} finally { f.outline.dispose(); }
});

test('Canvas and offscreen output retain separate pipeline owners while sharing the prepared mask and material', () => {
	const f = fixture(), output = new THREE.RenderTarget(800, 600);
	const quad = vi.spyOn(THREE.QuadMesh.prototype, 'render').mockImplementation(() => {});
	try {
		f.draw(); const canvasOwner = quad.mock.contexts.at(-1), capture = f.outline.getRenderTargets()[0];
		f.renderer.setRenderTarget(output); f.draw(); const offscreenOwner = quad.mock.contexts.at(-1);
		expect(offscreenOwner).not.toBe(canvasOwner); expect(offscreenOwner!.material).toBe(canvasOwner!.material);
		f.renderer.setRenderTarget(null); f.draw(); expect(quad.mock.contexts.at(-1)).toBe(canvasOwner);
		f.renderer.setRenderTarget(output); f.draw(); expect(quad.mock.contexts.at(-1)).toBe(offscreenOwner);
		expect(f.outline.getRenderTargets()).toEqual([capture]);
		expect(f.renderer.render).toHaveBeenCalledOnce();
	} finally { f.outline.dispose(); output.dispose(); }
});

test('a hero mask combines the product, depth-tests blockers and survives band changes', () => {
	const f = fixture();
	const camera = new THREE.PerspectiveCamera();
	const product = new THREE.Group();
	const blocker = new THREE.Mesh();
	product.add(new THREE.Mesh(), new THREE.Mesh());
	const hidden = new THREE.Mesh();
	hidden.visible = false;
	vi.spyOn(THREE.QuadMesh.prototype, 'render').mockImplementation(() => {});
	vi.mocked(f.renderer.render).mockImplementation((scene) => {
		const [mask, depth] = scene.children;
		expect(scene.children).toHaveLength(2);
		expect(mask.children).toHaveLength(2);
		const color = (node: THREE.Object3D) => (node as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.color.getHex();
		expect(mask.children.map(color)).toEqual([0xffffff, 0xffffff]);
		expect(color(depth)).toBe(0xff0000); // Preserve silhouette, erase visible coverage.
		expect(depth).not.toBe(blocker);
	});
	const clip = { left: 0, top: 0, width: 1440, height: 600 };
	const draw = (phase: number) => f.outline.render(f.renderer, camera, product,
		{ left: 420, top: 210, width: 160, height: 110 }, clip, 1, DEFAULT_INTERACTION_THEME,
		undefined, { ...clip, phase, occluders: [product, blocker, hidden] });
	try {
		draw(0.1);
		draw(0.5);
		expect(f.outline.getStats()).toMatchObject({ captures: 1, passes: 2, targets: 1 });
		camera.position.x = 0.1;
		camera.updateMatrixWorld();
		draw(0.8);
		expect(f.outline.getStats()).toMatchObject({ captures: 2, passes: 3, targets: 1 });
		expect(f.renderer.copyFramebufferToTexture).not.toHaveBeenCalled();
	} finally { f.outline.dispose(); }
});

test('a failed mask submission restores the source output, clipping, viewport and clear state', () => {
	const f = fixture();
	vi.mocked(f.renderer.render).mockImplementation(() => { throw new Error('mask submission'); });
	try {
		expect(f.draw).toThrow('mask submission');
		expect(f.target).toBeNull(); expect(f.scissorTest).toBe(true);
		expect(f.scissor.toArray()).toEqual([0, 0, 0, 0]);
		expect(f.viewport.toArray()).toEqual([0, 0, 1440, 900]);
		expect(f.color.getHex()).toBe(0xffffff); expect(f.alpha).toBe(1);
	} finally { f.outline.dispose(); }
});
