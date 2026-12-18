import { expect, test, vi } from 'vitest';
import * as THREE from 'three/webgpu';
import { InspectionOutlinePass } from './InspectionOutlinePass.js';
import { hiddenWidth, hoverWidth, selectionWidth } from './outlineStroke.js';

test('visible strokes share one CSS width and hidden edges remain narrower', () => {
	expect([hoverWidth, selectionWidth, hiddenWidth]).toEqual([3, 3, 2]);
});

test('only the selection tint copies the underlying stage, once per frame even with a preview', () => {
	vi.stubGlobal('innerWidth', 640);
	vi.stubGlobal('innerHeight', 480);
	const camera = new THREE.PerspectiveCamera(45, 640 / 480);
	camera.position.z = 5;
	camera.updateMatrixWorld();
	const scene = new THREE.Scene();
	const a = new THREE.Mesh(new THREE.BoxGeometry());
	const b = new THREE.Mesh(a.geometry);
	b.position.x = 1;
	scene.add(a, b);
	scene.updateMatrixWorld();
	const target = new THREE.RenderTarget(640, 480, {
		depthTexture: new THREE.DepthTexture(640, 480)
	});
	const pass = new InspectionOutlinePass(2);
	const copy = vi.fn();
	const renderer = {
		toneMappingExposure: 1,
		getRenderTarget: () => target,
		getCanvasTarget: vi.fn(),
		getClearColor: vi.fn(),
		getClearAlpha: vi.fn(),
		getViewport: vi.fn(),
		getScissor: vi.fn(),
		getScissorTest: vi.fn(),
		setRenderTarget: vi.fn(),
		setCanvasTarget: vi.fn(),
		setClearColor: vi.fn(),
		setViewport: vi.fn(),
		setScissor: vi.fn(),
		setScissorTest: vi.fn(),
		clear: vi.fn(),
		render: vi.fn(),
		copyFramebufferToTexture: copy
	} as unknown as THREE.WebGPURenderer;
	const draw = (selection: number) => {
		a.userData.inspectionSelected = selection > 0;
		pass.render(renderer, scene, camera, new Set([a, b]), '#007b5e', selection, 1, false, true);
	};
	try {
		draw(0);
		expect(copy).not.toHaveBeenCalled();
		draw(1);
		expect(copy).toHaveBeenCalledOnce();
		const area = copy.mock.calls[0][1] as THREE.Vector4;
		expect(area.z).toBeGreaterThan(0);
		expect(area.z).toBeLessThan(target.width);
		expect(area.w).toBeLessThan(target.height);
		draw(0.25);
		draw(0);
		expect(copy).toHaveBeenCalledTimes(2);
		expect(renderer.render).toHaveBeenCalledTimes(8);
	} finally {
		vi.unstubAllGlobals();
		pass.dispose();
		target.dispose();
		a.geometry.dispose();
		a.material.dispose();
		b.material.dispose();
	}
});
