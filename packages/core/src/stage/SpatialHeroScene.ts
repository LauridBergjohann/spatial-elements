import * as THREE from 'three/webgpu';
import { getGroundProjectedNormal } from 'three/addons/tsl/utils/GroundedSkybox.js';
import { cubeTexture, float, mat3 } from 'three/tsl';
import type { SpatialHeroRegistration, SpatialHeroPose } from '../spatial-element/spatialHero.js';
import { resolveSpatialElementGeometry } from '../spatial-element/spatialElementGeometry.js';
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
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { applyModelMaterialOverrides, getMeshMaterials, isMesh } from './stageSceneUtils.js';
import type { StageInteractionTheme } from './stageTypes.js';
import { withRendererState } from './rendererState.js';

interface HeroModel {
	root: THREE.Group;
	/** Same local axes as the root of the detail model, including its import pose below it. */
	handoff: THREE.Group;
	index: number;
	instance: SpatialElementAssetInstance;
	bounds: THREE.Box3;
	projected: THREE.Box3;
	contact?: THREE.Group;
	anchor?: HTMLAnchorElement;
}

/** One shared feathered footprint, independent of the model's pick and silhouette meshes. */
function contactTexture() {
	const bytes = new Uint8Array(64 * 64 * 4);
	for (let y = 0; y < 64; y++)
		for (let x = 0; x < 64; x++) {
			const d = Math.hypot(((x - 31.5) / 20) ** 2, ((y - 31.5) / 22) ** 2);
			bytes[(y * 64 + x) * 4 + 3] = 192 * (1 - THREE.MathUtils.smoothstep(d, 0.18, 1.95));
		}
	const texture = new THREE.DataTexture(bytes, 64, 64);
	texture.magFilter = texture.minFilter = THREE.LinearFilter;
	texture.needsUpdate = true;
	return texture;
}

/** An on-demand output of the persistent stage. No renderer or animation loop of its own. */
export class SpatialHeroScene {
	private scene = new THREE.Scene();
	private camera = new THREE.PerspectiveCamera(36, 1, 0.001, 1000);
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
	private releases: (() => void)[] = [];
	private owned: { dispose(): void }[] = [];
	private models: HeroModel[] = [];
	private outlines = [new CatalogModelOutline()];
	private solids: THREE.Object3D[] = [];
	private focused?: number;
	private highlight?: HeroHighlight;
	private highlighted = 0;
	private motion = new THREE.Vector2();
	private aim = new THREE.Vector2();
	private lastMotion = 0;
	private held?: HeroModel;
	private lights: THREE.DirectionalLight[] = [];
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
	private shadowPortrait?: boolean;
	private pointer?: { x: number; y: number; scroll: number; id: number };
	private moved = false;
	private renderPasses = 0;
	getStats() {
		return {
			renderPasses: this.renderPasses,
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
			instances: this.instances.length,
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
		private sensor = false
	) {
		const { environment, elements } = registration.read();
		this.configuration = { environment, elements };
		this.bind(registration);
		this.loaded = this.load().catch((error) => {
			if (!this.dead) {
				registration.onReady(false);
				this.loadFailed = true;
				this.releaseResources();
				console.warn('Spatial hero could not load; retaining the HTML fallback.', error);
			}
		});
	}

	private bind(registration: SpatialHeroRegistration) {
		this.binding = registration;
		if (registration.read().highlight && this.theme) {
			this.highlight ??= new HeroHighlight(
				() => this.registration.frame(),
				() => {
					this.dirty = true;
					if (this.binding && !this.dead) this.invalidate();
				},
				() =>
					this.models
						.filter(
							({ anchor, projected: { min, max } }) =>
								anchor?.hasAttribute('href') && min.x < 1 && max.x > -1 && min.y < 1 && max.y > -1
						)
						.sort(
							(a, b) =>
								a.projected.min.x + a.projected.max.x - b.projected.min.x - b.projected.max.x
						)
						.map((model) => model.index)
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
		this.target = new THREE.CanvasTarget(registration.canvas);
		const canvas = registration.canvas;
		canvas.addEventListener('pointermove', this.move);
		canvas.addEventListener('pointerleave', this.leave);
		canvas.addEventListener('pointerdown', this.down);
		canvas.addEventListener('pointercancel', this.cancel);
		canvas.addEventListener('click', this.click);
		if (this.sensor) {
			this.inputReleases.push(
				retainListDeviceOrientation(canvas, () => {}),
				subscribeListDeviceYaw(() => {
					if (
						this.held ||
						this.registration.frame().progress >= 0.4 ||
						this.registration.frame().reducedMotion
					)
						return;
					this.aim
						.set(...heroSensorTarget(getListDeviceYaw(), getListDevicePitch()))
						.clampScalar(-1, 1);
					if (this.aim.distanceToSquared(this.motion) > 0.0004) this.invalidate();
				})
			);
		}
	}

	/** Keep one warm scene for the detail round trip, never a detached page, input or canvas. */
	suspend() {
		if (!this.ready || this.dead || !this.binding) return false;
		this.unbind();
		return true;
	}

	resume(registration: SpatialHeroRegistration) {
		const { environment, elements } = registration.read();
		if (
			this.dead ||
			this.binding ||
			environment !== this.configuration.environment ||
			elements !== this.configuration.elements
		)
			return false;
		this.bind(registration);
		for (const model of this.models)
			model.anchor =
				registration.canvas.parentElement?.querySelector<HTMLAnchorElement>(
					`[data-hero-link="${model.index}"]`
				) ?? undefined;
		this.size = '';
		this.dirty = true;
		return true;
	}

	private async load() {
		const config = this.registration.read(),
			env = config.environment;
		this.scene.environmentIntensity = env.intensity ?? 1;
		const panorama = env.background && /\.hdr(?:[?#]|$)/i.test(env.background);
		const ground = env.groundProjection;
		this.scene.environmentRotation.y = panorama && !ground ? 0 : (env.rotation ?? 0);
		this.scene.backgroundRotation.y = env.rotation ?? 0;
		this.scene.backgroundBlurriness = env.backgroundBlur ?? 0.12;
		const jobs: Promise<unknown>[] = [];
		let panoramaMap: THREE.Texture | undefined;
		if (env.hdr) {
			const lease = this.environments.acquire(env.hdr);
			this.releases.push(lease.release);
			jobs.push(
				lease.ready.then((value) => {
					if (this.cancelled) return;
					this.scene.environment = value.target.texture;
					if (!ground && env.background === 'hdr') {
						this.scene.background = value.source;
						panoramaMap = value.target.texture;
					}
				})
			);
		}
		if (ground) {
			const url = env.background && env.background !== 'hdr' ? env.background : env.hdr;
			if (!url || !(ground.captureHeight > 0 && ground.radius > ground.captureHeight))
				throw new Error(
					'Ground projection needs a panorama and a positive capture height below the radius.'
				);
			const lease = this.environments.acquireCube(url, ground.resolution);
			this.releases.push(lease.release);
			jobs.push(
				lease.ready.then(({ texture }) => {
					if (this.cancelled) return;
					const normal = getGroundProjectedNormal(
						float(ground.radius),
						float(ground.captureHeight)
					);
					const rotation = new THREE.Matrix3().setFromMatrix4(
						new THREE.Matrix4().makeRotationY(-(env.rotation ?? 0))
					);
					const material = new THREE.MeshBasicNodeMaterial();
					material.side = THREE.BackSide;
					material.depthWrite = false;
					material.toneMapped = texture.colorSpace !== THREE.SRGBColorSpace;
					const sky = cubeTexture(texture, mat3(rotation).mul(normal));
					material.colorNode = env.backgroundBlur
						? sky.level(float(env.backgroundBlur * Math.log2(ground.resolution ?? 512)))
						: sky;
					const geometry = new THREE.BoxGeometry(
						ground.radius * 2,
						ground.radius * 2,
						ground.radius * 2
					);
					const mesh = new THREE.Mesh(geometry, material);
					mesh.renderOrder = -1;
					this.scene.add(mesh);
					this.owned.push(geometry, material);
				})
			);
			// A transparent receiver preserves the photographed floor under the products.
			const plane = new THREE.PlaneGeometry(ground.radius * 2, ground.radius * 2);
			const shadow = new THREE.ShadowMaterial({ opacity: 0.42, depthWrite: false });
			const floor = new THREE.Mesh(plane, shadow);
			floor.rotation.x = -Math.PI / 2;
			floor.receiveShadow = true;
			this.scene.add(floor);
			this.owned.push(plane, shadow);
		} else if (env.background && env.background !== 'hdr') {
			if (panorama) {
				const backdrop = this.environments.acquire(env.background);
				this.releases.push(backdrop.release);
				jobs.push(
					backdrop.ready.then((value) => {
						if (this.cancelled) return;
						this.scene.background = value.source;
						panoramaMap = value.target.texture;
					})
				);
			} else
				jobs.push(
					this.texture(env.background).then((texture) => {
						if (!this.cancelled) this.scene.background = texture;
					})
				);
		}
		const shadowTexture = env.surface || ground ? contactTexture() : undefined;
		if (shadowTexture) this.owned.push(shadowTexture);
		for (const light of env.lights ?? []) {
			const node = new THREE.DirectionalLight(light.color ?? '#ffffff', light.intensity ?? 2);
			node.position.fromArray(light.position);
			node.castShadow = light.castShadow ?? false;
			const span = ground ? 6 : 1;
			node.shadow.mapSize.setScalar(ground ? 2048 : 1024);
			Object.assign(node.shadow.camera, {
				left: -span,
				right: span,
				top: span,
				bottom: -span,
				near: 0.01,
				far: ground ? 24 : 10
			});
			node.shadow.camera.updateProjectionMatrix();
			node.shadow.bias = -0.00005;
			node.shadow.normalBias = 0.0005;
			node.shadow.radius = ground ? 5 : 2;
			node.shadow.autoUpdate = false;
			this.lights.push(node);
			this.scene.add(node);
			this.owned.push(node.shadow);
		}
		let tabletop: THREE.MeshStandardMaterial | undefined;
		if (env.surface && !ground) {
			const surface = env.surface;
			const material = new THREE.MeshStandardMaterial({
				color: surface.color ?? '#ffffff',
				roughness: surface.roughness ?? 0.65
			});
			tabletop = material;
			material.normalScale.setScalar(surface.normalScale ?? 1);
			const [width, depth] = surface.size;
			const thickness = surface.thickness ?? 0;
			const geometry =
				thickness > 0
					? new RoundedBoxGeometry(width, depth, thickness, 2, surface.bevel ?? 0.002)
					: new THREE.PlaneGeometry(width, depth);
			const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>(
				geometry,
				material
			);
			mesh.rotation.set(-Math.PI / 2, 0, surface.rotation ?? 0);
			mesh.position.fromArray(surface.position ?? [0, -0.001, 0]);
			mesh.position.y -= thickness / 2;
			if (surface.edgeLayers && thickness > 0) {
				const layers = Math.min(64, Math.max(2, Math.round(surface.edgeLayers)));
				const bytes = new Uint8Array(layers * 4);
				for (let i = 0; i < layers; i++)
					bytes.set(i % 2 ? [180, 135, 86, 255] : [232, 200, 156, 255], i * 4);
				const edge = new THREE.DataTexture(bytes, 1, layers);
				edge.colorSpace = THREE.SRGBColorSpace;
				edge.magFilter = edge.minFilter = THREE.LinearFilter;
				edge.needsUpdate = true;
				const band = new THREE.MeshStandardMaterial({ map: edge, roughness: 0.68 });
				// Local +Z is the top. The four rim faces use the depth coordinate for the veneers.
				const uv = geometry.attributes.uv,
					pos = geometry.attributes.position;
				for (const group of geometry.groups.slice(0, 4))
					for (let i = group.start; i < group.start + group.count; i++)
						uv.setY(i, pos.getZ(i) / thickness + 0.5);
				mesh.material = [band, band, band, band, material, material];
				this.owned.push(edge, band);
			}
			if (surface.inset) {
				const { margin, color } = surface.inset;
				const liner = new RoundedBoxGeometry(
					width - 2 * margin,
					depth - 2 * margin,
					0.002,
					2,
					0.001
				);
				const felt = new THREE.MeshStandardMaterial({ color, roughness: 0.98 });
				const inset = new THREE.Mesh(liner, felt);
				inset.position.z = thickness / 2 + 0.0007;
				inset.receiveShadow = true;
				mesh.add(inset);
				this.owned.push(liner, felt);
			}
			mesh.receiveShadow = true;
			this.scene.add(mesh);
			this.solids.push(mesh);
			this.owned.push(material, geometry);
			const maps = {
				map: surface.texture,
				normalMap: surface.normalMap,
				roughnessMap: surface.roughnessMap
			};
			for (const key of ['map', 'normalMap', 'roughnessMap'] as const) {
				const url = maps[key];
				if (!url) continue;
				jobs.push(
					this.texture(url, key === 'map').then((texture) => {
						if (this.cancelled) return;
						texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
						texture.repeat.fromArray(surface.textureRepeat ?? [1, 1]);
						texture.anisotropy = 8;
						material[key] = texture;
					})
				);
			}
		}
		for (const [index, placement] of config.elements.entries()) {
			if (!placement.element.geometry) continue;
			const geometry = resolveSpatialElementGeometry(placement.element.geometry);
			const lease = this.assets.acquire(geometry.high);
			this.releases.push(lease.release);
			jobs.push(
				lease.createInstance().then((instance) => {
					if (this.cancelled) {
						instance.dispose();
						return;
					}
					const settings = placement.element.model;
					applyModelMaterialOverrides(instance.scene, settings?.materialOverrides);
					const overrides = new Set<THREE.Material>();
					this.instances.push(instance);
					instance.scene.applyMatrix4(new THREE.Matrix4().fromArray(geometry.assetToFrame));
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
					root.traverse((object) => {
						if (isMesh(object)) {
							if (settings?.excludeMeshes?.includes(object.name)) object.visible = false;
							if (settings?.materialOverrides?.[object.name])
								getMeshMaterials(object).forEach((material) => overrides.add(material));
							object.castShadow = true;
							object.receiveShadow = true;
						}
					});
					if (overrides.size) {
						const dispose = instance.dispose.bind(instance);
						instance.dispose = () => {
							overrides.forEach((m) => m.dispose());
							dispose();
						};
					}
					const bounds = new THREE.Box3().setFromObject(root);
					const model: HeroModel = {
						root,
						handoff,
						index,
						instance,
						bounds,
						projected: new THREE.Box3(),
						anchor:
							this.registration.canvas.parentElement?.querySelector<HTMLAnchorElement>(
								`[data-hero-link="${index}"]`
							) ?? undefined
					};
					if (shadowTexture) {
						const extent = bounds.getSize(new THREE.Vector3()),
							center = bounds.getCenter(new THREE.Vector3());
						const material = new THREE.MeshBasicMaterial({
							map: shadowTexture,
							opacity: ground ? 0.35 : 1,
							// Separate the decal from the receiver even on mobile depth buffers.
							polygonOffset: true,
							polygonOffsetUnits: -3,
							transparent: true,
							depthWrite: false,
							toneMapped: false
						});
						const plane = new THREE.PlaneGeometry();
						model.contact = new THREE.Group();
						const feet = placement.contacts;
						const pad = (x: number, z: number, w: number, d: number) => {
							const patch = new THREE.Mesh(plane, material);
							patch.scale.set(w, d, 1);
							patch.rotation.x = -Math.PI / 2;
							patch.position.set(x, placement.restOnSurface ? 0 : bounds.min.y, z);
							model.contact!.add(patch);
						};
						if (feet) {
							material.opacity = 0.9;
							for (const [x, z, diameter] of feet) pad(x, z, diameter, diameter);
						} else pad(center.x, center.z, extent.x * 1.85, extent.z * 1.45);
						this.scene.add(model.contact);
						this.owned.push(material, plane);
					}
					this.models.push(model);
					this.scene.add(root);
				})
			);
		}
		for (const object of env.objects ?? []) {
			const lease = this.assets.acquire(object.resource);
			this.releases.push(lease.release);
			jobs.push(
				lease.createInstance().then((instance) => {
					if (this.cancelled) {
						instance.dispose();
						return;
					}
					this.instances.push(instance);
					this.pose(instance.scene, object);
					instance.scene.traverse((node) => {
						if (isMesh(node)) {
							node.castShadow = object.castShadow ?? true;
							node.receiveShadow = object.receiveShadow ?? true;
						}
					});
					this.scene.add(instance.scene);
					this.solids.push(instance.scene);
				})
			);
		}
		await Promise.all(jobs);
		if (!this.cancelled) {
			// Share the cached panorama without changing reflections on the products.
			if (tabletop && panoramaMap && env.surface?.panoramaIntensity !== undefined) {
				tabletop.envMap = panoramaMap;
				tabletop.envMapIntensity = env.surface.panoramaIntensity;
				tabletop.envMapRotation.copy(this.scene.backgroundRotation);
			}
			this.ready = true;
			this.dirty = true;
			this.invalidate();
		}
	}
	private async texture(url: string, color = true) {
		const texture = await new THREE.TextureLoader().loadAsync(url);
		texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
		if (this.cancelled) texture.dispose();
		else this.owned.push(texture);
		return texture;
	}
	private pose(root: THREE.Object3D, pose: SpatialHeroPose) {
		root.position.fromArray(pose.position ?? [0, 0, 0]);
		root.rotation.set(...(pose.rotation ?? [0, 0, 0]));
		if (typeof pose.scale === 'number') root.scale.setScalar(pose.scale);
		else root.scale.fromArray(pose.scale ?? [1, 1, 1]);
	}
	get contentTop() {
		return this.binding?.frame().contentTop ?? 0;
	}
	get canvas() {
		return this.registration.canvas;
	}
	getEndpoint(id: string) {
		if (!this.ready || this.dead || this.registration.frame().progress >= 0.4) return;
		const items = this.registration.read().elements;
		return this.models.find((model) => items[model.index].element.id === id);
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
		this.highlight?.cancel();
		this.focused = undefined;
		this.held = model;
		for (const light of this.lights) light.shadow.needsUpdate = true;
		if (model.contact) model.contact.visible = false;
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
		// Submit the outgoing table without the car before the DOM exit snapshot.
		try {
			this.render(renderer);
			return capture;
		} catch (error) {
			capture.dispose();
			throw error;
		}
	}

	prepareDestination(id: string, renderer: THREE.WebGPURenderer) {
		const model = this.getEndpoint(id);
		if (!model) return;
		this.hold(model);
		model.root.visible = false;
		this.render(renderer);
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

	render(renderer: THREE.WebGPURenderer) {
		if (this.dead || !this.ready || !this.binding) return;
		const frame = this.registration.frame(),
			config = this.registration.read();
		// Keep the input pose independent of the scroll camera. The weight is
		// reversible, so crossing the interaction threshold cannot reset the pose.
		const weight = frame.reducedMotion
			? 0
			: 1 - THREE.MathUtils.smoothstep(frame.progress, 0.05, 0.6);
		if (frame.progress >= 0.4 && (this.pendingPointer || this.hovered !== undefined)) this.leave();
		if (!this.held) {
			if (frame.reducedMotion) this.aim.set(0, 0);
			const now = performance.now();
			const dt = Math.min(32, now - this.lastMotion);
			this.lastMotion = now;
			if (frame.reducedMotion || this.motion.distanceToSquared(this.aim) < 0.0001)
				this.motion.copy(this.aim);
			else {
				this.motion.lerp(this.aim, 1 - Math.exp(-dt / 85));
				this.invalidate();
			}
		}
		const { width, height } = frame;
		if (!width || !height) return;
		const portrait = width / height < 1;
		const cameraProgress =
			!frame.reducedMotion && !portrait && config.compactCamera ? frame.progress : 0;
		const offsetX = this.motion.x * weight,
			offsetY = this.motion.y * weight;
		const key = `${width}/${height}/${cameraProgress}/${offsetX}/${offsetY}`;
		const time = performance.now();
		this.highlight?.tick(frame, time);
		const changed = this.dirty || key !== this.lastFrame;
		if (!changed && !this.pendingPointer) return;
		this.lastFrame = key;
		this.dirty = false;
		const pose = portrait ? (config.portraitCamera ?? config.camera) : config.camera;
		const end = !frame.reducedMotion && !portrait ? (config.compactCamera ?? pose) : pose;
		this.camera.position
			.fromArray(pose.position)
			.lerp(new THREE.Vector3().fromArray(end.position), frame.progress);
		const look = new THREE.Vector3()
			.fromArray(pose.target)
			.lerp(new THREE.Vector3().fromArray(end.target), frame.progress);
		this.camera.fov = pose.fov ?? 36;
		this.camera.aspect = width / height;
		const distance = this.camera.position.distanceTo(look);
		// A 1 mm near plane loses most of the depth precision at tabletop distance.
		// Scale with the shot, keeping close-up scenes and the distant panorama in range.
		this.camera.near = THREE.MathUtils.clamp(distance * 0.04, 0.001, 0.05);
		if (pose.minAspect && pose.minAspect > this.camera.aspect) {
			const half = THREE.MathUtils.degToRad(this.camera.fov / 2);
			this.camera.fov = THREE.MathUtils.radToDeg(
				2 * Math.atan((Math.tan(half) * pose.minAspect) / this.camera.aspect)
			);
		}
		const travel = distance * (pose.parallax ?? 1);
		this.camera.position.x += offsetX * travel * 0.026;
		this.camera.position.y += offsetY * travel * 0.014;
		this.camera.lookAt(look);
		this.camera.updateProjectionMatrix();
		this.camera.updateMatrixWorld();
		if (this.shadowPortrait !== portrait) {
			this.shadowPortrait = portrait;
			for (const { root, index, contact } of this.models) {
				const placement = config.elements[index];
				const pose = portrait ? { ...placement, ...placement.portrait } : placement;
				this.pose(root, pose);
				if (placement.restOnSurface) {
					const floor = pose.position?.[1] ?? 0;
					root.position.y += floor - new THREE.Box3().setFromObject(root, true).min.y;
				}
				if (contact) {
					this.pose(
						contact,
						placement.restOnSurface ? { ...pose, rotation: [0, pose.rotation?.[1] ?? 0, 0] } : pose
					);
					// World units: the small mouse must have the same clearance as a shelf.
					contact.position.y += 0.0002;
				}
			}
			for (const light of this.lights) light.shadow.needsUpdate = true;
		}
		this.scene.updateMatrixWorld(true);
		const view = new THREE.Matrix4().multiplyMatrices(
			this.camera.projectionMatrix,
			this.camera.matrixWorldInverse
		);
		const transform = new THREE.Matrix4();
		for (const model of this.models) {
			if (model === this.held) continue;
			const { min, max } = model.projected
				.copy(model.bounds)
				.applyMatrix4(transform.multiplyMatrices(view, model.root.matrixWorld));
			if (model.anchor && changed && frame.progress < 0.4) {
				model.anchor.style.left = `${50 + 25 * (min.x + max.x)}%`;
				model.anchor.style.top = `${50 - 50 * max.y}%`;
			}
		}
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
		try {
			withRendererState(renderer, () => {
				renderer.setCanvasTarget(this.target!);
				renderer.setRenderTarget(null);
				renderer.setOutputRenderTarget(null);
				const size = `${width}/${height}`;
				if (size !== this.size) {
					renderer.setPixelRatio(Math.min(1, Math.sqrt(2073600 / (width * height))));
					renderer.setSize(width, height, false);
					this.size = size;
				}
				renderer.setViewport(0, 0, width, height);
				renderer.setScissorTest(false);
				renderer.autoClear = true;
				renderer.setClearColor(0x302a22, 1);
				renderer.toneMappingExposure = config.environment.exposure ?? 1;
				renderer.shadowMap.enabled = true;
				if (config.environment.groundProjection) renderer.shadowMap.type = THREE.PCFShadowMap;
				renderer.render(this.scene, this.camera);
				this.highlighted = 0;
				if (this.theme && !this.held && frame.progress < 0.4) {
					const clip = { left: 0, top: 0, width, height };
					for (const model of this.models) {
						const selected = model.index === this.hovered || model.index === this.focused;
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
						// One reusable crop per simultaneous actor in the showcases. Bound
						// GPU allocations even for larger, author-defined collections.
						const slot = config.highlight ? model.index % 4 : 0;
						const outline = (this.outlines[slot] ??= new CatalogModelOutline());
						const occluders = this.highlight ? [...this.solids] : [];
						for (const other of this.models) {
							if (
								this.highlight &&
								other !== model &&
								other.projected.min.x <= max.x &&
								other.projected.max.x >= min.x &&
								other.projected.min.y <= max.y &&
								other.projected.max.y >= min.y
							)
								occluders.push(other.root);
						}
						const theme = light
							? {
									...this.theme,
									outlineColor: new THREE.Color(this.theme.outlineColor).lerp(
										new THREE.Color(0xffffff),
										0.84
									),
									outlineOpacity: 1,
									outlineThickness: 1.5,
									outlineGlow: 0.48,
									outlineGlowThickness: 3.5
								}
							: this.theme;
						renderer.autoClear = false;
						outline.render(
							renderer,
							this.camera,
							model.root,
							bounds,
							clip,
							light?.opacity ?? 1,
							theme,
							undefined,
							{ width, height, occluders, phase: light?.phase }
						);
						if (light) this.highlighted++;
					}
				}
				this.renderPasses++;
			});
		} finally {
			renderer.autoClear = auto;
			renderer.toneMappingExposure = exposure;
			renderer.shadowMap.enabled = shadows;
			renderer.shadowMap.type = shadowType;
			renderer.setOutputRenderTarget(output);
		}
		this.registration.onReady(true);
	}
	private point(event: MouseEvent) {
		const { width, height } = this.registration.frame();
		return new THREE.Vector2((event.offsetX / width) * 2 - 1, 1 - (event.offsetY / height) * 2);
	}
	private pick(point: THREE.Vector2) {
		if (!this.ready || this.held || this.registration.frame().progress >= 0.4) return;
		this.raycaster.setFromCamera(point, this.camera);
		const candidates = this.models.filter(
			({ projected: { min, max } }) =>
				point.x >= min.x && point.x <= max.x && point.y >= min.y && point.y <= max.y
		);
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
	}
	private move = (event: PointerEvent) => {
		if (
			this.pointer &&
			Math.hypot(event.clientX - this.pointer.x, event.clientY - this.pointer.y) > 8
		)
			this.moved = true;
		const frame = this.registration.frame();
		if (this.held || event.pointerType === 'touch' || frame.progress >= 0.4) return;
		this.pendingPointer = this.point(event);
		if (!frame.reducedMotion) this.aim.copy(this.pendingPointer).clampScalar(-1, 1);
		this.invalidate();
	};
	private hover(index?: number) {
		if (this.hovered === index) return;
		this.hovered = index;
		this.registration.onHover(index);
		this.registration.canvas.style.cursor = index === undefined ? '' : 'pointer';
	}
	private leave = () => {
		this.pendingPointer = undefined;
		// Freeze the last submitted pose, even midway through damping.
		this.aim.copy(this.motion);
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
		if (!this.pointer || this.moved || Math.abs(window.scrollY - this.pointer.scroll) > 8) return;
		this.pointer = undefined;
		const index = this.pick(this.point(event));
		if (index === undefined) return;
		// Dispatch a native anchor activation: SvelteKit, modifier keys and history keep their normal semantics.
		const link = this.registration.canvas.parentElement?.querySelector<HTMLAnchorElement>(
			`[data-hero-link="${index}"]`
		);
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
		if (!this.binding) return;
		this.highlight?.cancel();
		this.focused = undefined;
		this.registration.onHighlightControls?.(undefined);
		this.leave();
		this.cancel();
		this.registration.onReady(false);
		const canvas = this.registration.canvas;
		canvas.removeEventListener('pointermove', this.move);
		canvas.removeEventListener('pointerleave', this.leave);
		canvas.removeEventListener('pointerdown', this.down);
		canvas.removeEventListener('pointercancel', this.cancel);
		canvas.removeEventListener('click', this.click);
		for (const release of this.inputReleases.splice(0)) release();
		for (const model of this.models) model.anchor = undefined;
		this.target?.dispose();
		this.target = undefined;
		this.binding = undefined;
	}

	dispose() {
		if (this.dead) return;
		this.dead = true;
		this.unbind();
		this.outlines.forEach((outline) => outline.dispose());
		this.releaseResources();
	}

	private releaseResources() {
		this.scene.clear();
		this.solids.length = 0;
		this.instances.splice(0).forEach((instance) => instance.dispose());
		this.releases.splice(0).forEach((release) => release());
		this.owned.splice(0).forEach((value) => value.dispose());
	}
}
