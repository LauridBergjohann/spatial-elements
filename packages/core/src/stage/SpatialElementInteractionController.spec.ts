import { afterEach, expect, test, vi } from 'vitest';
import * as THREE from 'three/webgpu';
import { getPanelFocusOpacity } from './panelFocusMath.js';
import { getWheelZoomTargetDistance, normalizeWheelZoomDelta } from './stageMath.js';
import { SpaceMouseAdapter, type SpaceMouseAdapterOptions } from './SpaceMouseAdapter.js';
import {
	SpatialElementInteractionController,
	type SpatialElementInteractionPorts
} from './SpatialElementInteractionController.js';

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

test('SpaceMouse connects only on demand and disabling cancels an unfinished connection', async () => {
	vi.stubGlobal('window', {});
	let finish!: (adapter: SpaceMouseAdapter) => void;
	let options!: SpaceMouseAdapterOptions;
	const dispose = vi.fn();
	const connect = vi.spyOn(SpaceMouseAdapter, 'connect').mockImplementation(value => {
		options = value;
		return new Promise(resolve => { finish = resolve; });
	});
	const { owner } = fixture();
	expect(connect).not.toHaveBeenCalled();
	const pending = owner.initializeSpaceMouse();
	await vi.waitFor(() => expect(connect).toHaveBeenCalledOnce());
	expect(options.viewport).toBe(window);
	await owner.initializeSpaceMouse();
	expect(connect).toHaveBeenCalledOnce();
	owner.disconnectSpaceMouse();
	expect(options.signal?.aborted).toBe(true);
	finish({ dispose } as unknown as SpaceMouseAdapter);
	await pending;
	expect(dispose).toHaveBeenCalledOnce();
	owner.dispose();
});

test('cancelling during the dynamic import never starts the device adapter', async () => {
 vi.stubGlobal('window', {});
 const connect = vi.spyOn(SpaceMouseAdapter, 'connect');
 const { owner } = fixture();
 const pending = owner.initializeSpaceMouse();
 owner.disconnectSpaceMouse();
 await pending;
 expect(connect).not.toHaveBeenCalled();
 owner.dispose();
});

test.each([false, true])('SpaceMouse never scrolls a detail page (split=%s)', split => {
	const scrollTo = vi.fn();
	vi.stubGlobal('window', { scrollY: 800, scrollTo, matchMedia: () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }) });
	const { owner, ports, camera } = fixture();
	const read = ports.readGeometry;
	ports.readGeometry = () => ({ ...read(), visible: split, detail: { media: 'minimap', split, paneHidden: false, paneLeft: 500 } });
	owner.setSpaceMouseMoving(true);
	owner.setSpaceMouseMoving(true);
	expect(scrollTo).not.toHaveBeenCalled();
	owner.applySpaceMouseNavigationUpdate({ viewMatrix: new THREE.Matrix4().makeTranslation(3, 0, 8).toArray() });
	expect(scrollTo).not.toHaveBeenCalled();
	expect(camera.position.x).toBe(3);
	owner.setSpaceMouseMoving(false);
	expect(owner.spaceMouseMoving).toBe(false);
	owner.dispose();
});

test('SpaceMouse reveal respects reduced motion and ignores transition-owned geometry', () => {
	const scrollTo = vi.fn();
	vi.stubGlobal('window', { scrollY: 800, scrollTo, matchMedia: () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }) });
	const { owner, setOwner } = fixture();
	setOwner('transition');
	owner.setSpaceMouseMoving(true);
	expect(scrollTo).not.toHaveBeenCalled();
	setOwner('page');
	owner.setSpaceMouseMoving(true);
	owner.applySpaceMouseNavigationUpdate({ viewMatrix: new THREE.Matrix4().makeTranslation(3, 0, 10).toArray() });
	expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' });
	owner.dispose();
});

test('SpaceMouse zoom uses the progressive reveal instead of starting an independent scroll animation', () => {
	const viewport = { scrollY: 800, scrollTo: vi.fn(({ top }: { top: number }) => { viewport.scrollY = top; }) };
	vi.stubGlobal('window', viewport);
	const { owner } = fixture();
	owner.setFocusRange(10, 4);
	owner.setSpaceMouseMoving(true);
	owner.applySpaceMouseNavigationUpdate({ fov: THREE.MathUtils.degToRad(40) });
	expect(viewport.scrollTo).not.toHaveBeenCalled();
	owner.advance(100, 0.016);
	expect(viewport.scrollY).toBeGreaterThan(0);
	expect(viewport.scrollY).toBeLessThan(800);
	expect(viewport.scrollTo).toHaveBeenCalledWith({ top: viewport.scrollY, behavior: 'instant' });
	owner.dispose();
});

test('boolean picking stops after the first exact hit and retains miss behavior', () => {
	vi.stubGlobal('window', { innerWidth: 100, innerHeight: 100 });
	vi.stubGlobal('HTMLElement', class {});
	vi.stubGlobal('Element', class {});
	const { owner } = fixture();
	vi.spyOn(owner, 'isPointerOccludedByHtml').mockReturnValue(false);
	const group = new THREE.Group();
	const first = new THREE.Mesh();
	const second = new THREE.Mesh();
	group.add(first, second);
	owner.setPickTargets(group, () => true);
	const hit = vi.spyOn(first, 'raycast').mockImplementation((_ray, hits) => {
		hits.push({ distance: 1 } as THREE.Intersection);
	});
	const next = vi.spyOn(second, 'raycast').mockImplementation(() => {});
	expect(owner.hitTestModel(50, 50, null)).toBe(true);
	expect(next).not.toHaveBeenCalled();
	hit.mockImplementation(() => {});
	expect(owner.hitTestModel(50, 50, null)).toBe(false);
	expect(next).toHaveBeenCalledOnce();
	owner.dispose();
});

vi.mock('three/addons/controls/OrbitControls.js', () => ({
 OrbitControls: class extends THREE.EventDispatcher {
  target = new THREE.Vector3(); minDistance = 1; maxDistance = 10;
  zoomSpeed = 1; rotateSpeed = 1; panSpeed = 1; enableZoom = true; enablePan = true;
  touches = { ONE: 0, TWO: 2 };
  update = vi.fn(() => false); dispose = vi.fn();
  saveState() {}
 }
}));
function fixture() {
	const camera = new THREE.PerspectiveCamera(50);
	camera.position.z = 10;
	let poseOwner: 'page' | 'transition' | 'none' = 'page';
	const ports: SpatialElementInteractionPorts = {
		camera,
		canvas: { style: {}, focus: vi.fn() } as unknown as HTMLCanvasElement,
		container: {} as HTMLElement,
		cssRoot: {} as HTMLElement,
		requestRender: vi.fn(),
		updateProjection: vi.fn(),
		readGeometry: () => ({
			poseOwner,
			visible: true,
			viewport: new THREE.Vector4(0, 0, 100, 100),
			bounds: new THREE.Box3()
		})
	};
	const owner = new SpatialElementInteractionController(ports);
	owner.initialize();
	owner.captureInitialView();
	return {
		owner,
		camera,
		ports,
		setOwner(value: typeof poseOwner) {
			poseOwner = value;
		}
	};
}

test('a rounded orbit clamp returns to idle while external changes still invalidate', () => {
	const { owner, ports, camera } = fixture();
	const controls = owner.controls!;
	const update = vi.spyOn(controls, 'update').mockImplementation(() => {
		controls.dispatchEvent({ type: 'change' });
		return true;
	});
	vi.mocked(ports.requestRender).mockClear();
	expect(owner.advance(0, 0.016).controls).toBe(false);
	expect(ports.requestRender).not.toHaveBeenCalled();
	update.mockImplementation(() => { camera.position.x += 0.1; return true; });
	expect(owner.advance(16, 0.016).controls).toBe(true);
	controls.dispatchEvent({ type: 'change' });
	expect(ports.requestRender).toHaveBeenCalledOnce();
	owner.dispose();
});

test('fullscreen background input bypasses picking, disables hover and retains SpaceMouse', () => {
	const { owner, ports, camera } = fixture();
	const occlusion = vi.spyOn(owner, 'isPointerOccludedByHtml');
	const raycast = vi.spyOn(THREE.Raycaster.prototype, 'intersectObject');
	owner.setModelHover(true);
	owner.setFullscreen(true);
	expect(owner.modelHover).toBe(false);
	expect(owner.controls!.enabled).toBe(true);
	expect(ports.canvas.style.touchAction).toBe('none');
	expect(owner.hitTestModel(1, 1, ports.canvas)).toBe(true);
	expect(owner.hitTestModel(1, 1, ports.cssRoot)).toBe(false);
	expect(occlusion).not.toHaveBeenCalled();
	expect(raycast).not.toHaveBeenCalled();
	owner.setModelHover(true);
	expect(owner.modelHover).toBe(false);
	owner.applySpaceMouseNavigationUpdate({ viewMatrix: new THREE.Matrix4().makeTranslation(3, 0, 8).toArray() });
	expect(camera.position.x).toBe(3);
	owner.setFullscreen(false);
	expect(ports.canvas.style.touchAction).toBe('manipulation');
	expect(owner.controls!.enabled).toBe(false);
	owner.dispose();
});

test('detail interaction keeps the hover outline absent at every zoom level', () => {
	const { owner, ports } = fixture();
	const geometry = ports.readGeometry();
	const detail = { media: 'minimap' as const, split: false, paneHidden: false, paneLeft: 60, uiFocus: 0 };
	ports.readGeometry = () => ({ ...geometry, detail });
	expect(owner.outlineOpacity).toBe(0);
	detail.uiFocus = 0.5;
	expect(owner.outlineOpacity).toBe(0);
	detail.uiFocus = 1;
	expect(owner.outlineOpacity).toBe(0);
	detail.uiFocus = 0;
	detail.split = true;
	expect(owner.outlineOpacity).toBe(0);
	owner.dispose();
});

test('transition ownership prevents SpaceMouse and ordinary frame damping from writing the camera', () => {
	const { owner, camera, ports, setOwner } = fixture();
	setOwner('transition');
	const before = camera.matrixWorld.clone();
	owner.applySpaceMouseNavigationUpdate({
		viewMatrix: new THREE.Matrix4().makeTranslation(3, 0, 8).toArray()
	});
	expect(camera.matrixWorld.equals(before)).toBe(true);
	expect(owner.advance(100, 0.016)).toEqual({ controls: false, wheel: false });
	expect(owner.controls!.update).not.toHaveBeenCalled();
	expect(ports.requestRender).not.toHaveBeenCalled();
	setOwner('page');
	owner.applySpaceMouseNavigationUpdate({
		viewMatrix: new THREE.Matrix4().makeTranslation(3, 0, 8).toArray()
	});
	expect(camera.position.x).toBe(3);
	expect(ports.requestRender).toHaveBeenCalledTimes(1);
	owner.dispose();
});

test('reset starts at the current non-default FOV and ends at the fitted FOV', () => {
	const { owner, camera } = fixture();
	camera.fov = 25;
	owner.resetView();
	owner.applyViewReset(0);
	expect(camera.fov).toBe(25);
	owner.applyViewReset(10);
	expect(camera.fov).toBe(50);
	expect(owner.viewResetActive).toBe(false);
	owner.dispose();
});

function pointer(pointerId: number, pointerType = 'touch', type = 'pointerdown') {
	return { pointerId, pointerType, type, clientX: 50, clientY: 50, target: null } as PointerEvent;
}

function detailFixture(split = false) {
	vi.stubGlobal('window', Object.assign(new EventTarget(), { innerWidth: 100, innerHeight: 100, scrollY: 0, scrollBy: vi.fn(), scrollTo: vi.fn() }));
	vi.stubGlobal('Element', class {});
	vi.stubGlobal('document', { elementFromPoint: () => null });
	const f = fixture();
	vi.spyOn(f.owner, 'isPointerOccludedByHtml').mockReturnValue(false);
	const geometry = f.ports.readGeometry();
	f.ports.readGeometry = () => ({ ...geometry, detail: { media: 'minimap', split, paneHidden: false, paneLeft: 60 } });
	f.owner.setFocusRange(8.4, 1);
	vi.spyOn(f.owner, 'hitTestModel').mockImplementation(x => x < 60);
	return f;
}
function wheel(x: number, deltaY: number) {
	return { clientX: x, clientY: 50, deltaY, deltaMode: 0, ctrlKey: false, target: null,
		preventDefault: vi.fn(), stopImmediatePropagation: vi.fn() } as unknown as WheelEvent;
}

test('drag, long press, cancelled contacts and multiple fingers never trigger tap zoom', () => {
	const { owner } = detailFixture();
	owner.handlePointerDown(pointer(1));
	owner.handlePointerMove({ ...pointer(1), clientX: 40 } as PointerEvent);
	owner.handlePointerUp(pointer(1, 'touch', 'pointerup'));
	expect(owner.viewResetActive).toBe(false);
	owner.handlePointerDown(pointer(1));
	owner.handlePointerDown(pointer(2));
	owner.handlePointerUp(pointer(2, 'touch', 'pointerup'));
	owner.handlePointerUp(pointer(1, 'touch', 'pointerup'));
	expect(owner.viewResetActive).toBe(false);
	owner.handlePointerDown(pointer(1));
	owner.handlePointerUp(pointer(1, 'touch', 'pointercancel'));
	expect(owner.viewResetActive).toBe(false);
	const time = vi.spyOn(performance, 'now').mockReturnValue(0);
	owner.handlePointerDown(pointer(1));
	time.mockReturnValue(501);
	owner.handlePointerUp(pointer(1, 'touch', 'pointerup'));
	expect(owner.viewResetActive).toBe(false);
	owner.dispose();
});

test('touch claims geometry on the first contact and leaves the next background gesture native', () => {
	const { owner, ports } = fixture();
	const hit = vi.spyOn(owner, 'hitTestModel').mockReturnValue(true);
	owner.handlePointerDown(pointer(1));
	const preventDefault = vi.fn();
	owner.handleTouchStart({ cancelable: true, preventDefault } as unknown as TouchEvent);
	expect(preventDefault).toHaveBeenCalledOnce();
	expect(owner.controls!.enabled).toBe(true);
	expect(owner.modelHover).toBe(false);
	expect(owner.pointer.active).toBe(false);
	expect(ports.canvas.style.touchAction).toBe('manipulation');
	owner.handlePointerUp(pointer(1, 'touch', 'pointerup'));
	expect(owner.controls!.enabled).toBe(false);
	hit.mockReturnValue(false);
	owner.handlePointerDown(pointer(2));
	preventDefault.mockClear();
	owner.handleTouchStart({ cancelable: true, preventDefault } as unknown as TouchEvent);
	expect(preventDefault).not.toHaveBeenCalled();
	expect(owner.modelInteractionActive).toBe(false);
	expect(ports.canvas.style.touchAction).toBe('manipulation');
	owner.dispose();
});

test('pinch keeps ownership until both fingers lift and immediately accepts the next rotation', () => {
	const { owner } = fixture();
	const hit = vi.spyOn(owner, 'hitTestModel').mockReturnValue(true);
	owner.handlePointerDown(pointer(1));
	hit.mockReturnValue(false);
	owner.handlePointerDown(pointer(2));
	expect(hit).toHaveBeenCalledOnce();
	owner.handlePointerUp(pointer(1, 'touch', 'pointerup'));
	expect(owner.modelInteractionActive).toBe(true);
	expect(owner.controls!.enabled).toBe(true);
	owner.handlePointerUp(pointer(2, 'touch', 'pointerup'));
	expect(owner.modelInteractionActive).toBe(false);
	expect(owner.controls!.enabled).toBe(false);
	hit.mockReturnValue(true);
	owner.handlePointerDown(pointer(3));
	expect(owner.modelInteractionActive).toBe(true);
	expect(owner.controls!.enabled).toBe(true);
	owner.dispose();
});

test('touch and pen clear mouse hover without raycasting on every move or release', () => {
	const { owner, ports } = fixture();
	const hit = vi.spyOn(owner, 'hitTestModel').mockReturnValue(true);
	owner.handlePointerMove(pointer(1, 'mouse', 'pointermove'));
	expect(owner.modelHover).toBe(true);
	expect(owner.pointer.active).toBe(true);
	for (const pointerType of ['touch', 'pen']) {
		hit.mockClear();
		owner.handlePointerContact(pointer(2, pointerType));
		owner.handlePointerMove(pointer(2, pointerType, 'pointermove'));
		owner.handlePointerUp(pointer(2, pointerType, 'pointerup'));
		expect(owner.modelHover).toBe(false);
		expect(owner.pointer.active).toBe(false);
		expect(hit).not.toHaveBeenCalled();
		expect(ports.canvas.style.touchAction).toBe('manipulation');
	}
	owner.dispose();
});

test('cancellation and focus loss do not leave an active gesture behind', () => {
	const { owner } = fixture();
	vi.spyOn(owner, 'hitTestModel').mockReturnValue(true);
	owner.handlePointerDown(pointer(1));
	owner.handlePointerUp(pointer(1, 'touch', 'pointercancel'));
	expect(owner.modelInteractionActive).toBe(false);
	owner.handlePointerDown(pointer(2));
	const previous = owner.controls!;
	owner.handlePointerLeave();
	expect(previous.dispose).toHaveBeenCalledOnce();
	expect(owner.modelInteractionActive).toBe(false);
	expect(owner.controls!.enabled).toBe(false);
	owner.handlePointerDown(pointer(3));
	expect(owner.modelInteractionActive).toBe(true);
	owner.releasePage();
	expect(owner.pointer.active).toBe(false);
	expect(owner.modelInteractionActive).toBe(false);
	owner.dispose();
});

test('detail touch rotation accepts space inside the model sphere without changing surface picking', () => {
	const { owner, ports } = detailFixture();
	vi.mocked(owner.hitTestModel).mockRestore();
	ports.readGeometry().bounds.set(new THREE.Vector3(-0.2, -2, -0.2), new THREE.Vector3(0.2, 2, 0.2));
	const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4, 0.4));
	owner.setPickTargets(mesh, () => true);
	expect(owner.hitTestModel(65, 50, null, true)).toBe(false);
	expect(owner.hitTestModel(65, 50, null, 'sphere')).toBe(true);
	expect(owner.hitTestModel(90, 50, null, 'sphere')).toBe(false);
	owner.dispose();
});

// Detail-only policy; standalone Orbit/pinch regressions above retain their existing contract.
test.each([false, true])('normal wheel never changes pose; Ctrl wheel zooms over every area (split=%s)', split => {
	const { owner, ports, camera } = detailFixture(split);
	for (const fullscreen of [false, true]) {
		owner.setFullscreen(fullscreen);
		for (const x of [20, 50, 80]) {
			owner.clearWheelZoom();
			const before = camera.position.clone();
			const normal = wheel(x, -40);
			owner.handleWheel(normal);
			expect(normal.stopImmediatePropagation).not.toHaveBeenCalled();
			expect(normal.preventDefault).toHaveBeenCalledTimes(fullscreen ? 1 : 0);
			expect(owner.wheelZoomTargetDistance).toBeUndefined();
			expect(camera.position.equals(before)).toBe(true);
			const pinch = { ...wheel(x, -3), ctrlKey: true } as WheelEvent;
			owner.handleWheel(pinch); // No keydown, hardware classification or hit required.
			expect(pinch.preventDefault).toHaveBeenCalledOnce();
			expect(pinch.stopImmediatePropagation).toHaveBeenCalledOnce();
			expect(owner.wheelZoomTargetDistance).toBeLessThan(10);
		}
	}
	expect(ports.readGeometry().poseOwner).toBe('page');
	owner.dispose();
});

test('plain detail wheel preserves HTML event delivery and only shields the canvas from Orbit', () => {
	const { owner, ports } = detailFixture();
	const html = { ...wheel(80, 120), target: new Element() } as unknown as WheelEvent;
	owner.handleWheel(html);
	expect(html.preventDefault).not.toHaveBeenCalled();
	expect(html.stopImmediatePropagation).not.toHaveBeenCalled();
	expect(window.scrollBy).not.toHaveBeenCalled();
	const canvas = { ...wheel(20, 120), target: ports.canvas } as WheelEvent;
	owner.handleWheel(canvas);
	expect(canvas.preventDefault).not.toHaveBeenCalled();
	expect(canvas.stopImmediatePropagation).toHaveBeenCalledOnce();
	expect(owner.wheelZoomTargetDistance).toBeUndefined();
	owner.dispose();
});

test('section zoom reference survives separate wheel bursts and pure rotation/pan', () => {
	const { owner, camera } = detailFixture();
	owner.setCameraDistance(2); owner.setSectionZoomReference(2);
	expect(owner.getUiFocus(1)).toBe(0);
	owner.setCameraDistance(1);
	expect(owner.getUiFocus(1)).toBe(1);
	owner.controls!.target.x += 3; camera.position.x += 3;
	expect(owner.getUiFocus(1)).toBe(1);
	owner.handleWheel({ ...wheel(80, 1), ctrlKey: true } as WheelEvent);
	owner.clearWheelZoom();
	expect(owner.getUiFocus(1)).toBe(1);
	owner.setSectionZoomReference(1);
	expect(owner.getUiFocus(1)).toBe(0);
	owner.dispose();
});

test.each([0, 1, 2])('detail physical Ctrl wheel preserves the former ordinary-wheel gain (deltaMode=%s)', deltaMode => {
	const { owner } = detailFixture();
	window.dispatchEvent(Object.assign(new Event('keydown'), { ctrlKey: true }));
	owner.setCameraDistance(5);
	for (const deltaY of [-3, 3, -120, 120]) {
		owner.clearWheelZoom();
		owner.handleWheel({ ...wheel(80, deltaY), deltaMode, ctrlKey: true } as WheelEvent);
		const legacy = getWheelZoomTargetDistance(5, normalizeWheelZoomDelta(deltaY, deltaMode, false), 1, 1, 10);
		expect(owner.wheelZoomTargetDistance).toBeCloseTo(legacy);
	}
	owner.dispose();
});

test.each([false, true])('detail pinch uses precision gain while Command wheel keeps mouse gain (split=%s)', split => {
	const { owner } = detailFixture(split);
	owner.setCameraDistance(5);
	for (const fullscreen of [false, true]) {
		owner.setFullscreen(fullscreen);
		for (const deltaY of [-3, 3]) {
			for (const pinch of [false, true]) {
				owner.clearWheelZoom();
				const event = { ...wheel(80, deltaY), ctrlKey: pinch, metaKey: !pinch } as WheelEvent;
				owner.handleWheel(event);
				expect(event.preventDefault).toHaveBeenCalledOnce();
				expect(event.stopImmediatePropagation).toHaveBeenCalledOnce();
				expect(owner.wheelZoomTargetDistance).toBeCloseTo(
					getWheelZoomTargetDistance(5, normalizeWheelZoomDelta(deltaY, 0, pinch), 1, 1, 10));
			}
		}
	}
	owner.dispose();
});

test.each([10, 4])('SpaceMouse dolly shares UI zoom and orbit focus with the mouse (section distance=%s)', distance => {
	const { owner, camera, ports } = detailFixture();
	ports.onManualMovement = vi.fn();
	owner.setCameraDistance(distance); owner.setSectionZoomReference(distance);
	const move = (delta: number, target = true) => {
		camera.updateMatrixWorld(true);
		const translation = camera.position.clone().sub(owner.controls!.target).normalize().multiplyScalar(delta);
		const matrix = camera.matrixWorld.clone(); matrix.setPosition(camera.position.clone().add(translation));
		owner.applySpaceMouseNavigationUpdate({ viewMatrix: matrix.toArray(),
			...(target ? { target: owner.controls!.target.clone().add(translation).toArray() } : {}) });
	};
	move(-distance / 2);
	expect(owner.getUiFocus(0)).toBeCloseTo(1);
	expect(owner.controls!.target.length()).toBeCloseTo(0);
	expect(camera.position.z).toBeCloseTo(distance / 2);
	move(distance / 2, false); // SDK transactions may omit the target.
	expect(owner.getUiFocus(1)).toBeCloseTo(0);
	expect(owner.controls!.target.length()).toBeCloseTo(0);
	// Start with an ordinary mouse dolly, then reveal UI with SpaceMouse.
	owner.handleWheel({ ...wheel(80, -1500), ctrlKey: true } as WheelEvent);
	owner.applyWheelZoom(10);
	expect(owner.getUiFocus(0)).toBeCloseTo(1);
	move(distance - owner.getEffectiveCameraDistance());
	expect(owner.getUiFocus(1)).toBeCloseTo(0);
	expect(ports.onManualMovement).toHaveBeenCalled();
	const focusTarget = owner.controls!.target.clone();
	move(-distance * 3);
	expect(owner.getEffectiveCameraDistance()).toBeCloseTo(owner.controls!.minDistance);
	expect(owner.controls!.target.distanceTo(focusTarget)).toBeCloseTo(0);
	expect(window.scrollTo).not.toHaveBeenCalled();
	owner.dispose();
});

test('SpaceMouse pan, rotation and FOV preserve the section-relative zoom contract', () => {
	const { owner, camera } = detailFixture();
	owner.setCameraDistance(4); owner.setSectionZoomReference(4);
	owner.applySpaceMouseNavigationUpdate({ viewMatrix: new THREE.Matrix4().makeTranslation(3, 0, 4).toArray(), target: [3, 0, 0] });
	expect(owner.getUiFocus(1)).toBe(0);
	expect(owner.controls!.target.toArray()).toEqual([3, 0, 0]);
	const position = camera.position.clone();
	const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 3);
	owner.applySpaceMouseNavigationUpdate({ viewMatrix: new THREE.Matrix4().compose(position, rotation, new THREE.Vector3(1, 1, 1)).toArray() });
	expect(owner.getUiFocus(1)).toBeCloseTo(0);
	expect(camera.position.toArray()).toEqual(position.toArray());
	const closeFov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(50 / 2)) / 2);
	owner.applySpaceMouseNavigationUpdate({ fov: closeFov });
	expect(owner.getUiFocus(0)).toBeCloseTo(1);
	owner.applySpaceMouseNavigationUpdate({ fov: THREE.MathUtils.degToRad(50) });
	expect(owner.getUiFocus(1)).toBeCloseTo(0);
	owner.dispose();
});

test('SpaceMouse also restores UI after mouse zoom on detail pages without split poses', () => {
	const { owner, camera } = detailFixture();
	owner.setCameraDistance(3);
	expect(owner.getUiFocus(owner.getZoomFocusFactor())).toBeGreaterThan(0.5);
	owner.applySpaceMouseNavigationUpdate({ viewMatrix: new THREE.Matrix4().makeTranslation(0, 0, 10).toArray(), target: [0, 0, 7] });
	expect(camera.position.z).toBe(10);
	expect(owner.controls!.target.z).toBe(0);
	expect(owner.getUiFocus(owner.getZoomFocusFactor())).toBe(0);
	owner.dispose();
});

function touches(points: number[][], type = 'touchmove') {
	return { type, cancelable: true, touches: points.map(([identifier, clientX, clientY]) => ({ identifier, clientX, clientY })),
		preventDefault: vi.fn(), stopImmediatePropagation: vi.fn() } as unknown as TouchEvent;
}

test('two-finger pan keeps release velocity through staggered lifts but cancels on a new contact', () => {
	const { owner } = detailFixture();
	const event = (points: number[][], type: string, timeStamp: number) => ({ ...touches(points, type), timeStamp }) as TouchEvent;
	owner.handleTouchStart(event([[1, 40, 50], [2, 60, 50]], 'touchstart', 100));
	owner.handleTouchMove(event([[1, 45, 50], [2, 65, 50]], 'touchmove', 116));
	owner.handleTouchMove(event([[1, 50, 50], [2, 70, 50]], 'touchmove', 132));
	owner.handleTouchEnd(event([[1, 50, 50]], 'touchend', 140));
	owner.handleTouchEnd(event([], 'touchend', 148));
	const released = owner.controls!.target.clone();
	owner.advance(150, 0.016);
	expect(owner.controls!.target.distanceTo(released)).toBeGreaterThan(0.001);
	owner.handleTouchStart(event([[1, 50, 50]], 'touchstart', 160));
	const stopped = owner.controls!.target.clone(); owner.advance(176, 0.016);
	expect(owner.controls!.target.toArray()).toEqual(stopped.toArray());
	owner.dispose();
});
test('1 -> 2 -> 3 -> 2 -> 1 -> 0 rebases all fingers before native scrolling claims the gesture', () => {
	const { owner, camera } = detailFixture();
	const start = touches([[1, 80, 50]], 'touchstart');
	owner.handleTouchStart(start);
	expect(start.preventDefault).not.toHaveBeenCalled();
	let points = [[1, 80, 40], [2, 100, 40]];
	owner.handleTouchStart(touches(points, 'touchstart'));
	const before = camera.position.clone();
	owner.handleTouchMove(touches(points));
	expect(camera.position.equals(before)).toBe(true);
	owner.handleTouchMove(touches([[1, 70, 40], [2, 110, 40]]));
	expect(owner.getEffectiveCameraDistance()).toBeCloseTo(5);
	for (points of [[[1, 70, 40], [2, 110, 40], [3, 10, 30]], [[1, 70, 40], [3, 10, 30]], [[3, 10, 30]]]) {
		const pose = camera.position.clone();
		owner.handleTouchEnd(touches(points, 'touchend'));
		owner.handleTouchMove(touches(points));
		expect(camera.position.distanceTo(pose)).toBeLessThan(1e-8);
	}
	const pose = camera.position.clone();
	owner.handleTouchMove(touches([[3, 20, 30]]));
	expect(camera.position.distanceTo(pose)).toBeGreaterThan(0.1);
	owner.handleTouchEnd(touches([], 'touchend'));
	const click = { detail: 1, preventDefault: vi.fn(), stopImmediatePropagation: vi.fn() } as unknown as MouseEvent;
	owner.handleClick(click); expect(click.preventDefault).toHaveBeenCalledOnce();
	vi.mocked(owner.isPointerOccludedByHtml).mockReturnValue(true);
	owner.handleTouchStart(touches([[4, 20, 30]], 'touchstart'));
	owner.handleTouchEnd(touches([], 'touchend'));
	const deliberateClick = { detail: 1, preventDefault: vi.fn(), stopImmediatePropagation: vi.fn() } as unknown as MouseEvent;
	owner.handleClick(deliberateClick);
	expect(deliberateClick.preventDefault).not.toHaveBeenCalled();
	owner.dispose();
});

test('fullscreen detail accepts a background drag and restores page gestures on exit', () => {
	const { owner, ports, camera } = detailFixture();
	owner.setFullscreen(true);
	owner.updateControlsAvailability();
	expect(ports.canvas.style.touchAction).toBe('none');
	const initial = camera.position.clone();
	const start = touches([[1, 80, 60]], 'touchstart');
	owner.handleTouchStart(start);
	owner.handleTouchMove(touches([[1, 80, 40]]));
	expect(start.preventDefault).toHaveBeenCalled();
	expect(camera.position.distanceTo(initial)).toBeGreaterThan(0.01);
	owner.handleTouchEnd(touches([], 'touchend'));
	owner.setFullscreen(false);
	owner.updateControlsAvailability();
	expect(ports.canvas.style.touchAction).toBe('manipulation');
	owner.dispose();
});

test('detail pinch holds a world point under the moving, off-centre finger midpoint', () => {
	const { owner, camera } = detailFixture();
	camera.updateMatrixWorld(true);
	const ray = new THREE.Raycaster();
	ray.setFromCamera(new THREE.Vector2(-0.4, 0.2), camera);
	const point = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1)), new THREE.Vector3())!;
	owner.handleTouchStart(touches([[1, 20, 40], [2, 40, 40]], 'touchstart'));
	for (const [x, y, radius] of [[30, 40, 15], [40, 45, 20]]) {
		owner.handleTouchMove(touches([[1, x - radius, y], [2, x + radius, y]]));
		camera.updateMatrixWorld(true);
		const ndc = point.clone().project(camera);
		expect(50 * (1 + ndc.x)).toBeCloseTo(x);
		expect(50 * (1 - ndc.y)).toBeCloseTo(y);
	}
	expect(camera.position.z).toBeLessThan(10);
	owner.handleTouchEnd(touches([], 'touchend'));
	owner.dispose();
});

test('background swipe belongs to native scrolling through release, including a later second finger', () => {
	const { owner, camera, ports } = detailFixture();
	owner.updateControlsAvailability();
	expect(ports.canvas.style.touchAction).toBe('manipulation');
	const initial = camera.position.clone();
	const start = touches([[1, 80, 60]], 'touchstart');
	const move = touches([[1, 80, 40]]);
	owner.handleTouchStart(start); owner.handleTouchMove(move);
	expect(start.preventDefault).not.toHaveBeenCalled();
	expect(move.preventDefault).not.toHaveBeenCalled();
	expect(move.stopImmediatePropagation).not.toHaveBeenCalled();
	expect(window.scrollBy).not.toHaveBeenCalled();
	owner.handlePointerUp(pointer(1, 'touch', 'pointercancel'));
	const second = touches([[1, 80, 40], [2, 100, 40]], 'touchstart');
	owner.handleTouchStart(second);
	owner.handleTouchMove(touches([[1, 70, 40], [2, 110, 40]]));
	expect(second.preventDefault).not.toHaveBeenCalled();
	expect(camera.position.equals(initial)).toBe(true);
	owner.handleTouchEnd(touches([], 'touchend'));
	const model = touches([[1, 40, 50]], 'touchstart');
	owner.handleTouchStart(model);
	expect(model.preventDefault).toHaveBeenCalledOnce();
	owner.handleTouchMove(touches([[1, 50, 40]]));
	expect(camera.position.distanceTo(initial)).toBeGreaterThan(0.1);
	expect(window.scrollBy).not.toHaveBeenCalled();
	owner.dispose();
});

test('inspection hover advertises selection, restores rotation on empty stage and clears behind HTML', () => {
	const { owner, ports } = detailFixture();
	const hit = { targetId: 'a', session: {} } as import('../spatial-element/spatialInspection.js').SpatialInspectionHit;
	const pick = vi.fn<() => typeof hit | undefined>(() => hit);
	ports.inspection = { pick, hover: vi.fn(), select: vi.fn(() => true) };
	owner.handlePointerMove(pointer(1, 'mouse', 'pointermove'));
	owner.updateInspectionHover();
	expect(ports.canvas.style.cursor).toBe('pointer');
	owner.handlePointerDown({ ...pointer(1, 'mouse'), button: 0 } as PointerEvent);
	expect(ports.canvas.style.cursor).toBe('grabbing');
	owner.handlePointerUp(pointer(1, 'mouse', 'pointerup'));
	pick.mockReturnValue(undefined); owner.updateInspectionHover();
	expect(ports.canvas.style.cursor).toBe('grab');
	pick.mockReturnValue(hit); owner.updateInspectionHover();
	expect(ports.canvas.style.cursor).toBe('pointer');
	vi.mocked(owner.isPointerOccludedByHtml).mockReturnValue(true);
	owner.updateInspectionHover();
	expect(ports.canvas.style.cursor).toBe('grab');
	owner.handlePointerLeave();
	expect(ports.canvas.style.cursor).toBe('auto');
	owner.dispose();
});

test('touchcancel terminates navigation and an HTML single contact stays native', () => {
	const { owner, camera } = detailFixture();
	vi.mocked(owner.isPointerOccludedByHtml).mockReturnValue(true);
	const start = touches([[1, 20, 30]], 'touchstart'); owner.handleTouchStart(start);
	expect(start.preventDefault).not.toHaveBeenCalled();
	owner.handleTouchStart(touches([[1, 20, 30], [2, 60, 30]], 'touchstart'));
	owner.handleTouchEnd(touches([], 'touchcancel'));
	const pose = camera.position.clone();
	owner.handleTouchMove(touches([[1, 10, 30], [2, 70, 30]]));
	expect(camera.position.equals(pose)).toBe(true);
	owner.dispose();
});


test('inspection clicks consume tap zoom, respect HTML occlusion, and never select after a model drag', () => {
 const {owner,ports}=detailFixture();
 const hit={targetId:'a',session:{}} as import('../spatial-element/spatialInspection.js').SpatialInspectionHit;
 ports.inspection={active:()=>true,pick:vi.fn(()=>hit),hover:vi.fn(),select:vi.fn(()=>true)};
 const enlarged=vi.spyOn(owner,'toggleEnlargedView');
 const down={...pointer(1,'mouse'),button:0} as PointerEvent;
 const up={...down,type:'pointerup'} as PointerEvent;
 owner.handlePointerDown(down);owner.handlePointerUp(up);
 expect(ports.inspection.select).toHaveBeenCalledOnce();expect(enlarged).not.toHaveBeenCalled();
 owner.handlePointerDown(down);owner.handlePointerMove({...down,clientX:70} as PointerEvent);owner.handlePointerUp(up);
 expect(ports.inspection.select).toHaveBeenCalledOnce();
 vi.mocked(owner.isPointerOccludedByHtml).mockReturnValue(true);
 owner.handlePointerDown(down);owner.handlePointerUp(up);expect(ports.inspection.select).toHaveBeenCalledOnce();
 owner.dispose();
});
test('the separate detail touch path selects only single taps, not multitouch, cancelled or scrolled contacts', () => {
 const {owner,ports}=detailFixture();
 const hit={targetId:'a',session:{}} as import('../spatial-element/spatialInspection.js').SpatialInspectionHit;
 ports.inspection={active:()=>true,pick:vi.fn(()=>hit),hover:vi.fn(),select:vi.fn(()=>true)};
 const end=()=>({...touches([],'touchend'),changedTouches:[{identifier:1,clientX:50,clientY:50}]} as unknown as TouchEvent);
 owner.handleTouchStart(touches([[1,50,50]],'touchstart'));owner.handleTouchEnd(end());
 expect(ports.inspection.select).toHaveBeenCalledOnce();expect(owner.viewResetActive).toBe(false);
 owner.handleTouchStart(touches([[1,50,50]],'touchstart'));owner.handleTouchStart(touches([[1,50,50],[2,70,50]],'touchstart'));
 owner.handleTouchEnd(touches([[1,50,50]],'touchend'));owner.handleTouchEnd(end());
 owner.handleTouchStart(touches([[1,50,50]],'touchstart'));owner.handleTouchEnd(touches([],'touchcancel'));
 owner.handleTouchStart(touches([[1,50,50]],'touchstart'));owner.handleTouchMove(touches([[1,70,50]]));owner.handleTouchEnd(end());
 expect(ports.inspection.select).toHaveBeenCalledOnce();owner.dispose();
});

function detailClick(f: ReturnType<typeof detailFixture>, detail = 1, x = 50) {
	const down = { ...pointer(1, 'mouse'), clientX: x, button: 0, target: f.ports.canvas } as PointerEvent;
	f.owner.handlePointerDown(down);
	f.owner.handlePointerUp({ ...down, type: 'pointerup' } as PointerEvent);
	const click = { ...down, type: 'click', detail, preventDefault: vi.fn(), stopImmediatePropagation: vi.fn() } as unknown as MouseEvent;
	f.owner.handleClick(click);
	return click;
}

test.each([false, true])('geometry clicks toggle once outside inspection, and only on double-click inside (inspection=%s)', inspection => {
	const f = detailFixture();
	f.ports.inspection = { active: () => inspection, pick: () => undefined, hover: vi.fn(), select: vi.fn() };
	const toggle = vi.spyOn(f.owner, 'toggleEnlargedView').mockImplementation(() => {});
	detailClick(f);
	expect(toggle).toHaveBeenCalledTimes(inspection ? 0 : 1);
	const second = detailClick(f, 2);
	f.owner.handleDoubleClick({ ...second, type: 'dblclick' } as MouseEvent);
	expect(toggle).toHaveBeenCalledOnce();
	// An independent click sequence can zoom back out, using the same policy.
	detailClick(f);
	if (inspection) f.owner.handleDoubleClick({ ...detailClick(f, 2), type: 'dblclick' } as MouseEvent);
	expect(toggle).toHaveBeenCalledTimes(2);
	f.owner.dispose();
});

test('an actual inspection pick consumes single-click zoom but still permits double-click zoom', () => {
	const f = detailFixture();
	const hit = { targetId: 'door', session: {} } as import('../spatial-element/spatialInspection.js').SpatialInspectionHit;
	f.ports.inspection = { active: () => true, pick: () => hit, hover: vi.fn(), select: vi.fn(() => true) };
	const toggle = vi.spyOn(f.owner, 'toggleEnlargedView').mockImplementation(() => {});
	detailClick(f);
	expect(f.ports.inspection.select).toHaveBeenCalledOnce();
	expect(toggle).not.toHaveBeenCalled();
	const second = detailClick(f, 2);
	f.owner.handleDoubleClick({ ...second, type: 'dblclick' } as MouseEvent);
	expect(toggle).toHaveBeenCalledOnce();
	f.owner.dispose();
});

test('the second click leaves the first zoom animation running and an actual drag interrupts it', () => {
	const f = detailFixture();
	detailClick(f);
	expect(f.owner.viewResetActive).toBe(true);
	const down = { ...pointer(1, 'mouse'), button: 0, target: f.ports.canvas } as PointerEvent;
	f.owner.handlePointerDown(down);
	expect(f.owner.viewResetActive).toBe(true);
	f.owner.handlePointerMove({ ...down, clientX: 70, type: 'pointermove' } as PointerEvent);
	expect(f.owner.viewResetActive).toBe(false);
	f.owner.dispose();
});

test('empty canvas, HTML clicks, dragging and cancelled clicks never become zoom gestures', () => {
	const f = detailFixture();
	const toggle = vi.spyOn(f.owner, 'toggleEnlargedView').mockImplementation(() => {});
	detailClick(f, 1, 80);
	f.owner.handleDoubleClick({ ...detailClick(f, 2, 80), type: 'dblclick' } as MouseEvent);
	vi.mocked(f.owner.isPointerOccludedByHtml).mockReturnValue(true);
	detailClick(f);
	f.owner.handleDoubleClick({ ...detailClick(f, 2), type: 'dblclick' } as MouseEvent);
	vi.mocked(f.owner.isPointerOccludedByHtml).mockReturnValue(false);
	const down = { ...pointer(1, 'mouse'), button: 0, target: f.ports.canvas } as PointerEvent;
	for (const cancel of [false, true]) {
		f.owner.handlePointerDown(down);
		if (!cancel) f.owner.handlePointerMove({ ...down, clientX: 70 } as PointerEvent);
		f.owner.handlePointerUp({ ...down, type: cancel ? 'pointercancel' : 'pointerup' } as PointerEvent);
		f.owner.handleClick({ ...down, detail: 1 } as unknown as MouseEvent);
	}
	expect(toggle).not.toHaveBeenCalled();
	f.owner.dispose();
});

test.each([false, true])('touch double-tap zooms once without compatibility-click duplication (inspection=%s)', inspection => {
	const f = detailFixture();
	f.ports.inspection = { active: () => inspection, pick: () => undefined, hover: vi.fn(), select: vi.fn() };
	const now = vi.spyOn(performance, 'now').mockReturnValue(100);
	const toggle = vi.spyOn(f.owner, 'toggleEnlargedView').mockImplementation(() => {});
	const tap = () => {
		f.owner.handleTouchStart(touches([[1, 50, 50]], 'touchstart'));
		f.owner.handleTouchEnd({ ...touches([], 'touchend'), changedTouches: [{ identifier: 1, clientX: 50, clientY: 50 }] } as unknown as TouchEvent);
	};
	tap(); expect(toggle).toHaveBeenCalledTimes(inspection ? 0 : 1);
	now.mockReturnValue(250); tap(); expect(toggle).toHaveBeenCalledOnce();
	const compatibility = { detail: 1, preventDefault: vi.fn(), stopImmediatePropagation: vi.fn() } as unknown as MouseEvent;
	f.owner.handleClick(compatibility);
	expect(compatibility.preventDefault).toHaveBeenCalledOnce();
	expect(toggle).toHaveBeenCalledOnce();
	f.owner.dispose();
});
