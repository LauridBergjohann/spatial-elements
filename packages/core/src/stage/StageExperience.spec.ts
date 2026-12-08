import { afterEach, expect, test, vi } from 'vitest';
import * as THREE from 'three/webgpu';
import { StageExperience } from './StageExperience.js';
import { ModelSequenceController } from './ModelSequenceController.js';
import { AssemblyPresentationMotion } from './AssemblyPresentationMotion.js';
import { configureMinimapCaptureLighting } from './minimap/MinimapModel.js';
import type { SpatialElementInteractionController } from './SpatialElementInteractionController.js';

test('detail, minimap and capture retain matching lighting after environment changes', () => {
	const stage = Object.create(StageExperience.prototype);
	const capture = new THREE.Scene();
	configureMinimapCaptureLighting(capture);
	const fields = {
		scene: new THREE.Scene(), panelScene: new THREE.Scene(), minimapScene: new THREE.Scene(),
		backgroundScene: new THREE.Scene(), backgroundSettings: { blurriness: 0.2 },
		minimaps: new Map([[0, { sourceScene: capture }]]),
		presentation: { retainEnvironment: vi.fn(), readiness: { markApplied: vi.fn() } }
	};
	for (const [name, value] of Object.entries(fields)) {
		Object.defineProperty(stage, name, { value, writable: true, configurable: true });
	}
	const lights = (scene: THREE.Scene) => scene.children.map(child => {
		const light = child as THREE.Light;
		return [light.type, light.intensity, light.color.getHex(), light.position.toArray()];
	});
	for (let update = 0; update < 2; update++) {
		const texture = new THREE.Texture();
		stage.applyEnvironment({ target: { texture }, source: texture });
		for (const scene of [stage.scene, stage.minimapScene, capture]) {
			expect(scene.environment).toBe(texture);
			expect(scene.environmentIntensity).toBe(0.5);
			expect(lights(scene)).toEqual(lights(stage.scene));
		}
		texture.dispose();
	}
});

test('model commands invalidate rendered captures and picking, preserve framing and reject transfers', () => {
	const root = new THREE.Group();
	for (let step=1; step<=2; step++) { const node = new THREE.Group(); node.userData.spatialSequenceStep = step; root.add(node); }
	const sequence = new ModelSequenceController();
	sequence.configure('brick', { steps: 2 });
	const minimap = { sourceRoot: root.clone(true), spatialElementRoot: root.clone(true), overlayCaptureDirty: false, panelCaptureDirty: false, overlayCaptureValid: true, panelCaptureValid: true };
	sequence.sync([root, minimap.sourceRoot, minimap.spatialElementRoot]);
	const fields = {
		assemblyMotion: new AssemblyPresentationMotion(), modelSequence: sequence, minimapFocus: 1, pageModelReady: true, model: root, assetInstance: { scene: root }, minimaps: new Map([[0,minimap]]),
		presentation: { invalidateSceneEndpoints: vi.fn() },
		pipeline: { invalidateModelContent: vi.fn(), createModelOutline: vi.fn() },
		collectModelPickTargets: vi.fn(), requestRender: vi.fn(), catalogHandoff: false
	};
	const stage = Object.create(StageExperience.prototype) as StageExperience;
	for (const [name,value] of Object.entries(fields)) Object.defineProperty(stage, name, { value, writable: true, configurable: true });
	expect(stage.setModelSequenceStep('brick', 1)).toBe(true);
	for (const model of [root, minimap.sourceRoot, minimap.spatialElementRoot]) expect(model.children.map(n=>n.visible)).toEqual([true,false]);
	expect(fields.pipeline.invalidateModelContent).toHaveBeenCalledOnce();
	expect(fields.collectModelPickTargets).toHaveBeenCalledWith(root);
	expect(fields.requestRender).toHaveBeenCalledOnce();
	expect(minimap.overlayCaptureValid).toBe(false); expect(minimap.panelCaptureValid).toBe(false);
	expect(root.position.toArray()).toEqual([0,0,0]);
	expect(stage.captureHeroPresentation()).toBe(false);
	Object.assign(stage, { catalogHandoff: true });
	expect(stage.setModelSequenceStep('brick', 2)).toBe(false);
	expect(stage.setModelSequenceStep('old-brick', 2)).toBe(false);
});

test('assembly activity and preview morph apply distinct states without mutating remembered selection', () => {
	const root = new THREE.Group();
	for (let step = 1; step <= 3; step++) { const node = new THREE.Group(); node.userData.spatialSequenceStep = step; root.add(node); }
	const sequence = new ModelSequenceController(); sequence.configure('brick', { steps: 3 });
	const minimap = { sourceRoot: root.clone(true), spatialElementRoot: root.clone(true), overlayCaptureDirty: false, panelCaptureDirty: false, overlayCaptureValid: true, panelCaptureValid: true };
	let assembly: { id: string; selectedStep: number; progress: number } | undefined;
	const fields = {
		assemblyMotion: new AssemblyPresentationMotion(), modelSequence: sequence, minimapFocus: 0, pageModelReady: true, model: root, assetInstance: { scene: root }, minimaps: new Map([[0, minimap]]),
		readDetailSections: () => ({ assembly, assemblyPresentation: assembly }),
		presentation: { invalidateSceneEndpoints: vi.fn() }, pipeline: { invalidateModelContent: vi.fn(), createModelOutline: vi.fn() },
		collectModelPickTargets: vi.fn(), requestRender: vi.fn(), catalogHandoff: false
	};
	const stage = Object.create(StageExperience.prototype);
	for (const [name, value] of Object.entries(fields)) Object.defineProperty(stage, name, { value, writable: true, configurable: true });
	const check = (main: number, preview: number) => {
		for (let frame = 0; frame < 60; frame++) stage.syncModelSequence(1 / 60);
		for (const [model, step] of [[root, main], [minimap.sourceRoot, preview], [minimap.spatialElementRoot, preview]] as const)
			expect(model.children.map(n => n.visible)).toEqual([1, 2, 3].map(n => n <= step));
	};
	check(3, 3);
	assembly = { id: 'assembly', selectedStep: 1, progress: 1 }; check(1, 3);
	assembly.selectedStep = 2; check(2, 3);
	stage.minimapFocus = 1; check(2, 2);
	assembly.selectedStep = 1; check(1, 1);
	stage.minimapFocus = 0.5; check(1, 3);
	stage.minimapFocus = 0.3; check(1, 3);
	stage.minimapFocus = 0; check(1, 3);
	stage.minimapFocus = 1; check(1, 1);
	const remembered = assembly;
	assembly = undefined; check(3, 3);
	expect(remembered.selectedStep).toBe(1);
	stage.minimapFocus = 0; assembly = remembered; check(1, 3);
	const revision = fields.pipeline.createModelOutline.mock.calls.length;
	check(1, 3);
	expect(fields.pipeline.createModelOutline).toHaveBeenCalledTimes(revision);
	// Same frame new preview instance is fully synchronized, including the blur source.
	minimap.sourceRoot = root.clone(true); minimap.spatialElementRoot = root.clone(true);
	check(1, 3);
	expect(minimap.overlayCaptureValid).toBe(false); expect(minimap.panelCaptureValid).toBe(false);
	// An immersive zoom resolves to the dominant scroll endpoint in both views.
	for (const progress of [0.2, 0.49, 0.5, 0.8]) {
		assembly.progress = progress;
		stage.panelUiFocus = 0; stage.minimapFocus = 0; for (let frame = 0; frame < 60; frame++) stage.syncModelSequence(1 / 60);
		expect(sequence.transition(root)?.progress).toBe(progress);
		stage.panelUiFocus = 0.5; for (let frame = 0; frame < 60; frame++) stage.syncModelSequence(1 / 60);
		expect(sequence.transition(root)?.progress).toBeCloseTo((progress + (progress >= 0.5 ? 1 : 0)) / 2);
		stage.panelUiFocus = 1; stage.minimapFocus = 1;
		check(progress >= 0.5 ? 1 : 3, progress >= 0.5 ? 1 : 3);
		expect(sequence.transition(root)).toBeUndefined();
	}
});

vi.mock('three/webgpu', async (original) => ({
	...(await original<typeof import('three/webgpu')>()),
	WebGPURenderer: class {
		initialized = true;
		domElement = {
			style: {},
			getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 })
		};
		getCanvasTarget() { return {}; }
		onDeviceLost() {}
		setCanvasTarget() {}
		setClearColor() {}
	}
}));
vi.mock('./StageRenderPipeline.js', () => ({
	StageRenderPipeline: class {
		activeRenderTargets = {};
		stageDisplayQuad = {};
		setPageBackground() {}
		updateInteractionTheme() {}
		renderFrame() {}
	}
}));
vi.mock('three/addons/renderers/CSS3DRenderer.js', () => ({
	CSS3DRenderer: class {
		domElement = { style: {} };
		render() {}
	}
}));
vi.mock('three/addons/controls/OrbitControls.js', () => ({
	OrbitControls: class {
		target = new THREE.Vector3();
		minDistance = 1;
		maxDistance = 20;
		zoomSpeed = 1;
		update() { return false; }
		dispose() {}
		addEventListener() {}
		removeEventListener() {}
	}
}));

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

test.each([false, true])('a list frame waits for backend initialization (force: %s)', force => {
	const stage = Object.create(StageExperience.prototype);
	const draw = vi.fn();
	Object.assign(stage, { disposed: false, renderer: { initialized: false },
		catalog: true, pageBinding: { viewport: undefined }, renderInvalidated: true,
		resizeRenderer: draw, pipeline: { renderFrame: draw } });
	expect(() => stage.renderFrame(force)).not.toThrow();
	expect(draw).not.toHaveBeenCalled();
	// Keep the invalidation; initialization will request the first real frame.
	expect(stage.renderInvalidated).toBe(true);
});

test('appearance updates restore element background defaults and preserve camera and lighting', () => {
	vi.stubGlobal('window', { innerWidth: 100, innerHeight: 100, location: { search: '' } });
	vi.stubGlobal('document', { hidden: false, createElement: () => ({ style: {} }), createElementNS: () => ({ style: {}, dataset: {}, setAttribute() {}, replaceChildren() {} }) });
	vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1));
	const experience = new StageExperience({} as HTMLElement);
	const stage = experience as unknown as {
		camera: THREE.PerspectiveCamera;
		scene: THREE.Scene;
		backgroundScene: THREE.Scene;
		tintMaterial: THREE.MeshBasicMaterial;
		appliedEnvironment: { source: THREE.Texture; target: { texture: THREE.Texture } };
		interactionTheme: { outlineColor: string };
	};
	stage.camera.position.set(3, 4, 5);
	stage.camera.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.7);
	const orientation = stage.camera.quaternion.clone();
	stage.scene.environment = new THREE.Texture();
	const lighting = stage.scene.environment;
	stage.tintMaterial = new THREE.MeshBasicMaterial();
	stage.appliedEnvironment = { source: new THREE.Texture(), target: { texture: new THREE.Texture() } };
	experience.updateAppearance({ background: { tint: '#111820', tintIntensity: 0.85, blurriness: 0 }, interactionTheme: { outlineColor: '#80bfff' } });
	expect(stage.tintMaterial.color.getHexString()).toBe('111820');
	expect(stage.tintMaterial.opacity).toBe(0.85);
	expect(stage.backgroundScene.background).toBe(stage.appliedEnvironment.source);
	expect(stage.interactionTheme.outlineColor).toBe('#80bfff');
	experience.updateAppearance({ background: { tint: '#e6edf4', tintIntensity: 0.3, blurriness: 0.2 } });
	expect(stage.tintMaterial.color.getHexString()).toBe('e6edf4');
	expect(stage.backgroundScene.background).toBe(stage.appliedEnvironment.target.texture);
	expect(stage.camera.position.toArray()).toEqual([3, 4, 5]);
	expect(stage.camera.quaternion.equals(orientation)).toBe(true);
	expect(stage.scene.environment).toBe(lighting);
	stage.tintMaterial.dispose();
	lighting.dispose();
	stage.appliedEnvironment.source.dispose();
	stage.appliedEnvironment.target.texture.dispose();
	experience.assets.dispose();
});

test.each(['wheel', 'spacemouse'] as const)(
	'%s bursts immediately before rendering do not shorten the animation frame delta',
	(input) => {
		vi.stubGlobal('window', { innerWidth: 100, innerHeight: 100, location: { search: '' } });
		vi.stubGlobal('document', { hidden: false, createElement: () => ({ style: {} }), createElementNS: () => ({ style: {}, dataset: {}, setAttribute() {}, replaceChildren() {} }) });
		vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1));
		const now = vi.spyOn(performance, 'now').mockReturnValue(0);
		const experience = new StageExperience({} as HTMLElement);
		// Exercise the actual stage/input wiring without creating a GPU device.
		const stage = experience as unknown as {
			camera: THREE.PerspectiveCamera;
			interaction: SpatialElementInteractionController;
			renderFrame(force: boolean): void;
			rendererSize: THREE.Vector2;
		};
		stage.rendererSize.set(100, 100);
		stage.camera.position.z = 10;
		stage.interaction.initialize();
		stage.interaction.captureInitialView();
		vi.spyOn(stage.interaction, 'hitTestModel').mockReturnValue(true);
		const advance = vi.spyOn(stage.interaction, 'advance');
		now.mockReturnValue(16);
		stage.renderFrame(true);

		for (const time of [20, 24, 28, 31]) {
			now.mockReturnValue(time);
			if (input === 'wheel') {
				stage.interaction.handleWheel({
					clientX: 50, clientY: 50, deltaY: -1, deltaMode: 0, ctrlKey: false,
					target: null, preventDefault() {}, stopImmediatePropagation() {}
				} as unknown as WheelEvent);
			} else {
				stage.interaction.applySpaceMouseNavigationUpdate({
					viewMatrix: new THREE.Matrix4().makeTranslation(0, 0, 8).toArray()
				});
			}
		}
		now.mockReturnValue(32);
		stage.renderFrame(true);
		expect(advance.mock.calls.map(([, delta]) => delta)).toEqual([0.016, 0.016]);
		stage.interaction.dispose();
		experience.assets.dispose();
	}
);
