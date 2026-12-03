import { afterEach, expect, test, vi } from 'vitest';
import * as THREE from 'three/webgpu';
import { getInteractionGuidance } from './interactionGuidance.js';
import { getPanelFocusOpacity } from './panelFocusMath.js';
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
 OrbitControls: class {
  target = new THREE.Vector3(); minDistance = 1; maxDistance = 10;
  zoomSpeed = 1; rotateSpeed = 1; panSpeed = 1; enableZoom = true; enablePan = true;
  touches = { ONE: 0, TWO: 2 };
  update = vi.fn(() => false); dispose = vi.fn();
  addEventListener() {} removeEventListener() {} saveState() {}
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

test('outline fades with the interface and remains absent in the split viewer', () => {
	const { owner, ports } = fixture();
	const geometry = ports.readGeometry();
	const detail = { media: 'minimap' as const, split: false, paneHidden: false, paneLeft: 60, uiFocus: 0 };
	ports.readGeometry = () => ({ ...geometry, detail });
	expect(owner.outlineOpacity).toBe(1);
	detail.uiFocus = 0.5;
	expect(owner.outlineOpacity).toBeGreaterThan(0);
	expect(owner.outlineOpacity).toBeLessThan(1);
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
	vi.stubGlobal('window', { innerWidth: 100, innerHeight: 100, scrollY: 0, scrollBy: vi.fn(), scrollTo: vi.fn() });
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

test('only a real geometry drag consumes the introductory guidance, not hover or a click', () => {
	vi.stubGlobal('window', {});
	const { owner } = fixture();
	vi.spyOn(owner, 'hitTestModel').mockReturnValue(true);
	const guidance = getInteractionGuidance();
	owner.handlePointerDown(pointer(1));
	owner.handlePointerUp(pointer(1, 'touch', 'pointerup'));
	expect(guidance.snapshot.interacted).toBe(false);
	owner.handlePointerDown(pointer(2));
	owner.handlePointerMove({ ...pointer(2, 'touch', 'pointermove'), clientX: 52 } as PointerEvent);
	expect(guidance.snapshot.interacted).toBe(true);
	owner.handlePointerMove({ ...pointer(2, 'touch', 'pointermove'), clientX: 70 } as PointerEvent);
	expect(guidance.snapshot.interacted).toBe(true);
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
			expect(normal.stopImmediatePropagation).toHaveBeenCalledOnce();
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

function touches(points: number[][], type = 'touchmove') {
	return { type, cancelable: true, touches: points.map(([identifier, clientX, clientY]) => ({ identifier, clientX, clientY })),
		preventDefault: vi.fn(), stopImmediatePropagation: vi.fn() } as unknown as TouchEvent;
}
test('1 -> 2 -> 3 -> 2 -> 1 -> 0 rebases all fingers, including takeover of background scrolling', () => {
	const { owner, camera } = detailFixture();
	owner.handleTouchStart(touches([[1, 80, 50]], 'touchstart'));
	owner.handleTouchMove(touches([[1, 80, 40]]));
	expect(window.scrollBy).toHaveBeenCalledWith({ top: 10, behavior: 'instant' });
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
