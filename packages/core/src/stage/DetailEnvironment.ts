import { drawSupport, EnvironmentBlend } from './EnvironmentBlend.js';
import { environmentVisibility, underViewSoftness } from './environmentVisibility.js';
import * as THREE from 'three/webgpu';
import type {
	SpatialPlacement,
	SpatialHeroPose,
	SpatialEnvironmentOptions
} from '../spatial-element/spatialHero.js';
import type { StageModelSettings } from './stageTypes.js';
import { acquireWorld, createContact, placeContact, pose } from './SpatialEnvironmentWorld.js';
import { isMesh } from './stageSceneUtils.js';
import { TaskLight } from './TaskLight.js';

export function resolvePlacement(placement: SpatialPlacement, portrait: boolean): SpatialHeroPose {
	return portrait ? { ...placement, ...placement.portrait } : placement;
}

/** Detail meshes already contain R * assetToFrame. Cancel only R, leaving the
 * import matrix, sequence visibility and callout coordinates untouched. */
export function placedFrame(
	placement: SpatialPlacement,
	portrait: boolean,
	settings: StageModelSettings,
	bounds: THREE.Box3
) {
	const active = resolvePlacement(placement, portrait);
	const object = new THREE.Group();
	pose(object, active);
	object.updateMatrix();
	if (placement.restOnSurface) {
		object.position.y +=
			(active.position?.[1] ?? 0) - bounds.clone().applyMatrix4(object.matrix).min.y;
		object.updateMatrix();
	}
	const { x = 0, y = 0, z = 0 } = settings.rotation ?? {};
	return object.matrix.multiply(
		new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z)).invert()
	);
}

/** Move the eye into table units instead of moving the scene under a stationary
 * product. Keep off-axis fit, zoom, sensor and projection depth in the same frame. */
export function worldCamera(
	camera: THREE.PerspectiveCamera,
	model: THREE.Matrix4,
	placed: THREE.Matrix4,
	out = new THREE.PerspectiveCamera()
) {
	const map = placed.clone().multiply(model.clone().invert());
	const matrix = map.multiply(camera.matrixWorld);
	const scale = new THREE.Vector3();
	out.copy(camera);
	matrix.decompose(out.position, out.quaternion, scale);
	out.scale.setScalar(1);
	out.quaternion.normalize();
	out.updateMatrixWorld(true);
	// Compose directly for nonuniformly scaled assets as well. A scalar multiple
	// of a homogeneous projection leaves the clip coordinates unchanged.
	out.projectionMatrix
		.copy(camera.projectionMatrix)
		.multiply(matrix.invert())
		.multiply(out.matrixWorld)
		.multiplyScalar(scale.y);
	out.projectionMatrixInverse.copy(out.projectionMatrix).invert();
	out.near *= scale.y;
	out.far *= scale.y;
	return out;
}

export class DetailEnvironment {
	readonly scene = new THREE.Scene();
	private readonly eye = new THREE.PerspectiveCamera();
	private contact?: THREE.Group;
	private fixture?: TaskLight;
	private owned: { dispose(): void }[] = [];
	private portrait?: boolean;
	private placed = new THREE.Matrix4();
	private blend?: EnvironmentBlend;
	private visibility = { support: 1, background: 1, validity: 1 };
	private mode?: SpatialEnvironmentOptions['splitSections'];
	previewMode(mode: SpatialEnvironmentOptions['splitSections']) {
		this.mode = mode;
	}
	private lastCaster = '';
	private groupCaster = '';
	private groupLights?: THREE.DirectionalLight[];
	private groupEye?: THREE.PerspectiveCamera;
	private groupScene?: THREE.Scene;

	/** Each stable caster set needs only one shadow image during a dissolve.
	 * Assembly wipes and sibling flights reuse one extra rig and share the meshes. */
	private lightsFor(group: boolean) {
		const world = this.lease.value;
		if (!group) return world.lights;
		if (this.groupLights && this.groupLights.length !== world.lights.length) {
			for (const light of this.groupLights) {
				light.removeFromParent();
				const index = this.owned.indexOf(light.shadow);
				if (index >= 0) this.owned.splice(index, 1);
				light.dispose();
			}
			this.groupLights = undefined;
		}
		if (!this.groupLights) {
			// Three caches the lighting graph per scene. Alternating lights on one
			// scene would rebuild material bindings for every mesh on every wipe frame.
			// The outer scene references the same model, room and support through its child.
			this.groupScene ??= new THREE.Scene().add(this.scene);
			this.groupEye = new THREE.PerspectiveCamera();
			this.groupLights = world.lights.map((light) => {
				const copy = light.clone();
				copy.shadow.needsUpdate = true;
				this.owned.push(copy.shadow);
				this.groupScene!.add(copy);
				return copy;
			});
		}
		for (const [i, light] of this.groupLights.entries()) {
			const source = world.lights[i];
			light.intensity = source.intensity;
			if (!light.position.equals(source.position) || light.castShadow !== source.castShadow)
				light.shadow.needsUpdate = source.castShadow;
			light.position.copy(source.position);
			light.color.copy(source.color);
			light.castShadow = source.castShadow;
		}
		return this.groupLights;
	}
	private dead = false;
	ready = false;
	failed = false;
	get stats() {
		return {
			...this.visibility,
			eye: this.eye.position.toArray(),
			ready: this.ready,
			passes: this.passes,
			shadows: this.shadows
		};
	}
	passes = 0;
	shadows = 0;
	readonly loaded: Promise<void>;
	constructor(
		readonly lease: ReturnType<typeof acquireWorld>,
		readonly options: SpatialEnvironmentOptions,
		readonly id: string | undefined,
		private settings: StageModelSettings,
		private bounds: THREE.Box3,
		changed: () => void,
		private readonly isDark: () => boolean = () => false
	) {
		const attach = () => {
			if (this.dead) return;
			if (options.placement?.taskLight) {
				this.fixture = new TaskLight(options.placement.taskLight);
				this.owned.push(this.fixture);
				this.scene.add(this.fixture);
			}
			if (!bounds.isEmpty())
				this.contact = createContact(
					lease.value.shadowTexture,
					lease.value.wideShadows,
					options.placement ?? {},
					bounds,
					this.owned,
					lease.value.shadowAtlas
				);
			if (this.contact) {
				this.contact.traverse((node) => node.layers.enable(30));
				this.scene.add(this.contact);
			}
			this.ready = true;
			this.portrait = undefined;
		};
		// Flights draw and retain their first frame synchronously. A microtask
		// here would leave a ready world's contact shadow out of that frame.
		if (lease.value.ready) {
			attach();
			this.loaded = lease.value.loaded;
			return;
		}
		this.loaded = lease.value.loaded.then(
			() => {
				if (this.dead) return;
				attach();
				changed();
			},
			(error) => {
				if (!this.dead) {
					this.failed = true;
					console.warn('Optional detail environment unavailable', error);
					this.dispose();
					changed();
				}
			}
		);
	}
	dispose() {
		if (this.dead) return;
		this.dead = true;
		this.ready = false;
		this.owned.splice(0).forEach((item) => item.dispose());
		this.blend?.dispose();
		this.groupScene?.clear();
		this.scene.clear();
		this.lease.release();
	}
	frame(portrait: boolean, model?: THREE.Object3D) {
		if (this.portrait !== portrait) {
			this.portrait = portrait;
			const placement = this.options.placement ?? {};
			this.placed = placedFrame(placement, portrait, this.settings, this.bounds);
			// A rotated bounding box can float above an inset. Only tilted assets
			// require a vertex pass, once for the complete model at each orientation.
			const active = resolvePlacement(placement, portrait);
			if (
				model &&
				placement.restOnSurface &&
				active.rotation?.some((x, i) => i !== 1 && Math.abs(Math.sin(x * 2)) > 1e-6)
			) {
				const saved = model.matrix.clone(),
					auto = model.matrixAutoUpdate;
				try {
					model.matrixAutoUpdate = false;
					model.matrix.copy(this.placed);
					model.updateMatrixWorld(true);
					const min = new THREE.Box3().setFromObject(model, true).min.y;
					if (Number.isFinite(min)) this.placed.elements[13] += (active.position?.[1] ?? 0) - min;
				} finally {
					model.matrixAutoUpdate = auto;
					model.matrix.copy(saved);
					model.updateMatrixWorld(true);
				}
			}
			if (this.contact)
				placeContact(this.contact, placement, resolvePlacement(placement, portrait));
			this.groupCaster = this.lastCaster = '';
		}
		return this.placed;
	}
	draw(
		renderer: THREE.WebGPURenderer,
		model: THREE.Object3D,
		camera: THREE.PerspectiveCamera,
		visible: boolean,
		step: string,
		focus: THREE.Vector3,
		split: number,
		cover: (opacity: number) => void,
		flight?: {
			placed: THREE.Matrix4;
			siblings: boolean;
			shift: THREE.Vector3;
			visibility: { support: number; background: number; validity: number };
		},
		reveal = 1,
		assemblyStep?: number
	) {
		const world = this.lease.value;
		world.mount(this.scene, this.isDark());
		if (this.bounds.isEmpty()) {
			const { x = 0, y = 0, z = 0 } = this.settings.rotation ?? {};
			const local = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z)).invert();
			model.updateWorldMatrix(true, true);
			this.bounds
				.setFromObject(model)
				.applyMatrix4(local.multiply(model.matrixWorld.clone().invert()));
		}
		const base = this.frame(innerWidth < innerHeight, model);
		const placed = flight?.placed ?? base;
		this.fixture?.follow(placed, visible && world.lighting.taskLights);
		if (this.contact && flight) {
			const placement = this.options.placement ?? {};
			placeContact(this.contact, placement, resolvePlacement(placement, innerWidth < innerHeight));
			this.contact.position.add(flight.shift);
		}
		model.updateWorldMatrix(true, false);
		camera.updateMatrixWorld();
		// Both renders of the wipe must sample their own caster set. Three
		// can coalesce shadow updates for the same camera in one frame.
		const dynamicShadows = world.lights.some((l) => l.castShadow);
		const group = dynamicShadows && (flight?.siblings === true || assemblyStep !== undefined);
		const lights = this.lightsFor(group);
		const scene = group ? this.groupScene! : this.scene;
		if (group) world.applyEnvironment(scene);
		const view = flight ? camera : worldCamera(camera, model.matrixWorld, placed, this.eye);
		const eye = group ? this.groupEye!.copy(view) : view;
		// Flight cameras and their focus already share the room coordinate system.
		const focusPoint = flight ? focus : focus
			.clone()
			.applyMatrix4(model.matrixWorld.clone().invert())
			.applyMatrix4(placed);

		if (world.env.fit) world.fitCamera(eye, focusPoint);
		this.visibility =
			flight?.visibility ??
			environmentVisibility(
				world.env,
				this.mode ? { ...this.options, splitSections: this.mode } : this.options,
				eye.position,
				focusPoint,
				split
			);
		if (reveal < 1) {
			this.visibility.support *= reveal;
			this.visibility.background *= reveal;
		}
		const { support, background } = this.visibility;
		const softness = this.options.softBackgroundBelow && background > 0
			? underViewSoftness(eye.position, focusPoint) : 0;
		if (this.options.softBackgroundBelow && background > support && !world.focus) {
			scene.background ??= world.underView ?? null;
			// The PMREM roughness curve spreads bright windows across the whole
			// panorama at high values. Preserve the authored exposure and room detail.
			const blur = scene.backgroundBlurriness;
			scene.backgroundBlurriness = blur + 0.065 * (1 - blur) * softness;
		}
		const parent = model.parent,
			auto = model.matrixAutoUpdate,
			original = model.matrix.clone();
		const layers = eye.layers.mask;
		const enabled = renderer.shadowMap.enabled,
			type = renderer.shadowMap.type,
			exposure = renderer.toneMappingExposure;
		const caster = visible
			? `${model.id}/${step}/${assemblyStep ?? 'all'}/${model.children.length}/${support > 0}`
			: 'hidden';
		const changed = dynamicShadows && caster !== (group ? this.groupCaster : this.lastCaster);
		try {
			if (group) for (const light of world.lights) light.visible = false;
			for (const [object, owner] of world.accessories)
				object.visible = !!flight?.siblings || owner === this.id;
			if (visible) {
				if (changed)
					model.traverse((node) => {
						if (isMesh(node)) node.castShadow = node.receiveShadow = true;
					});
				this.scene.add(model);
				model.matrixAutoUpdate = false;
				model.matrix.copy(placed);
				model.matrixWorldNeedsUpdate = true;
			}
			world.support.visible = support > 0;
			if (this.contact) this.contact.visible = visible && support > 0;
			if (changed) {
				if (group) this.groupCaster = caster;
				else this.lastCaster = caster;
				for (const light of lights) if (light.castShadow) light.shadow.needsUpdate = true;
			}
			renderer.shadowMap.enabled = true;
			if (world.wideShadows) renderer.shadowMap.type = THREE.PCFShadowMap;
			// The flight owns exposure across both sibling draws and their composite.
			if (!flight) renderer.toneMappingExposure = world.lighting.exposure;
			if (lights.some((l) => l.castShadow && l.shadow.needsUpdate)) this.shadows++;
			if (background > 0 && world.focus)
				this.passes += world.focus.renderDetail(
					renderer, eye, softness,
					// Only the hall's slab is blended into the distant pass.
					world.env.surface?.kind === 'floor' ? support / background : 1
				);
			const draw = () => {
				renderer.render(scene, eye);
				this.passes++;
			};
			if (support === 1 || (support === 0 && background === 1 && !world.groundRoom && !world.focus)) {
				draw();
			} else {
				// The shadow camera still sees the model while this pass draws only
				// the support. All layers share a single depth buffer until composited.
				if (background > 0) {
					this.passes += drawSupport(renderer, world, scene, eye, support / background,
						() => this.blend ??= new EnvironmentBlend());
				}
				if (background < 1) cover(1 - background);
				if (visible) {
					renderer.clearDepth();
					world.support.visible = false;
					if (this.contact) this.contact.visible = false;
					scene.background = null;
					scene.backgroundNode = null;
					draw();
				}
			}
		} finally {
			if (group) for (const light of world.lights) light.visible = true;
			for (const object of world.accessories.keys()) object.visible = true;
			world.support.visible = true;
			eye.layers.mask = layers;
			if (visible) {
				this.scene.remove(model);
				parent?.add(model);
				model.matrixAutoUpdate = auto;
				model.matrix.copy(original);
				model.updateMatrixWorld(true);
			}
			renderer.shadowMap.enabled = enabled;
			renderer.shadowMap.type = type;
			renderer.toneMappingExposure = exposure;
		}
	}
}
