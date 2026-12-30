import { HeroGeometryFade } from './HeroGeometryFade.js';
import { SurfaceProjector } from './SurfaceProjector.js';
import { PortalLens } from './PortalLens.js';
import type { SpatialSurfaceBinding } from '../spatial-element/spatialHero.js';
import type { Point } from './portalGeometry.js';
import { HighlightMotion } from './highlightMotion.js';
import { CardPointerMotion, cardProximity, setCardProximity, ScenePointerEntry } from '../catalog/cardProximity.js';
import type { SceneEntrance } from './SceneEntrance.js';
import { insideHeroHull } from './heroHull.js';
import { batchHeroAssembly } from './batchHeroAssembly.js';
import { SceneOrbit } from './SceneOrbit.js';
import { heroControls } from './heroControls.js';
import { cardRotation } from './spatialDrag.js';
import { DetailEnvironment } from './DetailEnvironment.js';
import { TaskLight } from './TaskLight.js';
import { drawSupport, EnvironmentBlend } from './EnvironmentBlend.js';
import { environmentVisibility, underViewSoftness } from './environmentVisibility.js';
import { compatibleWorld, type FlightSource } from './LiveEnvironmentFlight.js';
import * as THREE from 'three/webgpu';
import {
	acquireWorld,
	signature,
	createContact,
	placeContact,
	pose as applyPose
} from './SpatialEnvironmentWorld.js';
import { resolveHeroLink, type SpatialHeroRegistration } from '../spatial-element/spatialHero.js';
import { heroResource, projectedLevel, resolveSpatialElementGeometry } from '../spatial-element/spatialElementGeometry.js';
import type {
	SpatialElementAssetManager,
	SpatialElementAssetInstance
} from '../catalog/assets/SpatialElementAssetManager.js';
import type { EnvironmentCache } from '../catalog/EnvironmentCache.js';
import { HeroHighlight, heroSensorTarget } from './HeroHighlight.js';
import { CatalogModelOutline } from '../catalog/CatalogModelOutline.js';
import {
	captureSpatialElementProjection,
	SpatialGeometryCapture
} from '../catalog/SpatialGeometryCapture.js';
import {
	getListDevicePitch,
	getListDeviceYaw,
	retainListDeviceOrientation,
	subscribeListDeviceYaw
} from '../catalog/listDeviceOrientation.js';
import { createStagedDetailGeometry } from '../catalog/stagedDetailGeometry.js';
import { prepareSpatialElementFrame } from './spatialElementFrame.js';
import type { LayoutRect } from '../spatial-element/responsiveLayout.js';
import { applyModelMaterialOverrides, getMeshMaterials, isMesh } from './stageSceneUtils.js';
import type { StageInteractionTheme } from './stageTypes.js';
import { withRendererState } from './rendererState.js';

interface ModelPose {
	position: THREE.Vector3;
	rotation: THREE.Quaternion;
	scale: THREE.Vector3;
}
interface PlacedModel {
	root: ModelPose;
	contact?: ModelPose;
}
interface HeroModel {
	poses?: [PlacedModel, PlacedModel?];
	root: THREE.Group;
	/** Same local axes as the root of the detail model, including its import pose below it. */
	handoff: THREE.Group;
	index: number;
	instance: SpatialElementAssetInstance;
	release: () => void;
	level: 'preview' | 'low' | 'high';
	failedLevel?: 'low' | 'high';
	bounds: THREE.Box3;
	projected: THREE.Box3;
	fixture?: TaskLight;
	contact?: THREE.Group;
	anchor?: HTMLAnchorElement;
}

// Keep only the small input state across off-screen GPU eviction. A new
// registration (including history navigation) always gets a fresh pose.
const previewOrbits = new WeakMap<SpatialHeroRegistration, SceneOrbit>();

/** An on-demand output of the persistent stage. No renderer or animation loop of its own. */
export class SpatialHeroScene {
	private scene = new THREE.Scene();
	private surfaces = new SurfaceProjector();
	private portal?: PortalLens;
	private camera = new THREE.PerspectiveCamera(36, 1, 0.001, 1000);
	private readonly roomCamera = new THREE.PerspectiveCamera();
	private target?: THREE.CanvasTarget;
	private binding?: SpatialHeroRegistration;
	private get registration() {
		return this.binding!;
	}
	private readonly configuration: Pick<
		ReturnType<SpatialHeroRegistration['read']>,
		'environment' | 'elements'
	>;
	private readonly inputReleases: (() => void)[] = [];
	private instances: SpatialElementAssetInstance[] = [];
	private releases = new Set<() => void>();
	private owned: { dispose(): void }[] = [];
	private models: HeroModel[] = [];
	private outlines = [new CatalogModelOutline()];
	private world?: ReturnType<typeof acquireWorld>;
	private get solids() {
		return this.world?.value.solids ?? [];
	}
	private focused?: number;
	private highlight?: HeroHighlight;
	private highlighted = 0;
	private readonly interactionInk = new HighlightMotion<number>();
	private motion = new THREE.Vector2();
	private aim = new THREE.Vector2();
	// Damp the sensor contribution alongside the combined input. Switching
	// to a mouse must not rescale the pose already visible on screen.
	private tiltAim = new THREE.Vector2();
	private tiltMotion = new THREE.Vector2();
	private lastMotion = 0;
	private orbit = new SceneOrbit();
	private blend?: EnvironmentBlend;
	private warmup?: number;
	private warmedFlight = false;
	private support = 1;
	private controls?: ReturnType<typeof heroControls>;
	private cardDrag?: ReturnType<typeof cardRotation>;
	private held?: HeroModel;
	private get lights() {
		return this.world?.value.lights ?? [];
	}
	readonly loaded: Promise<void>;
	private dead = false;
	private loadFailed = false;
	private get cancelled() {
		return this.dead || this.loadFailed;
	}
	private dirty = true;
	private ready = false;
	private lastFrame = '';
	private size = '';
	private raycaster = new THREE.Raycaster();
	private hovered?: number;
	private pendingPointer?: THREE.Vector2;
	private shadowPortrait?: number;
	private entrance?: { flight: SceneEntrance; destination: SpatialHeroRegistration };
	private frozen = false;
	private detachedDark?: boolean;
	private geometryFade?: HeroGeometryFade;
	private refining?: SpatialHeroRegistration;
	private revealGeometry = false;
	private refinementReady?: MutationObserver;

	private stopFade() {
		this.geometryFade?.dispose();
		this.geometryFade = undefined;
		this.revealGeometry = false;
	}

	private pressed?: number;

	press(index: number, renderer: THREE.WebGPURenderer) {
		if (!this.presented || !this.binding || this.binding.frame().reducedMotion) return;
		this.pressed = index;
		this.interactionInk.update(index, performance.now(), true);
		this.dirty = true;
		// The existing mask is still valid. Submit a single heavier stroke
		// before the router replaces the page and freezes the source.
		try {
			this.render(renderer);
		} finally {
			this.pressed = undefined;
			this.dirty = true;
			this.invalidate();
		}
	}
	private activated?: number;
	private clicked?: { index: number; x: number; y: number };
	get presented() {
		return this.ready && this.renderPasses > 0 && !this.dead;
	}

	get entering() {
		return !!this.entrance;
	}
	get manuallyAdjusted() {
		return this.orbit.adjusted;
	}
	get activeRegistration() {
		return this.binding;
	}

	freezePreview() {
		this.stopFade();
		this.cancelHighlight();
		this.leave();
		this.frozen = true;
		this.aim.copy(this.motion);
		this.tiltAim.copy(this.tiltMotion);
		for (const stop of this.inputReleases.splice(0)) stop();
	}

	resumePreview() {
		this.frozen = false;
		this.aim.set(0, 0);
		this.bindPreview();
	}

	enter(flight: SceneEntrance, destination: SpatialHeroRegistration) {
		this.entrance = { flight, destination };
		flight.begin(destination);
		this.invalidate();
	}

	private readonly previewPointer = new THREE.Vector2();
	private readonly entry = new ScenePointerEntry();
	private readonly heroSpeed = new CardPointerMotion();
	private cursor?: { x: number; y: number };
	private previousBottom?: number;
	private trackingHero = false;
	private aimPreview(weight?: number) {
		if (this.frozen || !this.binding?.preview || this.cardDrag?.dragging) return;
		const [x, y] = this.sensor
			? heroSensorTarget(getListDeviceYaw(), getListDevicePitch())
			: [0, 0];
		this.aim.set(x, y).add(this.previewPointer).clampScalar(-2.6, 2.6);
		const reduced = this.registration.frame().reducedMotion;
		if (reduced) this.aim.set(0, 0);
		if (weight !== undefined) setCardProximity(this.binding.preview.hitArea, reduced ? 0 : weight);
		if (this.aim.distanceToSquared(this.motion) > 0.0001) this.invalidate();
	}

	approachPreview(point?: { x: number; y: number }, hitRect?: DOMRect) {
		const area = this.binding?.preview?.hitArea;
		if (this.frozen || !area) return;
		const card = area.matches('.ps-card');
		const { x, y, weight } = point
			? cardProximity(point.x, point.y, hitRect ?? area.getBoundingClientRect(), card)
			: { x: 0, y: 0, weight: 0 };
		this.previewPointer.set(x * 2.25, -y * 2.25);
		if (card) this.entry.update(weight, performance.now());
		this.aimPreview(card ? weight : undefined);
	}

	private bindPreview() {
		const area = this.binding?.preview?.hitArea;
		if (area?.matches('.ps-card')) {
			const registration = this.registration;
			const limits = registration.read().camera.orbit;
			if (limits !== false) {
				this.orbit = previewOrbits.get(registration) ?? new SceneOrbit();
				const drag = this.cardDrag = cardRotation(area, registration.canvas,
					() => this.presented && !this.frozen && !this.entrance,
					(dx, dy, width, height, coasting) => {
						if (!coasting) {
							previewOrbits.set(registration, this.orbit);
							this.aim.copy(this.motion);
							this.tiltAim.copy(this.tiltMotion);
							this.invalidate();
						}
						return this.orbit.turn(dx, dy, width, height, limits, true);
					}, () => {
						this.aimPreview();
						this.invalidate();
					});
				this.inputReleases.push(() => {
					drag.dispose();
					this.cardDrag = undefined;
				});
			}
			this.inputReleases.push(() => setCardProximity(area, 0));
		}
		this.previewPointer.set(0, 0);
		this.entry.update(0, 0);
		if (this.sensor) this.inputReleases.push(subscribeListDeviceYaw(() => this.aimPreview()));
		this.aimPreview();
	}

	private pointer?: { x: number; y: number; scroll: number; id: number };
	private moved = false;
	private renderPasses = 0;
	private roomRevision = 0;
	/** Deterministic poses for the stage-test camera sweep. */
	setVisualTestOrbit(yaw: number, pitch: number, distance: number, x: number, y: number) {
		this.orbit.reset();
		Object.assign(this.orbit.pose, { yaw, pitch, distance, x, y });
		this.dirty = true;
		this.invalidate();
	}
	getStats() {
		return {
			renderPasses: this.renderPasses,
			entering: !!this.entrance,
			ready: this.ready,
			hovered: this.hovered,
			focused: this.focused,
			highlight: {
				active: this.highlight?.active ?? false,
				pending: this.highlight?.pending ?? false,
				starts: this.highlight?.starts ?? 0,
				visible: this.highlighted
			},
			outline: this.outlines
				.map((outline) => outline.getStats())
				.reduce((a, b) => ({
					passes: a.passes + b.passes,
					captures: a.captures + b.captures,
					targets: a.targets + b.targets,
					size: Math.max(a.size, b.size)
				})),
			motion: this.motion.toArray(),
			orbit: { ...this.orbit.pose },
			support: this.support,
			instances: this.instances.length,
			previewModels: this.models.filter(model => model.level === 'preview').length,
			bufferWidth: this.binding?.canvas.width ?? 0,
			bufferHeight: this.binding?.canvas.height ?? 0
		};
	}
	constructor(
		registration: SpatialHeroRegistration,
		private invalidate: () => void,
		private assets: SpatialElementAssetManager,
		private environments: EnvironmentCache,
		private theme?: StageInteractionTheme,
		private sensor = false,
		private readonly isDark: () => boolean = () => false,
		private preloadSharedIds?: ReadonlySet<string>,
		private readonly journeySharedIds = preloadSharedIds
	) {
		const { environment, elements } = registration.read();
		this.configuration = { environment, elements };
		this.bind(registration);
		this.loaded = this.load().catch((error) => {
			if (!this.dead) {
				this.binding?.onReady(false);
				this.loadFailed = true;
				this.releaseResources();
				console.warn('Spatial hero could not load; retaining the HTML fallback.', error);
			}
		});
	}

	private bind(registration: SpatialHeroRegistration) {
		this.binding = registration;
		this.target = new THREE.CanvasTarget(registration.canvas);
		// A speculative scene has no live controls, sensors or DOM anchors.
		if (this.preloadSharedIds) return;
		if (registration.read().highlight && this.theme) {
			this.highlight ??= new HeroHighlight(
				() => this.registration.frame(),
				() => {
					this.dirty = true;
					if (this.binding && !this.dead) this.invalidate();
				},
				() => {
					const targets: { target: number | HTMLElement; x: number }[] = [];
					const { elements } = this.registration.read();
					const { width } = this.registration.frame();
					for (const { index, projected: { min, max } } of this.models) {
						if (resolveHeroLink(elements[index]) && min.x < 1 && max.x > -1 && min.y < 1 && max.y > -1)
							targets.push({ target: index, x: (2 + min.x + max.x) * width / 4 });
					}
					// Read DOM positions only once per sweep, including the actual
					// perspective of a curved display. Decorative strips are inert.
					for (const { element, options } of this.registration.surfaces?.entries.values() ?? []) {
						if (!options.interactive || element.hidden || element.inert) continue;
						const bounds = element.getBoundingClientRect();
						if (bounds.width && bounds.height) targets.push({ target: element, x: bounds.left + bounds.width / 2 });
					}
					return targets.sort((a, b) => a.x - b.x).map(({ target }) => target);
				}
			);
			registration.onHighlightControls?.({
				present: () => {
					if (!this.held) this.highlight?.present(registration.read().highlight);
				},
				play: () => {
					if (this.ready && !this.held && !document.hidden) this.highlight?.play();
				},
				cancel: () => this.highlight?.cancel(),
				focus: (index) => {
					this.focused = index;
					this.dirty = true;
					this.invalidate();
				}
			});
		}
		if (registration.preview) return this.bindPreview();
		const canvas = registration.canvas;
		if (registration.read().camera.orbit !== false) {
			const controls = this.controls = heroControls(registration, this.orbit,
				() => this.presented && !this.held && !this.frozen && !this.entrance &&
					registration.frame().progress < 0.4,
				() => {
					this.moved = true;
					this.cancelHighlight();
					this.leave();
					this.invalidate();
				});
			this.inputReleases.push(() => {
				controls.dispose();
				this.controls = undefined;
			});
		}
		const activate = (event: Event) => {
			const link = (event.target as Element).closest<HTMLElement>('[data-hero-link]');
			if (link && !link.hasAttribute('data-hero-custom')) this.activated = Number(link.dataset.heroLink);
		};
		const parent = canvas.parentElement;
		parent?.addEventListener('pointermove', this.moveOnSurface);
		this.inputReleases.push(() => parent?.removeEventListener('pointermove', this.moveOnSurface));
		parent?.addEventListener('click', activate, true);
		this.inputReleases.push(() => parent?.removeEventListener('click', activate, true));
		canvas.addEventListener('pointermove', this.move);
		canvas.addEventListener('pointerenter', this.enterCanvas);
		// Native scroll can reveal a scene beneath a stationary mouse. Store
		// viewport coordinates even when the pointer is over later sections.
		window.addEventListener('pointermove', this.rememberCursor, { passive: true, capture: true });
		window.addEventListener('blur', this.forgetCursor);
		window.addEventListener('pointerleave', this.forgetCursor);
		this.inputReleases.push(() => {
			window.removeEventListener('pointermove', this.rememberCursor, true);
			window.removeEventListener('blur', this.forgetCursor);
			window.removeEventListener('pointerleave', this.forgetCursor);
			this.cursor = this.previousBottom = undefined;
			this.heroSpeed.reset();
		});
		canvas.addEventListener('pointerleave', this.leave);
		canvas.addEventListener('pointerdown', this.down);
		canvas.addEventListener('pointercancel', this.cancel);
		canvas.addEventListener('click', this.click);
		if (this.sensor) {
			this.inputReleases.push(
				retainListDeviceOrientation(canvas, () => {}),
				subscribeListDeviceYaw(() => {
					if (
						this.controls?.active ||
						this.orbit.zoomed ||
						this.held ||
						this.registration.frame().progress >= 0.4 ||
						this.registration.frame().reducedMotion
					)
						return;
					this.aim.set(...heroSensorTarget(getListDeviceYaw(), getListDevicePitch())).multiplyScalar(1.25);
					this.tiltAim.copy(this.aim);
					if (this.aim.distanceToSquared(this.motion) > 0.0004 || this.tiltAim.distanceToSquared(this.tiltMotion) > 0.0004) this.invalidate();
				})
			);
		}
	}

	/** Transfer the submitted canvas and independent surface bindings to the
	 * visual desk. Kit may now discard every node belonging to the route. */
	detachPortal(copy: HTMLElement) {
		const binding = this.binding;
		const canvas = copy.querySelector('canvas');
		if (!binding?.surfaces || !canvas || !this.ready || this.frozen || this.entrance) return false;
		const entries = new Map<string, SpatialSurfaceBinding>();
		for (const [id, entry] of binding.surfaces.entries) {
			const attr = entry.element.hasAttribute('data-backdrop-strip') ? 'data-backdrop-strip' : 'data-spatial-surface';
			const value = entry.element.getAttribute(attr);
			const element = copy.querySelector<HTMLElement>('[' + attr + '="' + CSS.escape(value ?? '') + '"]');
			if (element) entries.set(id, { ...entry, element });
		}
		const frame = binding.frame(), config = binding.read();
		// The page's theme ancestor disappears before the detached camera finishes.
		this.detachedDark = this.isDark();
		canvas.replaceWith(binding.canvas);
		this.binding = { canvas: binding.canvas, read: () => config, frame: () => frame,
			surfaces: { entries, revision: 1 }, onReady() {}, onHover() {} };
		this.frozen = true;
		this.pendingPointer = undefined;
		this.stopFade();
		return true;
	}

	beginPortal(id: string, goal: Point, focus?: Point) {
		const surfaces = this.binding?.surfaces;
		if (!surfaces || !this.ready || this.dead || this.portal) return false;
		const strips = Array.from(surfaces.entries.values())
			.filter(entry => entry.element.closest('[data-spatial-backdrop]')?.getAttribute('data-spatial-backdrop') === id)
			.sort((a,b) => Number(a.element.dataset.backdropStrip) - Number(b.element.dataset.backdropStrip));
		if (!strips.length || strips.some(strip => !strip.worldMatrix)) return false;
		this.portal = new PortalLens(this.camera, strips, goal, this.registration.frame().height, focus);
		this.frozen = true;
		this.pendingPointer = undefined;
		this.stopFade();
		return true;
	}

	drawPortal(renderer: THREE.WebGPURenderer, progress: number) {
		if (!this.portal || this.dead) throw new Error('Lost portal scene');
		this.portal.t = progress;
		this.dirty = true;
		this.render(renderer);
	}

	endPortal() {
		this.portal = undefined;
		this.frozen = false;
		this.dirty = true;
		this.invalidate();
	}

	/** Keep one warm scene for the detail round trip, never a detached page, input or canvas. */
	suspend() {
		if (!this.ready || this.dead || !this.binding || this.entrance) return false;
		this.unbind();
		return true;
	}

	resume(registration: SpatialHeroRegistration, parked = false) {
		const { environment, elements } = registration.read();
		if (
			this.cancelled ||
			(this.binding && !this.preloadSharedIds) ||
			signature(environment) !== signature(this.configuration.environment) ||
			signature(elements) !== signature(this.configuration.elements)
		)
			return false;
		if (this.preloadSharedIds) {
			this.unbind();
			this.preloadSharedIds = undefined;
		}
		this.frozen = false;
		this.detachedDark = undefined;
		if (parked) this.preloadSharedIds = new Set();
		this.bind(registration);
		this.size = '';
		this.dirty = true;
		return true;
	}

	private prepareModel(instance: SpatialElementAssetInstance, index: number) {
		const { element } = this.configuration.elements[index];
		const settings = element.model;
		const geometry = resolveSpatialElementGeometry(element.geometry!);
		applyModelMaterialOverrides(instance.scene, settings?.materialOverrides);
		instance.scene.applyMatrix4(new THREE.Matrix4().fromArray(geometry.assetToFrame));
		const overrides = new Set<THREE.Material>();
		instance.scene.traverse((object) => {
			if (isMesh(object)) {
				if (settings?.excludeMeshes?.includes(object.name)) object.visible = false;
				if (settings?.materialOverrides?.[object.name])
					getMeshMaterials(object).forEach((material) => overrides.add(material));
				object.castShadow = true;
				object.receiveShadow = true;
			}
		});
		const batches = element.geometry?.heroLod && !instance.animations.length
			? batchHeroAssembly(instance.scene) : [];
		if (overrides.size || batches.length) {
			const dispose = instance.dispose.bind(instance);
			instance.dispose = () => {
				batches.splice(0).forEach((geometry) => geometry.dispose());
				overrides.forEach((m) => m.dispose());
				dispose();
			};
		}
	}

	// Queue heavy GLBs only after the actual route is ready and the flight is
	// over. Prepare each instance independently but replace the whole set at
	// one frame boundary, so glass, shadows and the outline agree throughout.
	private swapGeometry?: () => void;

	private refineAfterArrival() {
		const registration = this.binding;
		if (this.refining || !registration || registration.preview || this.frozen || this.held) return;
		const { width, height } = registration.frame();
		const previews = this.models.flatMap(model => {
			const geometry = this.configuration.elements[model.index].element.geometry!;
			const current = model.level === 'high' ? 'high' : 'low';
			const auto = geometry.heroLod === 'auto';
			if (!auto && model.level !== 'preview') return [];
			const { min, max } = model.projected;
			const pixels = Math.max((max.x - min.x) * width, (max.y - min.y) * height) / 2;
			const level = auto ? projectedLevel(pixels, current, geometry.heroLodPixels)
				: geometry.heroLod === 'low' ? 'low' : 'high';
			if (level === model.level || level === model.failedLevel) return [];
			const pair = resolveSpatialElementGeometry(geometry);
			if (model.level !== 'preview' && pair.low.url === pair.high.url) return [];
			return [{ model, level, resource: pair[level] }] as const;
		});
		if (!previews.length) return;
		const stage = registration.canvas.closest('.stage');
		if (stage && !stage.hasAttribute('data-stage-page-ready')) {
			this.refinementReady ??= new MutationObserver(() => this.refineAfterArrival());
			this.refinementReady.observe(stage, { attributes: true, attributeFilter: ['data-stage-page-ready'] });
			return;
		}
		this.refinementReady?.disconnect();
		this.refinementReady = undefined;
		this.refining = registration;
		const valid = () => !this.cancelled && this.binding === registration && !this.frozen && !this.held;
		const prepare = async ({ model, level, resource }: (typeof previews)[number]) => {
			const lease = this.assets.acquire(resource);
			this.releases.add(lease.release);
			let next: SpatialElementAssetInstance | undefined;
			try {
				next = await lease.createInstance();
				if (valid()) {
					this.prepareModel(next, model.index);
					return { model, next, level, release: lease.release };
				}
			} catch {
				// Keep the previous mesh and avoid an endless fetch/invalidate loop.
				if (valid()) model.failedLevel = level;
			}
			next?.dispose();
			if (this.releases.delete(lease.release)) lease.release();
		};
		void Promise.all(previews.map(prepare)).then(results => {
			const commit = () => {
				const apply = valid();
				for (const result of results) {
					if (!result) continue;
					const { model, next, release } = result;
					const previous = model.instance;
					const slot = this.instances.indexOf(previous);
					if (!apply || slot < 0 || !previous.scene.parent) {
						next.dispose();
						if (this.releases.delete(release)) release();
						continue;
					}
					// Slots are allocated lazily by placement index, so the first
					// hover may have left unallocated slots before it.
					this.outlines.forEach(outline => outline.release(model.root));
					previous.scene.parent.add(next.scene);
					previous.scene.removeFromParent();
					this.instances[slot] = model.instance = next;
					previous.dispose();
					this.releases.delete(model.release);
					model.release();
					model.release = release;
					model.level = result.level;
					this.roomRevision++;
				}
				if (apply) for (const light of this.lights) light.shadow.needsUpdate = true;
				if (this.refining === registration) this.refining = undefined;
			};
			if (valid() && results.some(Boolean)) this.swapGeometry = commit;
			else commit();
			if (!this.dead && this.binding && !this.frozen) {
				this.dirty = true;
				this.invalidate();
			}
		});
	}

	get diagnostics() {
		return {
			levels: this.models.map(m => this.configuration.elements[m.index].element.id + ' ' + m.level),
			shadows: this.lights.filter(light => light.castShadow).length
		};
	}

	private async load() {
		const config = this.registration.read(),
			env = config.environment;
		const world = (this.world = acquireWorld(env, this.assets, this.environments, undefined, false, !!this.registration.preview)).value;
		const jobs: Promise<unknown>[] = [this.registration.preview ? world.loaded : world.refineSurface()];
		for (const [index, placement] of config.elements.entries()) {
			if (!placement.element.geometry) continue;
			const geometry = placement.element.geometry;
			// Shared models already have live geometry. Borrow the lighter card mesh
			// for new objects when available, then refine after the first real frame.
			const usePreview = !!this.registration.preview ||
				(!!this.journeySharedIds && !!geometry.preview && !this.journeySharedIds.has(placement.element.id));
			const resource = heroResource(geometry, usePreview);
			const preview = usePreview && resource.url !== heroResource(geometry).url;
			const lease = this.assets.acquire(resource);
			this.releases.add(lease.release);
			jobs.push(
				lease.createInstance().then((instance) => {
					if (this.cancelled) {
						instance.dispose();
						return;
					}
					const settings = placement.element.model;
					this.prepareModel(instance, index);
					this.instances.push(instance);
					const root = new THREE.Group();
					// The hero places the raw asset. Detail LODs have an additional authored
					// rotation BELOW the animated root (prepareSpatialElementFrame).
					// Cancel it on the table, but transfer the same local axes both ways.
					let handoff = root;
					if (settings?.rotation) {
						const { x = 0, y = 0, z = 0 } = settings.rotation;
						const pose = new THREE.Group();
						pose.rotation.set(x, y, z);
						pose.add(instance.scene);
						handoff = new THREE.Group();
						handoff.quaternion.copy(pose.quaternion).invert();
						handoff.add(pose);
						root.add(handoff);
					} else root.add(instance.scene);
					const bounds = new THREE.Box3().setFromObject(root);
					const model: HeroModel = {
						root,
						handoff,
						index,
						instance,
						release: lease.release,
						level: preview ? 'preview' : geometry.heroLod === 'auto' || geometry.heroLod === 'low' ? 'low' : 'high',
						bounds,
						projected: new THREE.Box3()
					};
					model.contact = createContact(
						world.shadowTexture,
						world.wideShadows,
						placement,
						bounds,
						this.owned,
						world.shadowAtlas
					);
					if (model.contact) {
						model.contact.traverse((node) => node.layers.enable(30));
						this.scene.add(model.contact);
					}
					if (placement.taskLight) {
						model.fixture = new TaskLight(placement.taskLight);
						this.owned.push(model.fixture);
						this.scene.add(model.fixture);
					}
					this.models.push(model);
					this.scene.add(root);
				})
			);
		}
		await Promise.all(jobs);
		if (!this.cancelled) {
			if (!this.preloadSharedIds) world.mount(this.scene, this.isDark());
			this.ready = true;
			this.dirty = true;
			if (!this.preloadSharedIds) this.invalidate();
		}
	}
	get contentTop() {
		return this.binding?.frame().contentTop ?? 0;
	}
	get canvas() {
		return this.registration.canvas;
	}
	/** Read the real pick before the anchor's async route import loses the pointer. */
	heroPick(index: number) {
		const item = this.configuration.elements[index];
		const model = this.models.find(model => model.index === index);
		if (!item || !model) return;
		const point = this.clicked?.index === index ? this.clicked : undefined;
		const rect = this.canvas.getBoundingClientRect();
		const centre = model.projected.getCenter(new THREE.Vector3());
		return { id: item.element.id, index, origin: new THREE.Vector2(
			point ? (point.x - rect.left) / rect.width : (1 + centre.x) / 2,
			point ? (point.y - rect.top) / rect.height : (1 - centre.y) / 2
		).clampScalar(0, 1) };
	}

	journeyView() {
		if (!this.ready || this.cancelled || !this.binding || !this.target || !this.world || this.entrance) return;
		const world = this.world.value;
		return {
			camera: this.camera, scene: this.scene, target: this.target, registration: this.binding,
			exposure: world.lighting.exposure, lights: world.lights, roomRevision: this.roomRevision,
			models: this.models.map(({ root, contact, index }) => {
				const item = this.configuration.elements[index];
				return { root, contact, index, id: item.element.id, placement: item.placementId };
			}),
			draw: (renderer: THREE.WebGPURenderer) => {
				world.mount(this.scene, this.isDark());
				world.invalidateShadows();
				this.drawScene(renderer, this.lookAtPoint, false);
				world.invalidateShadows();
				this.dirty = true;
			}
		};
	}
	private readonly lookAtPoint = new THREE.Vector3();

	getEndpoint(id: string) {
		if (!this.ready || this.dead || this.entrance || this.registration.frame().progress >= 0.4)
			return;
		return this.matchingModel(id);
	}

	private matchingModel(id: string) {
		const items = this.binding?.read().elements ?? this.configuration.elements;
		const matches = ({ index }: HeroModel) =>
			items[index].element.id === id && resolveHeroLink(items[index])?.detail;
		return (
			this.models.find((model) => model.index === this.activated && matches(model)) ??
			this.models.find(matches)
		);
	}

	private lastBottom = 0;
	flightSource(id: string, returningFromOverview = false): FlightSource | undefined {
		const { environment, elements } = this.configuration;
		const model = this.matchingModel(id);
		if (!model || this.dead || !this.ready || this.binding?.frame().reducedMotion) return;
		const item = elements[model.index];
		const element = item.element;
		if (!compatibleWorld(environment, item, element)) return;
		const pair = resolveSpatialElementGeometry(element.geometry!);
		const bounds = pair.bounds
			? new THREE.Box3(new THREE.Vector3(...pair.bounds.min), new THREE.Vector3(...pair.bounds.max))
			: model.bounds;
		const detail = new DetailEnvironment(
			acquireWorld(environment, this.assets, this.environments),
			element.environmentOptions ?? {},
			id,
			element.model ?? {},
			bounds,
			() => this.invalidate(),
			this.isDark
		);
		if (this.binding)
			this.lastBottom =
				this.binding.canvas.closest('[data-spatial-hero]')?.getBoundingClientRect().bottom ??
				innerHeight;
		const siblings: THREE.Object3D[] = [];
		for (const m of this.models)
			if (m !== model) {
				siblings.push(m.root);
				if (m.contact) siblings.push(m.contact);
				if (m.fixture) siblings.push(m.fixture);
			}
		// Borrow the already uploaded static geometry on the trip back. The
		// destination must be able to hide its own root while measuring it.
		const returnModel = returningFromOverview && model.level === 'low'
			? model.handoff.clone(true) : undefined;
		if (returnModel) returnModel.visible = true;
		return { item, detail, siblings, drawsHigh: model.level === 'high', returnModel, heroSupport: this.support, bottom: this.lastBottom, valid: () => !this.dead };
	}

	/** Fit the first leg from the authored shared frame. No DOM, asset clone or GLB decode. */
	detailProjection(id: string, fit: LayoutRect) {
		const model = this.getEndpoint(id);
		if (!model) return;
		const { element } = this.registration.read().elements[model.index];
		if (!element.geometry) return;
		const pair = resolveSpatialElementGeometry(element.geometry);
		pair.bounds ??= { min: model.bounds.min.toArray(), max: model.bounds.max.toArray() };
		const root = new THREE.Group();
		const bounds = prepareSpatialElementFrame(root, new THREE.Group(), pair, element.model ?? {});
		const target = createStagedDetailGeometry(
			bounds,
			root.matrix,
			element.camera ?? {},
			{ width: innerWidth, height: innerHeight },
			fit
		);
		return captureSpatialElementProjection(target.model, target.camera);
	}

	private projection(model: HeroModel) {
		const projection = captureSpatialElementProjection(model.handoff, this.camera);
		// The full canvas can be cropped vertically by the sticky header.
		const rect = this.registration.canvas.getBoundingClientRect();
		projection.clip.premultiply(
			new THREE.Matrix4().set(
				rect.width / innerWidth,
				0,
				0,
				(2 * rect.left + rect.width) / innerWidth - 1,
				0,
				rect.height / innerHeight,
				0,
				1 - (2 * rect.top + rect.height) / innerHeight,
				0,
				0,
				1,
				0,
				0,
				0,
				0,
				1
			)
		);
		projection.environmentIntensity = this.scene.environmentIntensity;
		return projection;
	}

	cancelHighlight() {
		this.highlight?.cancel();
	}

	private hold(model: HeroModel) {
		this.stopFade();
		this.highlight?.cancel();
		this.focused = undefined;
		this.held = model;
		for (const light of this.lights) light.shadow.needsUpdate = true;
		if (model.contact) model.contact.visible = false;
		if (model.fixture) model.fixture.visible = false;
		this.leave();
		this.dirty = true;
	}

	capture(id: string, renderer: THREE.WebGPURenderer) {
		const model = this.getEndpoint(id);
		if (!model || this.held) return;
		const projection = this.projection(model);
		this.hold(model);
		const environment = this.environments.pinTexture(this.scene.environment);
		this.instances = this.instances.filter((instance) => instance !== model.instance);
		const capture = new SpatialGeometryCapture(model.handoff, projection, {
			environment: this.scene.environment,
			environmentIntensity: this.scene.environmentIntensity,
			lights: this.lights,
			release: () => {
				environment?.release();
				if (this.dead) model.instance.dispose();
				else {
					this.instances.push(model.instance);
					model.handoff.matrixAutoUpdate = true;
					model.handoff.updateMatrix();
					if (model.handoff === model.root) this.scene.add(model.root);
					else model.root.add(model.handoff);
					this.reveal();
				}
			}
		});
		// The live camera owns the complete table from the first paint. Only
		// the legacy geometry handoff needs a separate empty-table snapshot.
		try {
			const { environment, elements } = this.configuration;
			const item = elements[model.index];
			if (
				this.registration.frame().reducedMotion ||
				!compatibleWorld(environment, item, item.element)
			)
				this.render(renderer);
			return capture;
		} catch (error) {
			capture.dispose();
			throw error;
		}
	}

	prepareDestination(id: string, renderer: THREE.WebGPURenderer, live = false) {
		const model = this.getEndpoint(id);
		if (!model) return;
		this.hold(model);
		model.root.visible = false;
		this.render(renderer, 1, live);
		return this.projection(model);
	}

	reveal() {
		if (!this.held) return;
		this.held.root.visible = true;
		for (const light of this.lights) light.shadow.needsUpdate = true;
		if (this.held.contact) this.held.contact.visible = true;
		this.held = undefined;
		this.dirty = true;
		this.invalidate();
	}

	// The HTML poster has no model links. Bind the live links once the
	// component has mounted them, including when restoring a parked scene.
	private readonly syncLinks = () => {
		if (!this.binding || this.dead) return;
		const parent = this.binding.canvas.parentElement;
		for (const model of this.models) {
			model.anchor = parent?.querySelector<HTMLAnchorElement>(
				`[data-hero-link="${model.index}"]`
			) ?? undefined;
		}
		this.updateModelAnchors(true, this.binding.frame().progress);
	};

	private updateModelAnchors(changed: boolean, progress: number) {
		// Bounds are local to the placement. Camera motion never invalidates
		// every descendant of every product and the entire room.
		const view = new THREE.Matrix4().multiplyMatrices(
			this.camera.projectionMatrix,
			this.camera.matrixWorldInverse
		);
		const transform = new THREE.Matrix4();
		const surfaces = this.registration.surfaces;
		if (surfaces?.entries.size && changed) {
			const { width, height } = this.registration.frame();
			for (const binding of surfaces.entries.values()) {
				if (binding.options.projection === 'backdrop') continue;
				const placement = binding.options.placementId;
				const root = placement === undefined ? this.scene : this.models.find(({ index }) =>
					this.configuration.elements[index].placementId === placement)?.root;
				this.surfaces.project(binding, root, view, width, this.portal?.height ?? height, this.portal);
			}
		}
		for (const model of this.models) {
			if (model === this.held) continue;
			const { min, max } = model.projected
				.copy(model.bounds)
				.applyMatrix4(transform.multiplyMatrices(view, model.root.matrix));
			if (model.anchor && changed && progress < 0.4) {
				model.anchor.style.left = `${50 + 25 * (min.x + max.x)}%`;
				model.anchor.style.top = `${50 - 50 * max.y}%`;
			}
		}
	}

	render(renderer: THREE.WebGPURenderer, cardResponse = 1, projectionOnly = false) {
		if (this.dead || !this.ready || !this.binding) return;
		const flightFrame = this.entrance?.flight.sample();
		if (this.entrance && !flightFrame) {
			const { flight, destination } = this.entrance;
			this.entrance = undefined;
			this.unbind();
			flight.close();
			this.frozen = false;
			this.bind(destination);
			if (!destination.preview) {
				this.refineAfterArrival();
				void this.world?.value.refineSurface().then(() => {
					if (this.dead) return;
					this.dirty = true;
					this.invalidate();
				});
			}
			this.size = '';
			this.dirty = true;
		} else if (flightFrame) this.invalidate();
		const frame = flightFrame ?? this.registration.frame(),
			config = this.registration.read();
		// The transferred scene owns both endpoints. Fade the submitted pose
		// on the same clock as its lens and never replay it on the new page.
		const previewWeight = frame.previewWeight ?? Number(!!this.registration.preview);
		const sourceWeight = !flightFrame ? 1 : this.registration.preview ? previewWeight : 1 - previewWeight;
		const manualWeight = sourceWeight * (1 - THREE.MathUtils.smoothstep(frame.progress, 0, 1));
		if (frame.progress >= 1 && !flightFrame) this.orbit.reset();
		// Keep the input pose independent of the scroll camera. The weight is
		// reversible, so crossing the interaction threshold cannot reset the pose.
		const weight = frame.reducedMotion
			? 0
			: sourceWeight * (1 - THREE.MathUtils.smoothstep(frame.progress, 0.05, 0.6));
		if (frame.progress >= 0.4 && (this.pendingPointer || this.hovered !== undefined)) this.leave();
		if (!this.held && !this.frozen) {
			const now = performance.now();
			if (!this.binding.preview && this.previousBottom !== frame.contentTop) {
				this.previousBottom = frame.contentTop;
				if (this.cursor && !this.controls?.active && !this.orbit.zoomed && !frame.reducedMotion) {
					const { x, y } = this.cursor;
					const canvas = this.binding.canvas;
					if (frame.progress < 0.6 && y < (frame.contentTop ?? 0) && document.elementFromPoint(x, y) === canvas) {
						const bounds = canvas.getBoundingClientRect();
						this.trackHero(2 * (x - bounds.left) / frame.width - 1, 1 - 2 * (y - bounds.top) / frame.height);
					} else if (this.trackingHero) this.leave();
				}
			}
			if (frame.reducedMotion) this.aim.set(0, 0);
			if (frame.reducedMotion || this.binding.preview) this.tiltAim.set(0, 0);
			this.controls?.advance(now, frame.reducedMotion);
			this.cardDrag?.advance(now, frame.reducedMotion);
			if (this.orbit.step(now, frame.reducedMotion)) this.invalidate();
			const dt = Math.min(32, now - this.lastMotion);
			this.lastMotion = now;
			if (frame.reducedMotion || (this.motion.distanceToSquared(this.aim) < 0.0001 &&
				this.tiltMotion.distanceToSquared(this.tiltAim) < 0.0001)) {
				this.motion.copy(this.aim);
				this.tiltMotion.copy(this.tiltAim);
			} else {
				const card = !!this.previewPointer.lengthSq() && !!this.binding.preview?.hitArea.matches('.ps-card');
				const speed = this.trackingHero ? this.heroSpeed.response(now) : cardResponse;
				const blend = this.entry.blend(now, dt, speed, this.trackingHero || card);
				this.motion.lerp(this.aim, blend);
				this.tiltMotion.lerp(this.tiltAim, blend);
				this.invalidate();
			}
		}
		const { width } = frame;
		const height = this.portal?.height ?? frame.height;
		if (!width || !height) return;
		const portraitMix = frame.portraitMix ?? Number(width / height < 1);
		const portrait = portraitMix === 1;
		const cameraProgress =
			!frame.reducedMotion && !portrait && config.compactCamera ? frame.progress : 0;
		const offsetX = this.motion.x * weight,
			offsetY = this.motion.y * weight;
		const dark = this.detachedDark ?? this.isDark();
		const { yaw, pitch, distance: dolly, x, y } = this.orbit.pose;
		const manualKey = this.orbit.adjusted ? `/${manualWeight}/${yaw}/${pitch}/${dolly}/${x}/${y}` : '';
		const surfaces = this.registration.surfaces;
		const surfaceKey = surfaces?.entries.size ? `/${surfaces.revision}/${this.portal?.t ?? ''}` : '';
		const key = `${previewWeight}/${portraitMix}/${frame.shift}/${frame.viewScale}/${dark}/${width}/${height}/${cameraProgress}/${offsetX}/${offsetY}/${this.tiltMotion.x}/${this.tiltMotion.y}${manualKey}${surfaceKey}`;
		const time = performance.now();
		this.highlight?.tick(frame, time);
		const changed = this.dirty || key !== this.lastFrame;
		if (!changed && !this.pendingPointer) return;
		// An outline repaint does not change the cached background.
		if (this.lastFrame !== key) {
			this.roomRevision++;
			if (this.geometryFade && !this.revealGeometry)
				this.stopFade();
		}
		this.lastFrame = key;
		// Projecting a pre-rendered destination does not paint its live canvas.
		this.dirty = projectionOnly;
		const a = config.camera,
			b = config.portraitCamera ?? a;
		const lerp = (x: number, y: number) => THREE.MathUtils.lerp(x, y, portraitMix);
		const vector = (key: 'position' | 'target'): [number, number, number] => [
			lerp(a[key][0], b[key][0]),
			lerp(a[key][1], b[key][1]),
			lerp(a[key][2], b[key][2])
		];
		const pose = portrait
			? b
			: !portraitMix
				? a
				: {
						position: vector('position'),
						target: vector('target'),
						fov: lerp(a.fov ?? 36, b.fov ?? 36),
						parallax: lerp(a.parallax ?? 1, b.parallax ?? 1),
						sensorParallax: lerp(a.sensorParallax ?? a.parallax ?? 1, b.sensorParallax ?? b.parallax ?? 1),
						minAspect: lerp(a.minAspect ?? 0, b.minAspect ?? 0)
					};
		const end = !frame.reducedMotion && !portrait ? (config.compactCamera ?? pose) : pose;
		this.camera.position
			.fromArray(pose.position)
			.lerp(new THREE.Vector3().fromArray(end.position), frame.progress);
		const look = new THREE.Vector3()
			.fromArray(pose.target)
			.lerp(new THREE.Vector3().fromArray(end.target), frame.progress);
		// Choose the backend before RoomFocus copies the lens and adds its
		// guard band. Three otherwise rebuilds that projection on the first
		// WebGPU draw only, giving the room a different crop until first hover.
		this.camera.coordinateSystem = renderer.coordinateSystem;
		this.camera.fov = pose.fov ?? 36;
		this.camera.aspect = width / height;
		const distance = this.camera.position.distanceTo(look);
		// A 1 mm near plane loses most of the depth precision at tabletop distance.
		// Scale with the shot, keeping close-up scenes and the distant panorama in range.
		this.camera.near = THREE.MathUtils.clamp(distance * 0.04, 0.001, 0.05);
		const viewScale = frame.viewScale ?? 1;
		const fit = Math.max(1 / viewScale, (pose.minAspect ?? 0) / this.camera.aspect);
		if (fit !== 1) {
			const half = THREE.MathUtils.degToRad(this.camera.fov / 2);
			this.camera.fov = THREE.MathUtils.radToDeg(
				2 * Math.atan(Math.tan(half) * fit)
			);
		}
		this.lookAtPoint.copy(look);
		this.camera.lookAt(look);
		const baseGain = pose.parallax ?? 1;
		const gain = THREE.MathUtils.lerp(baseGain, config.camera.previewParallax ?? baseGain, previewWeight);
		const tiltGain = pose.sensorParallax ?? baseGain;
		const extraTilt = (tiltGain - baseGain) * weight * (1 - previewWeight);
		// Ease the card distance back to the authored pose, including reverse flights.
		const travel =
			config.environment.groundProjection || config.environment.panoramaProjection ? 0.012 : 0.045;
		const radius = distance * previewDistance(config.camera, previewWeight, travel * baseGain);
		const shift = (frame.shift ?? 0) + previewWeight * (config.camera.previewShift ?? 0);
		// Only small, passive pointer/tilt offsets reuse the room at the base
		// pose. Manual orbits, zoom and flights retain a live camera throughout.
		// Decide from the whole input range, so moving to an edge cannot
		// switch capture modes mid-gesture on a custom, high-gain camera.
		const anchored = !this.portal && this.world?.value.focus && !flightFrame && !this.orbit.adjusted &&
			this.camera.fov >= 32 && Math.max(Math.abs(gain), Math.abs(tiltGain)) * 2.6 <= 3.2;
		if (anchored) {
			this.roomCamera.copy(this.camera);
			this.orbit.apply(this.roomCamera, look, radius, manualWeight, 0, 0, shift);
		}
		this.orbit.apply(this.camera, look, radius, manualWeight,
			(offsetX * gain + this.tiltMotion.x * extraTilt) * 0.026, (offsetY * gain + this.tiltMotion.y * extraTilt) * 0.014, shift);
		if (this.portal) {
			this.portal.sample(this.camera);
			this.canvas.closest<HTMLElement>('[data-spatial-hero]')?.style.setProperty('--portal-height', height + 'px');
		}
		// Camera-only portrait changes do not move shadow casters.
		const placementMix =
			portraitMix && config.elements.some((item) => item.portrait) ? portraitMix : 0;
		if (this.shadowPortrait !== placementMix) {
			this.shadowPortrait = placementMix;
			for (const model of this.models) {
				const { root, index, contact } = model;
				const placement = config.elements[index];
				const placed = (vertical: boolean) => {
					const p = vertical ? { ...placement, ...placement.portrait } : placement;
					applyPose(root, p);
					if (placement.restOnSurface)
						root.position.y +=
							(p.position?.[1] ?? 0) - new THREE.Box3().setFromObject(root, true).min.y;
					if (contact) placeContact(contact, placement, p);
					const snapshot = (node: THREE.Object3D) => ({
						position: node.position.clone(),
						rotation: node.quaternion.clone(),
						scale: node.scale.clone()
					});
					return { root: snapshot(root), contact: contact && snapshot(contact) };
				};
				const poses = (model.poses ??= [
					placed(false),
					placement.portrait ? placed(true) : undefined
				]);
				const blend = (node: THREE.Object3D, from: ModelPose, to = from) => {
					node.position.lerpVectors(from.position, to.position, portraitMix);
					node.scale.lerpVectors(from.scale, to.scale, portraitMix);
					node.quaternion.slerpQuaternions(from.rotation, to.rotation, portraitMix);
				};
				blend(root, poses[0].root, poses[1]?.root);
				// Project links and touch hulls before the renderer updates scene matrices.
				root.updateMatrix();
				if (contact && poses[0].contact) blend(contact, poses[0].contact, poses[1]?.contact);
			}
			for (const light of this.lights) light.shadow.needsUpdate = true;
		}
		this.world?.value.mount(this.scene, dark);
		if (config.environment.fit) this.world?.value.fitCamera(this.camera, look, radius);
		for (const model of this.models)
			model.fixture?.follow(model.root.matrix, model !== this.held && this.world!.value.lighting.taskLights);
		// Cards use the entire link for hit testing. The renderer already updates scene matrices.
		if (!this.registration.preview) this.updateModelAnchors(changed, frame.progress);
		// A live return only needs the measured lens. Reveal will draw the complete scene.
		if (projectionOnly) return;
		if (this.pendingPointer) {
			const index = this.pick(this.pendingPointer);
			this.pendingPointer = undefined;
			if (index === this.hovered && !changed) return;
			this.hover(index);
		}
		const auto = renderer.autoClear,
			exposure = renderer.toneMappingExposure,
			shadows = renderer.shadowMap.enabled,
			shadowType = renderer.shadowMap.type,
			output = renderer.getOutputRenderTarget();
		// A resumed scene may synchronise its DOM links on the next microtask.
		const projection = this.portal && this.camera.projectionMatrix.clone();
		try {
			this.portal?.alignBezel(this.camera);
			withRendererState(renderer, () => {
				renderer.setCanvasTarget(this.target!);
				renderer.setRenderTarget(null);
				renderer.setOutputRenderTarget(null);
				// Quantize only backing storage. The lens always follows the true CSS aspect.
				const preview = !!this.registration.preview && !frame.flight;
				// Keep the GPU allocation stable as the CSS height opens up. The
				// physical lens and the DOM both project into the changing CSS box.
				const bufferHeight = this.portal ? frame.height : height;
				// Only the surrounding room needs a moving GPU buffer. The
				// artwork and text keep their full CSS resolution throughout.
				// Mouse and orientation samples can arrive continuously. Keep their
				// sampling density stable, even if the device never comes to rest.
				const compact = frame.flight || flightFrame || frame.progress >= 0.4;
				const ratio = heroPixelRatio(width * bufferHeight, compact ? 1 : config.camera.renderScale, preview, !!this.portal);
				const step = preview ? 16 : 1;
				const pixels = (v: number) => Math.max(step, Math.round((v * ratio) / step) * step);
				const buffer = this.entrance?.flight.buffer;
				const w = buffer?.width ?? (preview ? pixels(width) : width);
				const h = buffer?.height ?? (preview ? pixels(height) : bufferHeight);
				const size = w + '/' + h + '/' + ratio;
				if (size !== this.size) {
					renderer.setPixelRatio(preview || buffer ? 1 : ratio);
					renderer.setSize(w, h, false);
					this.size = size;
				}
				renderer.setViewport(0, 0, w, h);
				renderer.setScissorTest(false);
				renderer.autoClear = true;
				renderer.setClearColor(0x302a22, 1);
				renderer.toneMappingExposure = this.world!.value.lighting.exposure;
				renderer.shadowMap.enabled = true;
				if (this.world?.value.wideShadows) renderer.shadowMap.type = THREE.PCFShadowMap;
				if (this.swapGeometry && !this.held && !this.frozen && !preview && !flightFrame) {
					if (!frame.reducedMotion && frame.progress < 0.4) {
						this.stopFade();
						const fade = this.geometryFade = new HeroGeometryFade(this.canvas);
						withRendererState(renderer, () => {
							renderer.setCanvasTarget(fade.target);
							renderer.setPixelRatio(ratio);
							renderer.setSize(w, h, false);
							renderer.setViewport(0, 0, w, h);
							this.drawScene(renderer, look, false, anchored ? this.roomCamera : undefined);
						});
						this.revealGeometry = true;
					}
					this.swapGeometry();
					this.swapGeometry = undefined;
				}
				this.drawScene(renderer, look, preview, anchored ? this.roomCamera : undefined);
				this.highlighted = 0;
				if (frame.flight || this.held || frame.progress >= .4) this.interactionInk.reset();
				else if (this.interactionInk.update(this.pressed ?? this.hovered ?? this.focused, time, frame.reducedMotion)) {
					this.dirty = true;
					this.invalidate();
				}
				if (
					!frame.flight &&
					!this.registration.preview &&
					this.theme &&
					!this.held &&
					frame.progress < 0.4
				) {
					const clip = { left: 0, top: 0, width, height };
					// Keep the scan on the remaining products. Draw the direct
					// interaction last, even if projected bounds overlap.
					const active = this.interactionInk.id === undefined ? undefined
						: this.models.find(model => model.index === this.interactionInk.id);
					for (let i = 0; i <= this.models.length; i++) {
						const selected = i === this.models.length;
						const model = selected ? active : this.models[i];
						if (!model || (!selected && model === active)) continue;
						const light = selected
							? undefined
							: this.highlight?.sample(model.index, time, frame.progress);
						if (!selected && !light) continue;
						const { min, max } = model.projected;
						const bounds = {
							left: ((min.x + 1) * width) / 2,
							top: ((1 - max.y) * height) / 2,
							width: ((max.x - min.x) * width) / 2,
							height: ((max.y - min.y) * height) / 2
						};
						if (bounds.width <= 0 || bounds.height <= 0) continue;
						// A six-model scan can overlap on every model. Reusing an active
						// crop would force its silhouette to be rendered again each frame.
						// Keep the pool bounded for larger collections.
						const slot = config.highlight ? model.index % 6 : 0;
						const outline = (this.outlines[slot] ??= new CatalogModelOutline());
						const occluders = this.support === 1 ? [...this.solids] : [];
						for (const other of this.models) {
							if (
								other !== model &&
								other.projected.min.x <= max.x &&
								other.projected.max.x >= min.x &&
								other.projected.min.y <= max.y &&
								other.projected.max.y >= min.y
							)
								occluders.push(other.root);
						}
						const theme = this.theme;
						renderer.autoClear = false;
						outline.render(
							renderer,
							this.camera,
							model.root,
							bounds,
							clip,
							light?.opacity ?? this.interactionInk.value,
							theme,
							undefined,
							{ width, height, occluders, phase: light?.phase, pressed: this.pressed === model.index }
						);
						if (light) this.highlighted++;
					}
				}
				this.renderPasses++;
			});
		} finally {
			if (projection) {
				this.camera.projectionMatrix.copy(projection);
				this.camera.projectionMatrixInverse.copy(projection).invert();
			}
			renderer.autoClear = auto;
			renderer.toneMappingExposure = exposure;
			renderer.shadowMap.enabled = shadows;
			renderer.shadowMap.type = shadowType;
			renderer.setOutputRenderTarget(output);
		}
		if (!this.portal && !flightFrame) {
			this.registration.onReady(true, this.syncLinks);
			if (this.revealGeometry) {
				this.revealGeometry = false;
				const fade = this.geometryFade;
				fade?.reveal(renderer, () => {
					if (this.geometryFade === fade) this.stopFade();
				});
			}
			if (!this.registration.preview && !this.preloadSharedIds && !this.frozen && !this.refining &&
				(this.journeySharedIds || config.elements.some(item => item.element.geometry?.heroLod === 'auto')))
				this.refineAfterArrival();
			this.scheduleFlightWarmup(renderer);
		}
	}

	// The dissolve uses a single-sample, half-float target instead of the
	// multisampled hero canvas. Compile that variant during idle time on heavy
	// assembly heroes. Never mount a second scene or prefetch the detail GLB.
	private scheduleFlightWarmup(renderer: THREE.WebGPURenderer) {
		if (this.warmedFlight || this.warmup !== undefined || !window.requestIdleCallback ||
			this.registration.preview || this.models.length < 2 || this.registration.frame().reducedMotion ||
			!this.configuration.elements.some(item => item.element.geometry?.heroLod === 'low')) return;
		this.warmup = window.requestIdleCallback(() => {
			this.warmup = undefined;
			if (this.dead || this.held || this.frozen || !this.binding || !this.presented ||
				this.entrance || document.hidden || !renderer.initialized) return;
			this.warmedFlight = true;
			const target = new THREE.RenderTarget(1, 1, { type: THREE.HalfFloatType });
			const shadows = renderer.shadowMap.enabled;
			const type = renderer.shadowMap.type;
			try {
				const pending = withRendererState(renderer, () => {
					renderer.setRenderTarget(target);
					renderer.shadowMap.enabled = true;
					if (this.world?.value.wideShadows) renderer.shadowMap.type = THREE.PCFShadowMap;
					return renderer.compileAsync(this.scene, this.camera);
				});
				void pending.catch(() => {}).finally(() => target.dispose());
			} catch {
				target.dispose();
			} finally {
				renderer.shadowMap.enabled = shadows;
				renderer.shadowMap.type = type;
			}
		});
	}
	private drawScene(renderer: THREE.WebGPURenderer, focus: THREE.Vector3, preview: boolean, anchor?: THREE.PerspectiveCamera) {
		const world = this.world!.value;
		const eye = this.camera;
		const { support } = environmentVisibility(world.env, { softBackgroundBelow: true },
			eye.position, focus, 0, true);
		this.support = support;
		world.focus?.render(renderer, eye, underViewSoftness(eye.position, focus),
			world.env.surface?.kind === 'floor' ? support : 1, preview, support === 1 ? anchor : undefined);
		if (support === 1) {
			renderer.render(this.scene, eye);
			return;
		}
		const background = this.scene.background, node = this.scene.backgroundNode;
		try {
			if (support > 0 || world.focus || world.groundRoom) {
				renderer.autoClear = false;
				renderer.clear();
				drawSupport(renderer, world, this.scene, eye, support,
					() => this.blend ??= new EnvironmentBlend());
				renderer.clearDepth();
				this.scene.background = null;
				this.scene.backgroundNode = null;
			}
			world.support.visible = false;
			for (const { contact } of this.models) if (contact) contact.visible = false;
			renderer.render(this.scene, eye);
		} finally {
			world.support.visible = true;
			for (const model of this.models) if (model.contact) model.contact.visible = model !== this.held;
			this.scene.background = background;
			this.scene.backgroundNode = node;
			renderer.autoClear = true;
		}
	}
	private point(event: MouseEvent) {
		const { width, height } = this.registration.frame();
		return new THREE.Vector2((event.offsetX / width) * 2 - 1, 1 - (event.offsetY / height) * 2);
	}
	private pick(point: THREE.Vector2) {
		// Resolve depth before testing eligibility. A solid prop can hide a link.
		const index = this.hitModel(point);
		return index !== undefined && resolveHeroLink(this.registration.read().elements[index])
			? index : undefined;
	}

	private hitModel(point: THREE.Vector2) {
		if (!this.ready || this.held || this.registration.frame().progress >= 0.4) return;
		this.raycaster.setFromCamera(point, this.camera);
		const candidates = this.models.filter(
			({ projected: { min, max } }) =>
				point.x >= min.x && point.x <= max.x && point.y >= min.y && point.y <= max.y
		);
		// With one candidate the hit area is exactly its projected hull. Only
		// overlapping products need a per-triangle raycast to resolve depth.
		if (candidates.length === 1) {
			const [model] = candidates;
			return insideHeroHull(model.root, this.camera, point) ? model.index : undefined;
		}
		const hits = this.raycaster.intersectObjects(
			candidates.map((model) => model.root),
			true
		);
		let object: THREE.Object3D | undefined = hits[0]?.object;
		while (object) {
			const model = this.models.find((model) => model.root === object);
			if (model) return model.index;
			object = object.parent ?? undefined;
		}
		// A directly visible product wins over a different product's empty space.
		return candidates
			.sort((a, b) => a.projected.min.z - b.projected.min.z)
			.find((model) => insideHeroHull(model.root, this.camera, point))?.index;
	}
	private rememberCursor = (event: PointerEvent) => {
		if (event.pointerType !== 'mouse') {
			this.cursor = undefined;
			return;
		}
		this.cursor = { x: event.clientX, y: event.clientY };
		this.heroSpeed.move(event.clientX, event.clientY, event.timeStamp);
	};
	private forgetCursor = () => {
		this.cursor = undefined;
		this.heroSpeed.reset();
		this.leave();
	};
	private trackHero(x: number, y: number) {
		this.entry.update(1, performance.now());
		this.trackingHero = true;
		this.tiltAim.set(0, 0);
		this.aim.set(x, y).clampScalar(-1, 1).multiplyScalar(2.1);
	}
	private enterCanvas = (event: PointerEvent) => {
		// During a fast reveal the compact header button can still own the
		// hit test on the last scroll frame. Once it yields to the canvas,
		// pointerenter arrives without a matching pointermove.
		if (!this.cursor || event.pointerType !== 'mouse' || this.held || this.frozen ||
			this.controls?.active || this.orbit.zoomed) return;
		const frame = this.registration.frame();
		if (frame.reducedMotion || frame.progress >= 0.6) return;
		const point = this.point(event);
		this.trackHero(point.x, point.y);
		this.invalidate();
	};
	// DOM controls own activation and hover. Only passive camera motion is shared.
	private moveOnSurface = (event: PointerEvent) => {
		if (event.target === this.canvas || event.pointerType !== 'mouse' || this.held || this.frozen ||
			this.controls?.active || this.orbit.zoomed || !(event.target instanceof Element) ||
			!event.target.closest('[data-spatial-surface]')) return;
		const { reducedMotion, progress, width, height } = this.registration.frame();
		if (reducedMotion || progress >= 0.4) return;
		const rect = this.canvas.getBoundingClientRect();
		this.trackHero(2 * (event.clientX - rect.left) / width - 1, 1 - 2 * (event.clientY - rect.top) / height);
		this.invalidate();
	};
	private move = (event: PointerEvent) => {
		if (
			this.pointer &&
			Math.hypot(event.clientX - this.pointer.x, event.clientY - this.pointer.y) > 8
		)
			this.moved = true;
		const frame = this.registration.frame();
		if (this.held || this.frozen || this.controls?.active || event.pointerType === 'touch' || frame.progress >= 0.4) return;
		this.pendingPointer = this.point(event);
		if (!frame.reducedMotion && !this.orbit.zoomed)
			this.trackHero(this.pendingPointer.x, this.pendingPointer.y);
		this.invalidate();
	};
	private hover(index?: number) {
		if (this.hovered === index) return;
		this.hovered = index;
		this.registration.onHover(index);
		this.registration.canvas.style.cursor = index === undefined ? '' : 'pointer';
	}
	private leave = () => {
		this.trackingHero = false;
		this.entry.update(0, 0);
		this.pendingPointer = undefined;
		// Freeze the last submitted pose, even midway through damping.
		this.aim.copy(this.motion);
		this.tiltAim.copy(this.tiltMotion);
		if (this.hovered !== undefined) {
			this.hover();
			this.dirty = true;
			this.invalidate();
		}
	};
	private down = (event: PointerEvent) => {
		this.pointer = {
			x: event.clientX,
			y: event.clientY,
			scroll: window.scrollY,
			id: event.pointerId
		};
		this.moved = false;
	};
	private cancel = () => {
		this.pointer = undefined;
		this.moved = true;
	};
	private click = (event: MouseEvent) => {
		if (this.frozen || !this.pointer || this.moved || Math.abs(window.scrollY - this.pointer.scroll) > 8) return;
		this.pointer = undefined;
		const index = this.pick(this.point(event));
		if (index === undefined) return;
		// Dispatch a native anchor activation: SvelteKit, modifier keys and history keep their normal semantics.
		const link = this.registration.canvas.parentElement?.querySelector<HTMLAnchorElement>(
			`[data-hero-link="${index}"]`
		);
		if (link?.hasAttribute('data-hero-custom')) {
			this.clicked = { index, x: event.clientX, y: event.clientY };
			queueMicrotask(() => { this.clicked = undefined; });
		}
		link?.dispatchEvent(
			new MouseEvent('click', {
				bubbles: true,
				cancelable: true,
				ctrlKey: event.ctrlKey,
				metaKey: event.metaKey,
				shiftKey: event.shiftKey
			})
		);
	};
	private unbind() {
		this.portal = undefined;
		this.stopFade();
		this.refining = undefined;
		this.refinementReady?.disconnect();
		this.refinementReady = undefined;
		if (this.warmup !== undefined) window.cancelIdleCallback(this.warmup);
		this.warmup = undefined;
		if (!this.binding) return;
		this.highlight?.cancel();
		this.focused = undefined;
		this.interactionInk.reset();
		this.registration.onHighlightControls?.(undefined);
		this.surfaces.reset(this.registration.surfaces?.entries);
		this.leave();
		this.cancel();
		this.registration.onReady(false);
		const canvas = this.registration.canvas;
		canvas.removeEventListener('pointermove', this.move);
		canvas.removeEventListener('pointerenter', this.enterCanvas);
		canvas.removeEventListener('pointerleave', this.leave);
		canvas.removeEventListener('pointerdown', this.down);
		canvas.removeEventListener('pointercancel', this.cancel);
		canvas.removeEventListener('click', this.click);
		for (const release of this.inputReleases.splice(0)) release();
		this.orbit = new SceneOrbit();
		this.support = 1;
		this.aim.set(0, 0);
		this.motion.set(0, 0);
		this.tiltMotion.set(0, 0);
		this.tiltAim.set(0, 0);
		this.activated = undefined;
		for (const model of this.models) model.anchor = undefined;
		this.target?.dispose();
		this.target = undefined;
		this.binding = undefined;
		this.swapGeometry?.();
		this.swapGeometry = undefined;
	}

	dispose() {
		if (this.dead) return;
		this.dead = true;
		this.entrance?.flight.close();
		this.entrance = undefined;
		this.unbind();
		this.outlines.forEach((outline) => outline.dispose());
		this.blend?.dispose();
		this.releaseResources();
	}

	private releaseResources() {
		this.scene.clear();
		this.world?.release();
		this.world = undefined;
		this.instances.splice(0).forEach((instance) => instance.dispose());
		for (const release of this.releases) release();
		this.releases.clear();
		this.owned.splice(0).forEach((value) => value.dispose());
	}
}

/** @internal */
// Supersample detailed stills without multiplying the cost of a view transition.
export function heroPixelRatio(area: number, scale = 1, preview = false, portal = false) {
	const requested = preview || portal || !Number.isFinite(scale) ? 1 : THREE.MathUtils.clamp(scale, 1, 2);
	const budget = preview ? 245760 : portal ? 1048576 : requested > 1 ? 6220800 : 2073600;
	return Math.min(requested, Math.sqrt(budget / area));
}

/** @internal */
export function previewDistance(camera: { previewDistance?: number }, weight: number, pullback: number) {
	const ratio = camera.previewDistance;
	return 1 + weight * (ratio && ratio > 0 && Number.isFinite(ratio) ? ratio - 1 : pullback);
}
