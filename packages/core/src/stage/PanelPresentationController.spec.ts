import { afterEach, expect, test, vi } from 'vitest';
import * as THREE from 'three/webgpu';
import { PanelPresentationController, type PanelPresentationPorts } from './PanelPresentationController.js';
import type { StagePanelRuntime } from './StagePanelRuntime.js';
import type { StageMinimapState } from './minimap/MinimapState.js';
import { resolveLiquidGlassPanelOptions } from './LiquidGlassPanel.js';
import { getPanelFocusOpacity, getSequencedMinimapFocus, getStageUiFocus } from './stageMath.js';
import { resolveZoomLayout } from '../spatial-element/responsiveLayout.js';

afterEach(() => vi.unstubAllGlobals());

test('transient section opacity updates the existing panel without replacing its material', () => {
	vi.stubGlobal('window', { innerWidth: 1440, innerHeight: 900 });
	const camera = new THREE.PerspectiveCamera(); camera.position.z = 1400;
	const alpha = vi.fn(); let opacity = 1;
	const panel = { group: new THREE.Group(), pointerLift: 0, pointerReactive: false,
		options: resolveLiquidGlassPanelOptions({ width: 120, height: 40 }), surface: 'glass',
		glass: { setVisibilityAlpha: alpha } } as unknown as StagePanelRuntime;
	const material = panel.glass;
	const owner = new PanelPresentationController({ camera,
		registrations: () => [{ getPresentationOpacity: () => opacity }], minimaps: () => new Map(),
		frame: () => ({ pointer: { active: false }, minimapFocus: 0, uiFocus: 0, presentation: { active: false } }),
		visible: () => true, transitionOpacity: () => 1
	} as unknown as PanelPresentationPorts);
	owner.add(panel);
	for (const value of [1, 0.7, 0.25, 0, 0.3, 1]) {
		opacity = value; owner.updatePanelPointerInteraction(1 / 60);
		expect(alpha).toHaveBeenLastCalledWith(value); expect(panel.glass).toBe(material);
	}
});

test('zoom reveals a dock-hidden minimap surface and reverses without changing its dock state', () => {
	vi.stubGlobal('window', { innerWidth: 1440, innerHeight: 900, location: { search: '' } });
	const camera = new THREE.PerspectiveCamera(); camera.position.z = 1400;
	let focus = 0, fullscreen = false;
	const alpha = vi.fn();
	const minimap = { baseWidth: 120, baseHeight: 120, baseRadius: 12, pointerReveal: 0,
		layer: new THREE.Group(), options: { expandedHeight: 220 } } as StageMinimapState;
	const panel = { group: new THREE.Group(), pointerLift: 0, pointerReactive: false,
		options: resolveLiquidGlassPanelOptions({ width: 120, height: 120 }),
		surface: 'glass', glass: { setVisibilityAlpha: alpha, setVisualSize: vi.fn() }
	} as unknown as StagePanelRuntime;
	const owner = new PanelPresentationController({ camera,
		registrations: () => [{ getSurfaceOpacity: () => 0 }], minimaps: () => new Map([[0, minimap]]),
		frame: () => ({ pointer: { active: false }, minimapFocus: focus, uiFocus: focus, fullscreen, presentation: { active: false } }),
		visible: () => true, transitionOpacity: () => 1, updateMinimap: vi.fn()
	} as unknown as PanelPresentationPorts);
	owner.add(panel);
	for (const value of [0, 0.25, 0.5, 1, 0.5, 0]) {
		focus = value; owner.updatePanelPointerInteraction(1 / 60);
		expect(alpha).toHaveBeenLastCalledWith(value);
	}
	fullscreen = true; owner.updatePanelPointerInteraction(1 / 60);
	expect(alpha).toHaveBeenLastCalledWith(1);
});

test('a panel animation frame resolves responsive zoom geometry once and refreshes it next frame', () => {
	let width = 1700;
	const browser = { innerWidth: width, innerHeight: 900, location: { search: '' } };
	vi.stubGlobal('window', browser);
	let focus = 0.5;
	const camera = new THREE.PerspectiveCamera(); camera.position.z = 1400;
	const frame = vi.fn(() => ({ pointer: { active: false }, uiFocus: focus, minimapFocus: 0, presentation: { active: false } }));
	const zoomLayout = vi.fn(() => resolveZoomLayout({ width, height: 900 }));
	const registrations = vi.fn(() => []);
	const minimaps = vi.fn(() => new Map());
	const owner = new PanelPresentationController({ camera, frame, zoomLayout, registrations, minimaps,
		visible: () => true, transitionOpacity: () => 1 } as unknown as PanelPresentationPorts);
	const controls = Array.from({ length: 3 }, (_, i) => ({
		group: new THREE.Group(), pointerLift: 0, pointerReactive: false, focusReactive: 'top-right',
		options: resolveLiquidGlassPanelOptions({ width: 40, height: 40, position: { x: 100 + i * 48, y: 300 } }),
		surface: 'glass', glass: { setVisibilityAlpha: vi.fn() }
	} as unknown as StagePanelRuntime));
	for (const control of controls) owner.add(control);
	owner.updatePanelPointerInteraction(1 / 60);
	expect(frame).toHaveBeenCalledTimes(1);
	expect(zoomLayout).toHaveBeenCalledTimes(1);
	expect(registrations).toHaveBeenCalledTimes(1);
	expect(minimaps).toHaveBeenCalledTimes(1);

	width = 2400; browser.innerWidth = width; focus = 1;
	owner.updatePanelPointerInteraction(1 / 60);
	expect(frame).toHaveBeenCalledTimes(2);
	expect(zoomLayout).toHaveBeenCalledTimes(2);
	const zoom = resolveZoomLayout({ width, height: 900 });
	const right = controls[2].group.position.x + width / 2 + 20;
	expect(right).toBe(zoom.controls.viewSelector.x + zoom.controls.viewSelector.width);
	expect(controls[1].group.position.x - controls[0].group.position.x).toBe(48);
	expect(900 / 2 - controls[2].group.position.y - 20).toBe(zoom.controls.viewSelector.y);
});

test.each([390, 700])('stacked minimap travels with the media row until its destination at %ipx', width => {
	vi.stubGlobal('window', { innerWidth: width, innerHeight: 900, location: { search: '' } });
	const camera = new THREE.PerspectiveCamera(); camera.position.z = 1400;
	let focus = 0;
	const minimap = { baseWidth: 80, baseHeight: 80, options: { expandedHeight: 112 } } as StageMinimapState;
	const panel = { options: resolveLiquidGlassPanelOptions({ width: 80, height: 80,
		position: { x: 48 - width / 2, y: 450 - 540 } }) } as StagePanelRuntime;
	const owner = new PanelPresentationController({ camera, minimaps: () => new Map([[0, minimap]]),
		registrations: () => [], visible: () => true, zoomLayout: () => resolveZoomLayout({ width, height: 900 }),
		frame: () => ({ minimapFocus: focus }) } as unknown as PanelPresentationPorts);
	for (const ui of [0, 0.2, 0.35, 0.5, 0.7, 1, 0.5, 0]) {
		const t = Math.min(1, Math.max(0, (ui - 0.08) / 0.88)); focus = t * t * (3 - 2 * t);
		const layout = owner.getPanelPointerLayout(panel, 0, width, 900, ui);
		expect(layout.centerY - layout.visualHeight / 2).toBeCloseTo(Math.min(780, 500 + 540 * focus), 8);
	}
});

test.each([[320, 112, 8], [600, 112, 8], [840, 168, 8], [1200, 178, 8], [1600, 220, 12], [1809, 242, 16], [2300, 242, 28]])(
	'catalog zoom projects the canonical minimap box at width %i', (width, size, inset) => {
		vi.stubGlobal('window', { innerWidth: width, innerHeight: 900, location: { search: '' } });
		const camera = new THREE.PerspectiveCamera(); camera.position.z = 1400;
		let focus = 0;
		const minimap = { baseWidth: 80, baseHeight: 80, options: { expandedHeight: 244 } } as StageMinimapState;
		const panel = { options: resolveLiquidGlassPanelOptions({ width: 80, height: 80,
			position: { x: 48 - width / 2, y: 450 - 190 } }) } as StagePanelRuntime;
		const controller = new PanelPresentationController({
			camera, minimaps: () => new Map([[0, minimap]]), registrations: () => [], visible: () => true,
			zoomLayout: () => resolveZoomLayout({ width, height: 900 }),
			frame: () => ({ minimapFocus: focus })
		} as unknown as PanelPresentationPorts);
		const start = controller.getPanelPointerLayout(panel, 0, width, 900, 0);
		expect(start.centerX).toBe(48); expect(start.centerY).toBe(190);
		expect(start.focusOffset).toEqual({ x: 0, y: 0, z: 0 });
		focus = 1;
		const end = controller.getPanelPointerLayout(panel, 0, width, 900, 1);
		expect(end.focusOffset.z).toBe(0);
		expect(end.visualWidth).toBe(size); expect(end.visualHeight).toBe(size);
		expect(end.centerX - size / 2).toBe(inset);
		// This source is already in the upper half, including on compact screens.
		expect(end.centerY - size / 2).toBe(inset);
	});

test.each([390, 700])('compact minimap keeps the corner chosen from its unzoomed source through zoom/out and resize at %ipx', width => {
	let height = 900, focus = 0;
	vi.stubGlobal('window', { innerWidth: width, innerHeight: height, location: { search: '' } });
	const camera = new THREE.PerspectiveCamera(); camera.position.z = 1400;
	const minimap = { baseWidth: 80, baseHeight: 80, options: { expandedHeight: 112 } } as StageMinimapState;
	const panel = { options: resolveLiquidGlassPanelOptions({ width: 80, height: 80,
		position: { x: 48 - width / 2, y: height / 2 - 38 } }) } as StagePanelRuntime;
	const controller = new PanelPresentationController({ camera,
		minimaps: () => new Map([[0, minimap]]), registrations: () => [], visible: () => true,
		zoomLayout: () => resolveZoomLayout({ width, height, safeArea: { top: 24, bottom: 12 } }),
		frame: () => ({ minimapFocus: focus, fullscreen: false })
	} as unknown as PanelPresentationPorts);
	const top = () => { const layout = controller.getPanelPointerLayout(panel, 0, width, height, focus); return layout.centerY - layout.visualHeight / 2; };
	expect(top()).toBe(-2);
	focus = 0.001;
	expect(top()).toBeGreaterThan(-2); expect(top()).toBeLessThan(-1.9);
	// Crossing the screen midpoint while still zoomed must not choose a new corner.
	panel.options.position.y = height / 2 - 650;
	for (focus of [0.2, 0.5, 1, 0.7, 0.2]) {
		expect(top()).toBeCloseTo(THREE.MathUtils.lerp(610, 32, focus), 8);
	}
	height = 700; panel.options.position.y = height / 2 - 570; focus = 1;
	expect(top()).toBe(32);
	// Only the fully returned resting state starts a new gesture from the lower rail.
	focus = 0; expect(top()).toBe(530);
	focus = 1; expect(top()).toBe(height - 12 - 8 - 112);
	height = 1000; panel.options.position.y = height / 2 - 40;
	expect(top()).toBe(height - 12 - 8 - 112);
	focus = 0; top(); focus = 1; expect(top()).toBe(32);
});

test('unzoomed corner controls follow the document offscreen instead of pinning their summary', () => {
	vi.stubGlobal('window', { innerWidth: 1440, innerHeight: 900, location: { search: '' } });
	vi.stubGlobal('document', { documentElement: { get clientWidth() { throw new Error('Resting controls must not force layout'); } } });
	const camera = new THREE.PerspectiveCamera(); camera.position.z = 1400;
	const frame = {} as HTMLElement;
	const control = { focusReactive: 'top-right', options: resolveLiquidGlassPanelOptions({ width: 40, height: 40, position: { x: 100, y: 670 } }) } as StagePanelRuntime;
	const summary = { focusReactive: true, options: resolveLiquidGlassPanelOptions({ width: 494, height: 504, position: { x: 411, y: 450 } }) } as StagePanelRuntime;
	const owner = new PanelPresentationController({
		camera, registrations: () => [{ getFocusAnchor: () => frame }, { frame }],
		minimaps: () => new Map(), frame: () => ({ minimapFocus: 0 }), visible: () => true
	} as unknown as PanelPresentationPorts);
	owner.add(control); owner.add(summary);
	for (const [index, panel] of [control, summary].entries()) {
		expect(owner.getPanelPointerLayout(panel, index, 1440, 900, 0).focusOffset).toEqual({ x: 0, y: 0, z: 0 });
	}
});

test.each([[1916, 907, 0], [1280, 800, 0], [1916, 907, 17], [1280, 800, 15]])('summary and corner control reach their final pose together at panel clearance (%i x %i, scrollbar %i)', (width, height, scrollbar) => {
	vi.stubGlobal('window', { innerWidth: width, innerHeight: height, location: { search: '' } });
	const usableWidth = width - scrollbar;
	vi.stubGlobal('document', { documentElement: { clientWidth: usableWidth } });
	const camera = new THREE.PerspectiveCamera(); camera.position.z = height / (2 * Math.tan(Math.PI / 10));
	let focus = 0;
	const summaryWidth = Math.min(494, width * 0.3);
	const summaryLeft = width - 40 - summaryWidth;
	const anchorFrame = {} as HTMLElement;
	const summary = {
		group: new THREE.Group(), pointerLift: 0, pointerReactive: false, focusReactive: true,
		options: resolveLiquidGlassPanelOptions({ width: summaryWidth, height: 504,
			position: { x: summaryLeft + summaryWidth / 2 - width / 2, y: height / 2 - 110 - 252 } }),
		domRenderMode: 'native', nativeRestFrames: 0, surface: 'glass', glass: { setVisibilityAlpha: vi.fn() }
	} as unknown as StagePanelRuntime;
	const runtime = {
		group: new THREE.Group(), pointerLift: 0, pointerReactive: false, focusReactive: 'top-right',
		options: resolveLiquidGlassPanelOptions({ width: 40, height: 40,
			position: { x: summaryLeft - 44 - 20 - width / 2, y: height / 2 - 116 - 20 } }),
		domRenderMode: 'native', nativeRestFrames: 0, surface: 'glass',
		glass: { setVisibilityAlpha: vi.fn() }
	} as unknown as StagePanelRuntime;
	const controller = new PanelPresentationController({
		camera, registrations: () => [{ getFocusAnchor: () => anchorFrame }, { frame: anchorFrame }], minimaps: () => new Map(),
		frame: () => ({ pointer: { active: false }, focus, uiFocus: getStageUiFocus(focus), minimapFocus: 0, presentation: { active: false } }),
		visible: () => true, transitionOpacity: () => 1
	} as unknown as PanelPresentationPorts);
	controller.add(runtime);
	controller.add(summary);
	const positions = new Map<number, number[]>();
	for (const step of [...Array.from({ length: 101 }, (_, i) => i), ...Array.from({ length: 101 }, (_, i) => 100 - i)]) {
		focus = step / 100;
		expect(controller.updatePanelPointerInteraction(1 / 60)).toBe(false);
		const x = width / 2 + runtime.group.position.x - 20;
		const y = height / 2 - runtime.group.position.y - 20;
		expect(x).toBeGreaterThanOrEqual(10); expect(x + 40).toBeLessThanOrEqual(usableWidth - 10);
		expect(y).toBeGreaterThanOrEqual(10); expect(y + 40).toBeLessThanOrEqual(height - 10);
		const layout = controller.getPanelPointerLayout(summary, 1, width, height, getStageUiFocus(focus));
		const scale = camera.position.z / (camera.position.z - layout.focusOffset.z);
		const left = layout.centerX - summaryWidth * scale / 2;
		const top = layout.centerY - summary.options.height * scale / 2;
		expect(left - (x + 40)).toBeCloseTo(44, 7);
		expect(y - top).toBeCloseTo(6, 7);
		if (getPanelFocusOpacity(getStageUiFocus(focus)) === 0) {
			expect(x + 40).toBe(usableWidth - 10); expect(y).toBe(10);
			expect(left).toBeCloseTo(usableWidth + 34, 7);
		}
		if (positions.has(step)) expect([x, y]).toEqual(positions.get(step));
		positions.set(step, [x, y]);
		expect(runtime.group.position.z).toBe(0);
		expect(runtime.glass!.setVisibilityAlpha).toHaveBeenLastCalledWith(1);
	}
	// Position and velocity settle continuously at the exact fade endpoint.
	const around = [0.96 - 1e-5, 0.96, 0.96 + 1e-5].map(uiFocus =>
		controller.getPanelPointerLayout(runtime, 0, width, height, uiFocus));
	for (const axis of ['centerX', 'centerY'] as const) {
		expect(Math.abs(around[2][axis] - around[1][axis])).toBeLessThan(0.05);
		expect(Math.abs((around[2][axis] - around[1][axis]) - (around[1][axis] - around[0][axis]))).toBeLessThan(0.0001);
	}
});

test('minimap projected size and position stop changing as soon as the panels are transparent', () => {
	vi.stubGlobal('window', { innerWidth: 1440, innerHeight: 900, location: { search: '' } });
	const camera = new THREE.PerspectiveCamera(); camera.position.z = 1400;
	let focus = 0;
	const minimap = { baseWidth: 120, baseHeight: 120, options: { expandedHeight: 244 } } as StageMinimapState;
	const panel = { options: resolveLiquidGlassPanelOptions({ width: 120, height: 120, position: { x: -608, y: 278 } }) } as StagePanelRuntime;
	const controller = new PanelPresentationController({
		camera, minimaps: () => new Map([[0, minimap]]), registrations: () => [], visible: () => true,
		frame: () => ({ minimapFocus: getSequencedMinimapFocus(focus, getStageUiFocus(focus)) })
	} as unknown as PanelPresentationPorts);
	let finalPose: number[] | undefined;
	for (let step = 0; step <= 100; step++) {
		focus = step / 100;
		const layout = controller.getPanelPointerLayout(panel, 0, 1440, 900, getStageUiFocus(focus));
		if (getPanelFocusOpacity(getStageUiFocus(focus)) !== 0) continue;
		const scale = camera.position.z / (camera.position.z - layout.focusOffset.z);
		const pose = [layout.centerX, layout.centerY, layout.visualWidth * scale, layout.visualHeight * scale];
		expect(layout.visualHeight).toBe(244);
		expect(pose[0] - pose[2] / 2).toBeCloseTo(10, 8);
		expect(pose[1] - pose[3] / 2).toBeCloseTo(10, 8);
		finalPose ??= pose;
		expect(pose).toEqual(finalPose);
	}
	expect(finalPose).toBeDefined();
});

test('compact controls lift without tilt or scaling and stay visible during close-up', () => {
	vi.stubGlobal('window', { innerWidth: 1000, innerHeight: 800, location: { search: '' }, matchMedia: () => ({ matches: false }) });
	const camera = new THREE.PerspectiveCamera(); camera.position.z = 1000;
	const pointer = { x: 509, y: 410, active: true };
	const runtime = {
		group: new THREE.Group(), pointerLift: 0, pointerReactive: 'lift', focusReactive: false,
		options: resolveLiquidGlassPanelOptions({ width: 40, height: 40, position: { x: 0, y: 0 } }),
		domRenderMode: 'native', nativeRestFrames: 0, surface: 'glass',
		glass: { setVisibilityAlpha: vi.fn() }
	} as unknown as StagePanelRuntime;
	const controller = new PanelPresentationController({
		camera, registrations: () => [], minimaps: () => new Map(),
		frame: () => ({ pointer, uiFocus: 1, minimapFocus: 0, presentation: { active: false } }),
		visible: () => true, transitionOpacity: () => 1
	} as unknown as PanelPresentationPorts);
	controller.add(runtime);
	for (let i = 0; i < 120; i++) controller.updatePanelPointerInteraction(1 / 60);
	expect(runtime.group.position.toArray()).toEqual([0, 2, 0]);
	expect(runtime.group.rotation.x).toBe(0);
	expect(runtime.group.rotation.y).toBe(0);
	expect(runtime.group.scale.toArray()).toEqual([1, 1, 1]);
	expect(runtime.glass!.setVisibilityAlpha).toHaveBeenLastCalledWith(1);
	expect(controller.updatePanelPointerInteraction(1 / 60)).toBe(false);
	pointer.active = false;
	for (let i = 0; i < 120; i++) controller.updatePanelPointerInteraction(1 / 60);
	expect(runtime.group.position.toArray()).toEqual([0, 0, 0]);
});

test.each([
	{ viewport: [1280, 800], size: [240, 180], tilt: false },
	{ viewport: [1280, 800], size: [240, 180], tilt: true },
	{ viewport: [900, 700], size: [360, 270], tilt: true }
])('minimap projection matches all GPU corners without DOM layout reads: %j', ({ viewport, size, tilt }) => {
	const [viewportWidth, viewportHeight] = viewport;
	const [width, height] = size;
	vi.stubGlobal('window', { innerWidth: viewportWidth, innerHeight: viewportHeight, location: { search: '' } });
	const presentation = new PanelPresentationController({} as PanelPresentationPorts);
	const element = { style: {} } as HTMLElement;
	for (const property of ['offsetLeft', 'offsetTop', 'offsetWidth', 'offsetHeight']) {
		Object.defineProperty(element, property, { get() { throw new Error(`Unexpected layout read: ${property}`); } });
	}
	presentation.updateSurfaceElement(element, {} as StagePanelRuntime, width, height, true);
	expect(element.style).toMatchObject({ left: '0', top: '0', margin: '0', transformOrigin: '0 0' });

	const layer = new THREE.Group();
	layer.position.set(56, 180, 12);
	if (tilt) layer.rotation.set(0.3, -0.2, 0.08);
	layer.updateMatrixWorld(true);
	const camera = new THREE.PerspectiveCamera(50, viewportWidth / viewportHeight, 0.1, 2000);
	camera.position.z = 1000;
	camera.updateMatrixWorld(true);
	presentation.renderFlatMinimapSurface(
		element,
		{ layer, screenCamera: camera } as StageMinimapState,
		width,
		height
	);
	const cssMatrix = new THREE.Matrix4().fromArray(
		element.style.transform.slice('matrix3d('.length, -1).split(',').map(Number)
	);
	for (const [x, y] of [[0, 0], [width, 0], [width, height], [0, height]]) {
		const css = new THREE.Vector4(x, y, 0, 1).applyMatrix4(cssMatrix);
		const gpu = new THREE.Vector3(x - width * 0.5, height * 0.5 - y, 0)
			.applyMatrix4(layer.matrixWorld).project(camera);
		expect(css.x / css.w).toBeCloseTo((gpu.x + 1) * viewportWidth * 0.5, 6);
		expect(css.y / css.w).toBeCloseTo((1 - gpu.y) * viewportHeight * 0.5, 6);
	}
});
