import {
	BoxGeometry,
	BufferGeometry,
	DoubleSide,
	Group,
	Matrix4,
	Mesh,
	MeshBasicMaterial,
	Raycaster,
	Scene,
	type WebGPURenderer,
	Vector2,
	Vector3,
	type Object3D,
	type PerspectiveCamera
} from 'three/webgpu';
import type {
	SpatialInspectionHit,
	SpatialInspectionSession
} from '../spatial-element/spatialInspection.js';
import { InspectionOutlinePass } from './InspectionOutlinePass.js';
import { loadInspectionSurfaces } from './inspectionGeometry.js';
import type { InspectionRaycast } from './InspectionRaycast.js';

function visible(object: Object3D) {
	for (let node: Object3D | null = object; node; node = node.parent)
		if (!node.visible) return false;
	const materials = (object as Mesh).material;
	return (
		!materials ||
		(Array.isArray(materials) ? materials : [materials]).some((m) => m.visible && m.opacity > 0)
	);
}
/** Independent main-scene helpers: never descendants of the asset/fit/sequence roots. */
export class DetailInspection {
	readonly group = new Group();
	private readonly maskScene = new Scene();
	private outline?: InspectionOutlinePass;
	private accent = '#007d67';
	private session?: SpatialInspectionSession;
	private readonly regions = new Map<string, Mesh<BufferGeometry, MeshBasicMaterial>>();
	private additions?: ReadonlySet<string>;
	private stepIds?: readonly string[];
	get selectable() { return this.group.visible && !this.additions; }
	private loading?: AbortController;
	private surfacesReady = false;
	private surfaceTolerance = 0;
	private accelerated?: InspectionRaycast;
	private products: Object3D[] = [];
	private roots: Object3D[] = [];
	private readonly ray = new Raycaster();
	private readonly ndc = new Vector2();
	private warned?: SpatialInspectionSession;
	constructor(private readonly requestRender: () => void) {
		this.maskScene.add(this.group);
		this.group.matrixAutoUpdate = false;
		this.group.visible = false;
	}
	update(
		session: SpatialInspectionSession | undefined,
		model: Object3D | undefined,
		roots: Object3D[],
		frameRevision: string | undefined,
		rotation: Matrix4,
		stepIds?: readonly string[]
	) {
		if (this.session !== session) {
			// Both sections can share the same verified surfaces and acceleration
			// structures. Only the current section receives hover and selection events.
			if (session && this.session?.definition === session.definition) this.session.setAvailability(false, false);
			else this.clear();
			this.session = session;
			if (session && !this.loading && !this.regions.size) {
				this.surfacesReady = !session.definition.geometry;
				if (session.definition.geometry) this.loadSurfaces(session);
				for (const [id, target] of session.index.targets) {
					if (!target.region) continue;
					const geometry = new BoxGeometry(...target.region.size);
					const material = new MeshBasicMaterial({
						color: '#00866a',
						transparent: true,
						opacity: 0.1,
						depthWrite: false,
						toneMapped: false
					});
					const mesh = new Mesh(geometry, material);
					mesh.position.fromArray(target.region.center);

					this.group.add(mesh);
					this.regions.set(id, mesh);
				}
			}
		}
		if (this.stepIds !== stepIds) {
			this.stepIds = stepIds;
			this.additions = stepIds && new Set(stepIds);
			session?.hoverTarget();
			session?.setHoveredItem();
		}
		const ready = Boolean(
			model &&
			roots.length &&
			this.surfacesReady &&
			frameRevision === session?.definition.frameRevision
		);
		if (
			session &&
			model &&
			frameRevision !== session.definition.frameRevision &&
			this.warned !== session
		) {
			this.warned = session;
			console.warn(
				'SpatialInspectionSection: unavailable or mismatched canonical model frame.',
				session.definition.frameRevision,
				frameRevision
			);
		}
		session?.setAvailability(true, ready);
		this.group.visible = Boolean(session?.available && ready);
		if (!this.group.visible || !model) return;
		if (roots.length !== this.roots.length || roots.some((root, i) => root !== this.roots[i])) {
			this.accelerated?.clear();
			this.roots = roots;
			this.products = [];
			for (const root of roots)
				root.traverse((node) => {
					if ((node as Mesh).isMesh) this.products.push(node);
				});
		}
		model.updateWorldMatrix(true, true);
		this.group.matrix.copy(model.matrixWorld).multiply(rotation);
		this.group.matrixWorldNeedsUpdate = true;
		this.group.updateWorldMatrix(false, true);
		const state = session!.state;
		for (const [id, mesh] of this.regions) {
			const owner = session!.index.owners.get(id);
			const selected = this.additions ? this.additions.has(id) : owner === state.selectedItemId;
			const hovered = (!this.additions || selected) && owner === state.hoveredItemId;
			mesh.userData.inspectionHovered = hovered;
			mesh.visible = selected || hovered;
			mesh.userData.inspectionSelected = selected;
			mesh.material.opacity = 0; // Picking geometry is rendered only into the outline mask.

		}
	}
	pick(
		x: number,
		y: number,
		camera: PerspectiveCamera,
		width: number,
		height: number
	): SpatialInspectionHit | undefined {
		if (
			!this.group.visible ||
			!this.session?.available ||
			x < 0 ||
			y < 0 ||
			x > width ||
			y > height
		)
			return;
		camera.updateMatrixWorld();
		this.group.updateWorldMatrix(true, true);
		this.ndc.set((x / width) * 2 - 1, 1 - (y / height) * 2);
		this.ray.setFromCamera(this.ndc, camera);
		const distanceTo = (mesh: Object3D) =>
			this.accelerated
				? this.accelerated.distance(mesh, this.ray)
				: this.ray.intersectObject(mesh, false)[0]?.distance;
		const hits: { id: string; distance: number }[] = [];
		for (const id of this.additions ?? this.regions.keys()) {
			const mesh = this.regions.get(id);
			if (!mesh) continue;
			const distance = distanceTo(mesh);
			if (distance !== undefined) hits.push({ id, distance });
		}
		hits.sort((a, b) => a.distance - b.distance || a.id.localeCompare(b.id));
		const nearest = hits[0];
		if (!nearest) return;
		const occluder = Math.min(
			...this.products.filter(visible).map((mesh) => distanceTo(mesh) ?? Infinity)
		);
		// Regions are shallow visible slabs above actual terminals. No through-case picking.
		const tolerance = this.session.index.targets.get(nearest.id)?.surface
			? this.surfaceTolerance * this.group.matrixWorld.getMaxScaleOnAxis()
			: 1e-7;
		if (occluder + tolerance < nearest.distance) return;
		return { session: this.session, targetId: nearest.id };
	}
	hover(hit?: SpatialInspectionHit) {
		this.session?.hoverTarget(hit?.session === this.session ? hit.targetId : undefined);
	}
	select(hit: SpatialInspectionHit) {
		if (this.additions || hit.session !== this.session || !this.group.visible || !this.session.available) return false;
		const item = this.session.index.owners.get(hit.targetId);
		if (item && item === this.session.state.selectedItemId) {
			this.session.selectItem(undefined);
			this.requestRender();
			return true;
		}
		const handled = this.session.selectTarget(hit.targetId);
		if (handled) this.requestRender();
		return handled;
	}
	render(renderer: WebGPURenderer, scene: Scene, camera: PerspectiveCamera) {
		if (!this.group.visible || ![...this.regions.values()].some(mesh => mesh.visible)) return;
		this.outline ??= new InspectionOutlinePass();
		this.outline.render(renderer, scene, this.maskScene, camera, this.accent);
	}
	setAccent(accent: string) { this.accent = accent; }
	getRenderTargets() { return this.outline?.targets ?? []; }
	/** Only for existing visual-test diagnostics; no production DOM picking. */
	snapshot(camera: PerspectiveCamera, width: number, height: number) {
		return {
			...this.session?.state,
			outlinePass: this.outline?.stats,
			targets: [...this.regions].map(([id, mesh]) => {
				const point =
					mesh.geometry.boundingBox && this.session?.index.targets.get(id)?.surface
						? mesh.geometry.boundingBox
								.getCenter(new Vector3())
								.applyMatrix4(mesh.matrixWorld)
								.project(camera)
						: mesh.getWorldPosition(new Vector3()).project(camera);
				const x = ((point.x + 1) * width) / 2,
					y = ((1 - point.y) * height) / 2;
				return {
					id,
					itemId: this.session?.index.owners.get(id),
					x,
					y,
					opacity: mesh.material.opacity,
					outline: mesh.visible && mesh.userData.inspectionSelected ? 3 : 0,
					tinted: Boolean(mesh.visible && mesh.userData.inspectionHovered),
					pickable: this.pick(x, y, camera, width, height)?.targetId === id
				};
			}),
			visible: this.group.visible
		};
	}
	private loadSurfaces(session: SpatialInspectionSession) {
		const controller = new AbortController();
		this.loading = controller;
		void Promise.all([
			loadInspectionSurfaces(
				session.definition.geometry!,
				session.definition.frameRevision,
				controller.signal
			),
			import('./InspectionRaycast.js')
		])
			.then(([geometries, { InspectionRaycast }]) => {
				if (controller.signal.aborted || this.session?.definition !== session.definition) {
					for (const geometry of geometries.values()) geometry.dispose();
					return;
				}
				this.accelerated = new InspectionRaycast();
				const expected = [...session.index.targets.values()].filter((target) => target.surface);
				if (
					geometries.size !== expected.length ||
					expected.some((target) => !geometries.has(target.id))
				) {
					for (const geometry of geometries.values()) geometry.dispose();
					throw new Error('Inspection surface IDs do not match the definition.');
				}
				for (const [id, geometry] of geometries) {
					const mesh = new Mesh(
						geometry,
						new MeshBasicMaterial({
							color: '#00866a',
							transparent: true,
							opacity: 0.38,
							depthWrite: false,
							toneMapped: false,
							side: DoubleSide,
							polygonOffset: true,
							polygonOffsetFactor: -2,
							polygonOffsetUnits: -2
						})
					);
					mesh.visible = false;
					this.regions.set(id, mesh);
					this.group.add(mesh);
					this.surfaceTolerance = Math.max(
						this.surfaceTolerance,
						geometry.boundingSphere!.radius * 0.002
					);
				}
				this.surfacesReady = true;
				this.requestRender();
			})
			.catch((error) => {
				if (!controller.signal.aborted)
					console.warn('SpatialInspectionSection: surface geometry unavailable.', error);
			});
	}
	clear() {
		this.accelerated?.clear();
		this.accelerated = undefined;
		this.loading?.abort();
		this.loading = undefined;
		this.surfacesReady = false;
		this.surfaceTolerance = 0;
		this.session?.setAvailability(false, false);
		this.session = undefined;
		this.additions = this.stepIds = undefined;
		for (const mesh of this.regions.values()) {

			mesh.geometry.dispose();
			mesh.material.dispose();
		}
		this.outline?.dispose(); this.outline = undefined;
		this.group.clear();
		this.regions.clear();
		this.group.visible = false;
		this.products = [];
		this.roots = [];
	}
	dispose() {
		this.clear();
		this.group.removeFromParent();
	}
}
