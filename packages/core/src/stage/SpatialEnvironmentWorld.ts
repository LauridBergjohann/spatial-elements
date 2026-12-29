import * as THREE from 'three/webgpu';
import { getGroundProjectedNormal } from 'three/addons/tsl/utils/GroundedSkybox.js';
import {
	backgroundBlurriness,
	backgroundRotation,
	normalWorldGeometry,
	pmremTexture,
	screenUV,
	vec4,
	materialColor,
	modelWorldMatrixInverse,
	mix,
	smoothstep,
	varying,
	uniform,
	texture as sample,
	uv,
	vec2,
	cameraPosition,
	cubeTexture,
	float,
	mat3,
	positionWorld,
	vec3
} from 'three/tsl';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type {
	SpatialEnvironment,
	SpatialHeroPose,
	SpatialPlacement
} from '../spatial-element/spatialHero.js';
import type {
	SpatialElementAssetManager,
	SpatialElementAssetInstance
} from '../catalog/assets/SpatialElementAssetManager.js';
import type { EnvironmentCache } from '../catalog/EnvironmentCache.js';
import { RoomFocus } from './RoomFocus.js';
import { resolveEnvironmentTheme, type EnvironmentLighting } from './environmentTheme.js';
import { isMesh } from './stageSceneUtils.js';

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

export function pose(root: THREE.Object3D, pose: SpatialHeroPose) {
	root.position.fromArray(pose.position ?? [0, 0, 0]);
	root.rotation.set(...(pose.rotation ?? [0, 0, 0]));
	if (typeof pose.scale === 'number') root.scale.setScalar(pose.scale);
	else root.scale.fromArray(pose.scale ?? [1, 1, 1]);
}

export function createContact(
	shadowTexture: THREE.Texture | undefined,
	ground: boolean,
	placement: SpatialPlacement,
	bounds: THREE.Box3,
	owned: { dispose(): void }[],
	atlas?: { map: THREE.Texture; columns: number }
) {
	const tile = placement.shadowTile;
	const baked = !!atlas && !!tile && tile.index >= 0 && tile.index < atlas.columns;
	if (!shadowTexture || (!baked && placement.contacts?.length === 0)) return;
	const extent = bounds.getSize(new THREE.Vector3()),
		center = bounds.getCenter(new THREE.Vector3());
	const material = new THREE.MeshBasicMaterial({
		map: baked ? atlas.map : shadowTexture,
		opacity: baked ? 1 : ground ? 0.35 : 1,
		// Separate the decal from the receiver even on mobile depth buffers.
		polygonOffset: true,
		polygonOffsetUnits: -3,
		transparent: true,
		depthWrite: false,
		toneMapped: false
	});
	const plane = new THREE.PlaneGeometry();
	const contact = new THREE.Group();
	const feet = placement.contacts;
	const pad = (x: number, z: number, w: number, d: number) => {
		const patch = new THREE.Mesh(plane, material);
		patch.scale.set(w, d, 1);
		patch.rotation.x = -Math.PI / 2;
		patch.position.set(x, placement.restOnSurface ? 0 : bounds.min.y, z);
		contact.add(patch);
	};
	if (baked) {
		const coords = plane.attributes.uv;
		for (let i = 0; i < coords.count; i++)
			coords.setX(i, (coords.getX(i) + tile.index) / atlas.columns);
		// The offset is measured in the baked pose. The contact group follows live rotation.
		const yaw = tile.bakedYaw ?? placement.rotation?.[1] ?? 0;
		const [x, z] = tile.offset;
		pad(
			x * Math.cos(yaw) - z * Math.sin(yaw),
			x * Math.sin(yaw) + z * Math.cos(yaw),
			tile.size,
			tile.size
		);
	} else if (feet) {
		material.opacity = 0.9;
		for (const [x, z, diameter] of feet) pad(x, z, diameter, diameter);
	} else pad(center.x, center.z, extent.x * 1.85, extent.z * 1.45);

	owned.push(material, plane);
	return contact;
}

export function placeContact(
	group: THREE.Group,
	placement: SpatialPlacement,
	active: SpatialHeroPose
) {
	pose(
		group,
		placement.restOnSurface ? { ...active, rotation: [0, active.rotation?.[1] ?? 0, 0] } : active
	);
	group.position.y += 0.0002;
}

// A cache scoped to a renderer, never to a URL alone. A lease is held by each
// mounted or suspended owner. Release on cancellation also covers late loads.
const worlds = new WeakMap<EnvironmentCache, Map<string, SpatialEnvironmentWorld>>();
export function signature(value: unknown): string {
	return JSON.stringify(value, (_, v) =>
		v && typeof v === 'object' && !Array.isArray(v)
			? Object.fromEntries(
					Object.keys(v)
						.sort()
						.map((k) => [k, v[k]])
				)
			: v
	);
}
export function acquireWorld(
	env: SpatialEnvironment,
	assets: SpatialElementAssetManager,
	cache: EnvironmentCache,
	spatialElementId?: string,
	omitSupport = false,
	preview = false
) {
	let entries = worlds.get(cache);
	if (!entries) worlds.set(cache, (entries = new Map()));
	let key = signature(env);
	// A hero lease already includes its tray. A direct, surface-free detail
	// only needs the lighting and backdrop, even during speculative loading.
	if (omitSupport && !env.groundProjection && !entries.has(key)) {
		env = { ...env, surface: undefined, objects: undefined };
		key = signature(env);
	}
	if (
		spatialElementId &&
		!entries.has(key) &&
		env.objects?.some((o) => o.spatialElementId && o.spatialElementId !== spatialElementId)
	) {
		env = {
			...env,
			objects: env.objects.filter(
				(o) => !o.spatialElementId || o.spatialElementId === spatialElementId
			)
		};
		key = signature(env);
	}
	let world = entries.get(key);
	if (!world) {
		world = new SpatialEnvironmentWorld(env, assets, cache, preview);
		entries.set(key, world);
	}
	const value = world;
	value.refs++;
	let released = false;
	return {
		value,
		release() {
			if (released) return;
			released = true;
			if (!--value.refs) {
				entries.delete(key);
				value.dispose();
			}
		}
	};
}
export class SpatialEnvironmentWorld {
	refs = 0;
	readonly scene = new THREE.Scene();
	readonly support = new THREE.Group();
	groundRoom?: THREE.Scene;
	readonly lights: THREE.DirectionalLight[] = [];
	readonly wideShadows: boolean;
	readonly accessories = new Map<THREE.Object3D, string>();
	readonly solids: THREE.Object3D[] = [];
	readonly loaded: Promise<void>;
	ready = false;
	shadowTexture?: THREE.Texture;
	shadowAtlas?: { map: THREE.Texture; columns: number };
	focus?: RoomFocus;
	private readonly roomNodes: THREE.Group[] = [];
	private readonly roomBounds = new THREE.Box3();
	private roomScale = 1;

	/** The model and support stay in their authored frame. Use a single scale for
	 * all architecture, including objects in the separate room blur pass. */
	fitCamera(camera: THREE.PerspectiveCamera, target: THREE.Vector3, distance?: number) {
		if (!this.roomNodes.length) return;
		const { min, max } = this.roomBounds;
		const radius = this.env.roomRadius ?? Math.min(-min.x, max.x, -min.z, max.z);
		if (!(radius > 0) || !Number.isFinite(radius)) return;
		const half = Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV()) / 2);
		const guard = camera.near * Math.hypot(1, half, half * camera.aspect) + Math.max(0, this.env.padding ?? 0);
		const horizontal = Math.max(Math.hypot(camera.position.x, camera.position.z),
			Math.hypot(target.x, target.z) + (distance ?? camera.position.distanceTo(target)));
		const ceiling = max.y > 0 ? (camera.position.y + guard) / max.y : 1;
		const scale = Math.max(1, Math.ceil(100 * Math.max((horizontal + guard) / radius, ceiling)) / 100);
		if (!Number.isFinite(scale) || this.roomScale === scale) return;
		this.roomScale = scale;
		for (const node of this.roomNodes) node.scale.setScalar(scale);
		this.focus?.invalidate();
		this.invalidateShadows();
	}

	private instances: SpatialElementAssetInstance[] = [];
	private releases: (() => void)[] = [];
	private owned: { dispose(): void }[] = [];
	private cancelled = false;
	constructor(
		readonly env: SpatialEnvironment,
		private assets: SpatialElementAssetManager,
		private environments: EnvironmentCache,
		private preview = false
	) {
		this.variants = [resolveEnvironmentTheme(env, false), resolveEnvironmentTheme(env, true)];
		this.wideShadows = !!env.groundProjection || env.surface?.kind === 'floor';
		this.loaded = this.load();
	}
	private surfaceMaterial?: THREE.MeshStandardMaterial | THREE.MeshStandardNodeMaterial;
	private readonly variants: [EnvironmentLighting, EnvironmentLighting];
	private active?: EnvironmentLighting;
	private readonly finishes = new Map<THREE.MeshBasicMaterial, THREE.Color>();
	private applyBake?: (lighting: EnvironmentLighting) => void;
	get lighting() {
		return this.active ?? this.variants[0];
	}
	private setLighting(next: EnvironmentLighting) {
		if (next === this.active) return;
		this.active = next;
		if (this.shadowAtlas && this.env.surface?.shadowAtlas?.themeRows) {
			this.shadowAtlas.map.offset.y = next === this.variants[1] ? 0 : 0.5;
		}
		this.setLights(next.lights);
		for (const [material, base] of this.finishes) {
			const tint = next.roomMaterials[material.name];
			material.color.copy(base);
			if (tint) material.color.multiply(new THREE.Color(tint.color)).multiplyScalar(tint.intensity ?? 1);
		}
		const floor = this.surfaceMaterial;
		if (floor) {
			floor.color.set(next.color).multiplyScalar(next.support);
			floor.roughness = next.roughness;
			if (floor.envMap && this.env.surface?.panoramaIntensity === undefined)
				floor.envMapIntensity = next.reflectionIntensity ?? next.intensity;
			this.applyBake?.(next);
		}
		this.focus?.setIntensity(next.support);
		if (this.env.themes) this.focus?.syncLighting(next);
	}
	underView?: THREE.Texture;
	mount(scene: THREE.Scene, dark = false) {
		const lighting = this.variants[dark ? 1 : 0];
		this.setLighting(lighting);
		this.applyEnvironment(scene);
		if (this.support.parent !== scene) {
			scene.add(this.support);
			// Layer 30 isolates the support pass during a fade. Keep the product
			// on layer 0 for the shared directional shadow map.
			this.support.traverse((node) => node.layers.enable(30));
			this.invalidateShadows();
		}
		for (const light of this.lights) if (light.parent !== scene) scene.add(light);
	}
	/** Also used by a second light rig without reparenting the shared support. */
	applyEnvironment(scene: THREE.Scene) {
		const lighting = this.lighting;
		scene.backgroundIntensity = lighting.backgroundIntensity;
		scene.backgroundNode = this.scene.backgroundNode;
		scene.environment = this.scene.environment;
		scene.environmentRotation.copy(this.scene.environmentRotation);
		scene.environmentIntensity = lighting.intensity;
		scene.background = this.scene.background;
		scene.backgroundRotation.copy(this.scene.backgroundRotation);
		scene.backgroundBlurriness = this.scene.backgroundBlurriness;
	}
	invalidateShadows() {
		for (const light of this.lights) if (light.castShadow) light.shadow.needsUpdate = true;
	}
	dispose() {
		this.cancelled = true;
		this.upgrades.length = 0;
		this.support.removeFromParent();
		this.support.clear();
		this.groundRoom?.clear();
		this.setLights([]);
		this.instances.splice(0).forEach((i) => i.dispose());
		this.releases.splice(0).forEach((r) => r());
		this.owned.splice(0).forEach((v) => v.dispose());
	}
	private upgrades: (() => Promise<void>)[] = [];
	private upgrade?: Promise<void>;
	/** Keep the mounted room and all bindings while promoting the card's surface. */
	async refineSurface() {
		await this.loaded;
		if (this.cancelled || !this.preview) return;
		this.upgrade ??= Promise.allSettled(this.upgrades.splice(0).map((upgrade) => upgrade())).then(() => {
			this.preview = false;
		});
		await this.upgrade;
	}

	private setLights(list: EnvironmentLighting['lights']) {
		while (this.lights.length > list.length) {
			const node = this.lights.pop()!;
			node.removeFromParent();
			node.dispose();
		}
		for (const [i, light] of list.entries()) {
			const node = this.lights[i] ??= new THREE.DirectionalLight();
			node.color.set(light.color ?? '#ffffff');
			node.intensity = light.intensity;
			node.position.fromArray(light.position);
			node.castShadow = light.castShadow ?? false;
			node.layers.enable(30);
			node.shadow.camera.layers.enable(30);
			const span = this.wideShadows ? 6 : 1;
			node.shadow.mapSize.setScalar(this.wideShadows ? 2048 : 1024);
			Object.assign(node.shadow.camera, {
				left: -span, right: span, top: span, bottom: -span,
				near: 0.01, far: this.wideShadows ? 24 : 10
			});
			node.shadow.camera.updateProjectionMatrix();
			node.shadow.bias = -0.00005;
			node.shadow.normalBias = 0.0005;
			node.shadow.radius = this.wideShadows ? 5 : 2;
			node.shadow.autoUpdate = false;
			node.shadow.needsUpdate = node.castShadow;
		}
	}

	private async load() {
		const env = this.env;
		this.scene.environmentIntensity = env.intensity ?? 1;
		const panorama = env.background && /\.(?:hdr|loghdr\.webp)(?:[?#]|$)/i.test(env.background);
		const ground = env.groundProjection;
		this.scene.environmentRotation.y = panorama && !ground ? 0 : (env.rotation ?? 0);
		this.scene.backgroundRotation.y = env.rotation ?? 0;
		this.scene.backgroundBlurriness = env.backgroundBlur ?? 0.12;
		const jobs: Promise<unknown>[] = [];
		let panoramaMap: THREE.Texture | undefined;
		if (env.hdr) {
			const lease = this.environments.acquire(env.hdr, this.preview && !ground && env.background !== 'hdr');
			this.releases.push(lease.release);
			jobs.push(
				lease.ready.then((value) => {
					if (this.cancelled) return;
					this.scene.environment = value.target.texture;
					this.underView = value.source;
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
			if (
				ground.wallRadius !== undefined &&
				!(ground.wallRadius > 0 && ground.wallRadius <= ground.radius)
			)
				throw new Error('The wall radius must be positive and within the panorama radius.');
			const lease = this.environments.acquireCube(url, ground.resolution);
			this.releases.push(lease.release);
			jobs.push(
				lease.ready.then(({ texture }) => {
					if (this.cancelled) return;
					// A floor under an infinitely distant sky stretches nearby columns onto
					// the ground. Project from the original lens onto a capped cylinder
					// instead. The cap and wall share their UV direction at the seam.
					const wall = ground.wallRadius;
					const normal = wall
						? positionWorld.sub(vec3(0, ground.captureHeight, 0)).normalize()
						: getGroundProjectedNormal(float(ground.radius), float(ground.captureHeight));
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
					const shell = wall
						? new THREE.CylinderGeometry(wall, wall, ground.radius, 128).translate(
								0,
								ground.radius / 2,
								0
							)
						: geometry;
					if (shell !== geometry) this.owned.push(shell);
					const mesh = new THREE.Mesh(shell, material);
					mesh.renderOrder = -1;
					this.support.add(mesh);
					this.owned.push(geometry, material);

					// Sample the same cube and azimuth without intersecting the floor.
					// A coarser mip softens the transition and avoids another PMREM.
					const room = new THREE.MeshBasicNodeMaterial();
					room.side = THREE.BackSide;
					room.depthWrite = false;
					room.toneMapped = material.toneMapped;
					const ray = positionWorld.sub(cameraPosition).normalize();
					const level = Math.max(0, Math.log2(ground.resolution ?? 512) - 5);
					room.colorNode = cubeTexture(texture, mat3(rotation).mul(ray)).level(float(level));
					const backdrop = new THREE.Mesh(geometry, room);
					backdrop.layers.set(30);
					this.groundRoom = new THREE.Scene();
					this.groundRoom.add(backdrop);
					this.owned.push(room);
				})
			);
			// A transparent receiver preserves the photographed floor under the products.
			const plane = new THREE.PlaneGeometry(ground.radius * 2, ground.radius * 2);
			const shadow = new THREE.ShadowMaterial({ opacity: 0.42, depthWrite: false });
			const floor = new THREE.Mesh(plane, shadow);
			floor.rotation.x = -Math.PI / 2;
			floor.receiveShadow = true;
			this.support.add(floor);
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
		const shadowTexture = (this.shadowTexture =
			env.surface || ground ? contactTexture() : undefined);
		if (shadowTexture) this.owned.push(shadowTexture);
		// Legacy captures keep the unscaled rig. Dimming happens after their blur.
		if (!env.themes) this.setLights(this.variants[0].lights);
		let tabletop: THREE.MeshStandardMaterial | THREE.MeshStandardNodeMaterial | undefined;
		let slab: THREE.Mesh | undefined;
		if (env.surface && !ground) {
			const surface = env.surface;
			if (surface.shadowAtlas) {
				// Hero items can finish loading first. Provide their shared texture
				// immediately, then wait for its image before rendering the world.
				const { texture, columns } = surface.shadowAtlas;
				const loader = new THREE.TextureLoader();
				jobs.push(
					new Promise<void>((resolve, reject) => {
						const map = loader.load(texture, () => resolve(), undefined, reject);
						map.colorSpace = THREE.SRGBColorSpace;
						map.anisotropy = 4;
						if (surface.shadowAtlas?.themeRows) {
							map.repeat.y = 0.5;
							map.offset.y = this.active === this.variants[1] ? 0 : 0.5;
						}
						this.shadowAtlas = { map, columns };
						this.owned.push(map);
					})
				);
			}
			const lens = env.depthOfField;
			const room = surface.kind === 'floor' || env.objects?.some((o) => o.layer === 'room');
			if (lens && room && lens.radius > 0 && lens.far > lens.near) {
				this.focus = new RoomFocus(lens, this.support);
				this.owned.push(this.focus);
			}
			const Material =
				(this.focus && surface.kind === 'floor') || surface.detailMap || surface.bakedLight
					? THREE.MeshStandardNodeMaterial
					: THREE.MeshStandardMaterial;
			const material = new Material({
				color: surface.color ?? '#ffffff',
				roughness: surface.roughness ?? 0.65
			});
			tabletop = this.surfaceMaterial = material;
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
			slab = mesh;
			this.support.add(mesh);
			this.solids.push(mesh);
			this.owned.push(material, geometry);
			const detail = surface.detailMap;
			let bake: THREE.TextureNode | undefined;
			let illumination: THREE.Node<'vec3'> | undefined;
			if (surface.bakedLight && surface.texture && material instanceof THREE.MeshStandardNodeMaterial) {
				// One linear mask feeds both the foreground and the distant slab.
				// Swapping weights never replaces a texture or shader on theme changes.
				const source = bake = sample(new THREE.Texture());
				const pool = uniform(new THREE.Color()), paint = uniform(new THREE.Color()), gaps = uniform(0);
				const coverage = this.variants.some(v => v.bakedLight?.segmented)
					? source.a.oneMinus().mul(mix(float(1), source.b, gaps))
					: source.a.oneMinus();
				// Paint shares the slab's diffuse irradiance and local lighting.
				// Its albedo stays yellow even when the floor tint is cool.
				const reflectWalls = surface.kind === 'floor' && !thickness &&
					this.variants.some(v => v.bakedLight?.wallReflection && (v.bakedLight.reflectionHeight ?? 0) > 0);
				material.colorNode = reflectWalls
					? mix(materialColor.rgb, paint.mul(materialColor.g.sqrt().mul(1.7)), coverage).mul(source.r)
					: mix(materialColor.rgb.mul(source.r), paint, coverage);
				const lightHeight = uniform(0), wallTint = uniform(new THREE.Color());
				let light = source.g;
				let reflection: THREE.Node<'vec3'> | undefined;
				if (surface.kind === 'floor' && !thickness && this.variants.some(v => (v.bakedLight?.reflectionHeight ?? 0) > 0)) {
					// Intersect the reflected view ray with the ceiling in slab space.
					// The lamp footprint already lives in G. One extra filtered lookup
					// lets the highlight follow the eye without another render target.
					const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1));
					const origin = eye.xy.div(vec2(width, depth)).add(0.5);
					const hit = varying(uv().add(uv().sub(origin).mul(lightHeight.div(eye.z.max(0.05)))));
					const offset = hit.sub(0.5).abs();
					const fade = smoothstep(0.45, 0.5, offset.x.max(offset.y)).oneMinus();
					const amount = varying(smoothstep(0, 0.15, eye.z).mul(lightHeight.sign()));
					// Satin floors reflect most strongly at grazing angles. From
					// overhead leave just the diffuse pools beneath the fixtures.
					const incidence = cameraPosition.sub(positionWorld).normalize().y;
					const sheen = smoothstep(0.15, 0.8, incidence).oneMinus().mul(1.75);
					const lamps = source.sample(hit).g.mul(fade).mul(amount).mul(sheen);
					if (reflectWalls) {
						// Intersect the reflected ray with the first wall of the rectangular
						// room. Sample its perimeter profile in the same UV space as the bake.
						// A broad vertical lobe represents frosted windows on satin flooring.
						const ray = varying(uv().sub(origin));
						const edge = vec2(0.5).sub(uv().sub(0.5).mul(ray.sign()));
						const travel = edge.div(ray.abs().max(0.00001));
						const t = travel.x.min(travel.y);
						const wall = uv().add(ray.mul(t)).clamp(0.005, 0.995);
						const h = varying(eye.z.div(lightHeight.max(0.01))).mul(t);
						const lobe = smoothstep(0, 0.68, h).mul(smoothstep(0.95, 2.85, h).oneMinus());
						// Only broad gradients are stored at the rim. A fixed mip
						// avoids anisotropic taps and unstable derivatives at corners.
						const band = source.sample(wall).level(float(2)).b.mul(lobe).mul(amount).mul(sheen);
						reflection = wallTint.mul(band).mul(coverage.oneMinus());
						// Spread light beneath the fixtures. Only a fraction of
						// each emitter survives the rough specular reflection.
						light = source.g.mul(0.38).add(lamps.mul(0.45));
					} else light = light.add(lamps);
				}
				illumination = pool.mul(light);
				if (reflection) illumination = illumination.add(reflection);
				material.emissiveNode = illumination;
				this.applyBake = ({ bakedLight }) => {
					if (!bakedLight) return;
					pool.value.set(bakedLight.lightColor);
					paint.value.set(bakedLight.overlayColor);
					lightHeight.value = Math.max(0, bakedLight.reflectionHeight ?? 0);
					wallTint.value.set(bakedLight.wallReflection ?? 0);
					gaps.value = bakedLight.segmented ? 1 : 0;
				};
			}
			if (detail && detail.size > 0 && material instanceof THREE.MeshStandardNodeMaterial) {
				jobs.push(
					this.texture(detail.texture, false).then((map) => {
						if (this.cancelled) return;
						map.wrapS = map.wrapT = THREE.RepeatWrapping;
						map.anisotropy = 4;
						const grain = sample(
							map,
							uv().mul(vec2(width / detail.size, depth / detail.size))
						).r.mul(2);
						// Apply in linear colour space, leaving the slab and its shadows continuous.
						material.colorNode = (material.colorNode ?? materialColor).mul(grain);
						if (illumination) material.emissiveNode = illumination.mul(grain);
					})
				);
			}
			for (const name of ['texture', 'normalMap', 'roughnessMap'] as const) {
				const url = surface[name];
				if (!url) continue;
				const key = name === 'texture' ? 'map' : name;
				const small = this.preview && surface.previewMaps?.[name];
				const install = async (path: string) => {
					const mask = key === 'map' ? bake : undefined;
					const texture = await this.texture(path, key === 'map' && !mask);
					if (this.cancelled) return;
					texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
					texture.repeat.fromArray(surface.textureRepeat ?? [1, 1]);
					texture.anisotropy = 8;
					const previous = mask ? mask.value : material[key];
					if (mask) mask.value = texture;
					else material[key] = texture;
					if (this.ready) this.focus?.syncMaps(material);
					if (previous) {
						const index = this.owned.indexOf(previous);
						if (index >= 0) this.owned.splice(index, 1);
						previous.dispose();
					}
				};
				if (small && small !== url) {
					jobs.push(install(small).then(
						() => { if (!this.cancelled) this.upgrades.push(() => install(url)); },
						() => { if (!this.cancelled) return install(url); }
					));
				} else jobs.push(install(url));
			}
		}

		for (const object of env.objects ?? []) {
			const lease = this.assets.acquire(object.resource);
			this.releases.push(lease.release);
			const map = object.lightMap;
			jobs.push(
				lease.createInstance().then(async (instance) => {
					if (this.cancelled) {
						instance.dispose();
						return;
					}
					this.instances.push(instance);
					const lightMap = map && !object.baked ? await this.texture(map.texture, false) : undefined;
					if (this.cancelled) return;
					if (lightMap) {
						lightMap.flipY = false;
						lightMap.channel = map?.channel ?? 1;
					}
					const copies = new Map<THREE.Material, THREE.Material>();
					const finish = (material: THREE.Material) => {
						const existing = copies.get(material);
						if (existing) return existing;
						let copy: THREE.Material = material;
						if (material instanceof THREE.MeshStandardMaterial && object.baked) {
							copy = new THREE.MeshBasicMaterial({
								name: material.name, color: material.color, map: material.map,
								side: material.side, vertexColors: material.vertexColors,
								transparent: material.transparent, opacity: material.opacity,
								alphaMap: material.alphaMap, alphaTest: material.alphaTest,
								depthWrite: material.depthWrite, toneMapped: false
							});
						} else if (material instanceof THREE.MeshStandardMaterial && lightMap) {
							const lit = material.clone();
							lit.lightMap = lightMap;
							lit.lightMapIntensity = map?.intensity ?? 1;
							copy = lit;
						}
						if (copy instanceof THREE.MeshBasicMaterial &&
							this.variants.some(v => Object.hasOwn(v.roomMaterials, material.name))) {
							const tint = copy === material ? copy.clone() : copy;
							this.finishes.set(tint, tint.color.clone());
							copy = tint;
						}
						if (copy !== material) this.owned.push(copy);
						copies.set(material, copy);
						return copy;
					};
					pose(instance.scene, object);
					instance.scene.traverse((node) => {
						if (!isMesh(node)) return;
						node.castShadow = object.castShadow ?? !object.baked;
						node.receiveShadow = object.receiveShadow ?? !object.baked;
						node.material = Array.isArray(node.material) ? node.material.map(finish) : finish(node.material);
					});
					const architecture = object.layer ? object.layer === 'room' : env.surface?.kind === 'floor';
					let root: THREE.Object3D = instance.scene;
					if (this.env.fit === 'camera-orbit' && architecture && !object.spatialElementId) {
						const group = new THREE.Group();
						group.add(root);
						this.roomNodes.push(group);
						this.roomBounds.expandByObject(group);
						root = group;
					}
					if (this.focus && architecture && !object.spatialElementId) {
						this.focus.scene.add(root);
						return;
					}
					if (object.spatialElementId) this.accessories.set(root, object.spatialElementId);
					this.support.add(root);
					this.solids.push(root);
				})
			);
		}
		await Promise.all(jobs);
		if (!this.cancelled) {
			const probe = env.panoramaProjection;
			if (panoramaMap && probe && probe.radius > 0) {
				// Intersect the live camera ray with the room around the original
				// capture point. Limit displacement during long camera flights.
				const offset = cameraPosition.sub(vec3(0, probe.height, 0));
				const origin = offset.div(offset.length().div(0.8).max(probe.radius));
				const ray = normalWorldGeometry;
				const b = origin.dot(ray);
				const distance = b.mul(b).add(1).sub(origin.dot(origin)).sqrt().sub(b);
				const direction = backgroundRotation.mul(vec4(origin.add(ray.mul(distance)), 0)).xyz;
				this.scene.backgroundNode = pmremTexture(panoramaMap, direction, backgroundBlurriness);
				this.owned.push(this.scene.backgroundNode);
			} else if (this.scene.background instanceof THREE.Texture && !panoramaMap && !ground) {
				// Flat backplates have no PMREM. Bias their existing mip chain instead.
				this.scene.backgroundBlurriness = env.backgroundBlur ?? 0;
				this.scene.backgroundNode = sample(this.scene.background, screenUV.flipY())
					.bias(backgroundBlurriness.mul(5));
				this.owned.push(this.scene.backgroundNode);
			}
			// Share the cached panorama without changing reflections on the products.
			if (tabletop && panoramaMap && env.surface?.panoramaIntensity !== undefined) {
				tabletop.envMap = panoramaMap;
				tabletop.envMapIntensity = env.surface.panoramaIntensity;
				tabletop.envMapRotation.copy(this.scene.backgroundRotation);
			}
			else if (tabletop && this.scene.environment && this.variants.some(v => v.reflectionIntensity !== undefined)) {
				tabletop.envMap = this.scene.environment;
				tabletop.envMapRotation.copy(this.scene.environmentRotation);
			}
			if (this.focus && env.surface?.kind === 'floor' && slab && tabletop instanceof THREE.MeshStandardNodeMaterial)
				this.focus.addFloor(slab, tabletop, this.scene, env.lights ?? []);
			this.ready = true;
		}
	}
	private async texture(url: string, color = true) {
		const texture = await new THREE.TextureLoader().loadAsync(url);
		// Defer the first draw until compressed images are decoded off the render path.
		// Some browsers reject decode on a loaded SVG, which remains a valid source.
		if (!this.cancelled && texture.image?.decode) await texture.image.decode().catch(() => {});
		texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
		if (this.cancelled) texture.dispose();
		else this.owned.push(texture);
		return texture;
	}
}
