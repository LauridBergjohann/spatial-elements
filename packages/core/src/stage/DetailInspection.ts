import { HighlightMotion } from './highlightMotion.js';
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
	SpatialInspectionTarget,
	SpatialInspectionSession
} from '../spatial-element/spatialInspection.js';
import { hoverWidth, selectionWidth } from './outlineStroke.js';
import { InspectionOutlinePass } from './InspectionOutlinePass.js';
import { loadInspectionSurfaces } from './inspectionGeometry.js';
import type { InspectionRaycast } from './InspectionRaycast.js';

function writesDepth(material: import('three/webgpu').Material) {
	return material.visible && material.opacity > 0 && material.depthWrite;
}
// The complete model is the same as the last real step, but has no new
// placements. Keep its identity distinct even from a step with no additions.
export const assemblyOverview: readonly string[] = Object.freeze([]);

function visible(object: Object3D) {
	for (let node: Object3D | null = object; node; node = node.parent)
		if (!node.visible) return false;
	const materials = (object as Mesh).material;
	return (
		!materials || (Array.isArray(materials) ? materials.some(writesDepth) : writesDepth(materials))
	);
}
/** Independent main-scene helpers: never descendants of the asset/fit/sequence roots. */
export class DetailInspection {
	readonly group = new Group();
	private readonly maskScene = new Scene();
	private outline?: InspectionOutlinePass;
	private accent = '#007d67';
	private session?: SpatialInspectionSession;
	private cachedDefinition?: SpatialInspectionSession['definition'];
	// Only the sidedness is needed for raycasts. The mask pass supplies its own shader.
	private readonly hitMaterial = new MeshBasicMaterial({ side: DoubleSide });
	private readonly regions = new Map<string, Mesh<BufferGeometry, MeshBasicMaterial>>();
	private additions?: ReadonlySet<string>;
	private built?: ReadonlySet<string>;
	private stepIds?: readonly string[];
	get selectable() {
		return this.group.visible;
	}
	private readonly selection = new HighlightMotion<string>();
	private readonly preview = new HighlightMotion<string | SpatialInspectionTarget>();
	private readonly active = new Set<Mesh>();
	private maskSelected?: string;
	private maskPreview?: string | SpatialInspectionTarget;
	private resetMask() {
		this.selection.reset();
		this.preview.reset();
		this.maskSelected = this.maskPreview = undefined;
		for (const mesh of this.active) mesh.visible = false;
		this.active.clear();
	}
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
		const changed = this.session !== session;
		if (changed) {
			this.resetMask();
			// Both sections can share the same verified surfaces and acceleration
			// structures. Only the current section receives hover and selection events.
			// Park one completed surface set when leaving the guide.
			// A pending load must still be aborted when its last owner leaves.
			const reuse = session
				? this.cachedDefinition === session.definition
				: this.surfacesReady && !!this.stepIds;
			if (reuse) this.session?.setAvailability(false, false);
			else this.clear(false);
			this.session = session;
			if (session && !this.loading && !this.regions.size) {
				this.cachedDefinition = session.definition;
				this.surfacesReady = !session.definition.geometry;
				if (session.definition.geometry) this.loadSurfaces(session);
				for (const [id, target] of session.index.targets) {
					if (!target.region) continue;
					const geometry = new BoxGeometry(...target.region.size);
					const mesh = new Mesh(geometry, this.hitMaterial);
					mesh.position.fromArray(target.region.center);

					mesh.visible = false;
					this.group.add(mesh);
					this.regions.set(id, mesh);
				}
			}
		}
		if (changed || this.stepIds !== stepIds) {
			this.resetMask();
			if (!changed && this.stepIds && stepIds) session?.enterStep(stepIds);
			this.stepIds = stepIds;
			this.additions = stepIds && new Set(stepIds);
			// Limit raycasts to physically installed placements. Only the current
			// additions participate in tray grouping and group selection.
			const steps = session?.definition.assemblySteps;
			const current =
				stepIds && steps
					? stepIds === assemblyOverview
						? steps.length - 1
						: steps.indexOf(stepIds)
					: -1;
			this.built =
				steps && current >= 0 ? new Set(steps.slice(0, current + 1).flat()) : this.additions;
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
		model.updateWorldMatrix(true, false);
		this.group.matrix.copy(model.matrixWorld).multiply(rotation);
		this.group.matrixWorldNeedsUpdate = true;
		this.group.updateWorldMatrix(false, false);
	}
	animate(now: number, reduced: boolean) {
		if (!this.group.visible || !this.session) return false;
		const state = this.session.state;
		const selecting = this.selection.update(state.selectedItemId, now, reduced, true);
		const target = state.hoveredTargetId;
		const prior =
			target && this.additions && !this.additions.has(target)
				? this.session.index.targets.get(target)
				: undefined;
		const previewing = this.preview.update(prior ?? state.hoveredItemId, now, reduced);
		const selected = this.selection.id;
		const preview = this.preview.id;
		if (selected !== this.maskSelected || preview !== this.maskPreview) {
			this.maskSelected = selected;
			this.maskPreview = preview;
			for (const mesh of this.active) mesh.visible = false;
			this.active.clear();
			const mark = (item: string | SpatialInspectionTarget | undefined, selection: boolean) => {
				if (!item) return;
				const group = typeof item === 'string';
				const targets = group ? this.session!.index.items.get(item)!.targetIds : [item.id];
				for (const id of targets) {
					if (group && this.additions && !this.additions.has(id)) continue;
					const mesh = this.regions.get(id);
					if (!mesh) continue;
					mesh.userData.inspectionSelected = selection;
					mesh.visible = true;
					this.active.add(mesh);
				}
			};
			// A changing preview must not reorder or displace selection slots.
			mark(selected, true);
			if (preview !== selected) mark(preview, false);
		}
		return selecting || previewing;
	}
	emptyHit(): SpatialInspectionHit | undefined {
		return this.group.visible && this.session?.state.selectedItemId
			? { session: this.session, targetId: '' }
			: undefined;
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
		this.group.updateWorldMatrix(true, false);
		this.ndc.set((x / width) * 2 - 1, 1 - (y / height) * 2);
		this.ray.setFromCamera(this.ndc, camera);
		const distanceTo = (mesh: Object3D) =>
			this.accelerated
				? this.accelerated.distance(mesh, this.ray)
				: this.ray.intersectObject(mesh, false)[0]?.distance;
		let closest = Infinity,
			target: string | undefined;
		for (const id of this.built ?? this.regions.keys()) {
			const mesh = this.regions.get(id);
			if (!mesh) continue;
			mesh.updateWorldMatrix(false, false);
			const distance = distanceTo(mesh);
			if (
				distance !== undefined &&
				(distance < closest || (distance === closest && target && id.localeCompare(target) < 0))
			) {
				closest = distance;
				target = id;
			}
		}
		if (!target) return;
		// Regions are shallow visible slabs above actual terminals. No through-case picking.
		const tolerance = this.session.index.targets.get(target)?.surface
			? this.surfaceTolerance * this.group.matrixWorld.getMaxScaleOnAxis()
			: 1e-7;
		for (const mesh of this.products) {
			if (visible(mesh) && (distanceTo(mesh) ?? Infinity) + tolerance < closest) return;
		}
		return { session: this.session, targetId: target };
	}
	hover(hit?: SpatialInspectionHit) {
		this.session?.hoverTarget(hit?.session === this.session ? hit.targetId : undefined);
	}
	select(hit: SpatialInspectionHit) {
		if (hit.session !== this.session || !this.group.visible || !this.session.available)
			return false;
		if (!hit.targetId) {
			this.session.selectItem();
			this.requestRender();
			return true;
		}
		if (this.additions && !this.additions.has(hit.targetId)) {
			if (!this.built?.has(hit.targetId) || !this.session.requestEarlierTarget(hit.targetId))
				return false;
			this.requestRender();
			return true;
		}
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
	render(renderer: WebGPURenderer, camera: PerspectiveCamera) {
		if (!this.group.visible || !this.active.size || (!this.selection.value && !this.preview.value))
			return;
		if (!this.outline) {
			// At most two groups are active together. Keep the two vec4
			// tables within WebGPU's 64 KiB uniform binding limit each.
			let largest = 1;
			for (const item of this.session!.index.items.values())
				largest = Math.max(largest, item.targetIds.length);
			this.outline = new InspectionOutlinePass(Math.min(4096, 2 * largest));
		}
		const same = this.maskSelected && this.maskSelected === this.maskPreview;
		this.outline.render(
			renderer,
			this.maskScene,
			camera,
			this.active,
			this.accent,
			this.selection.value,
			this.preview.value,
			!!same,
			!this.session?.state.hoveredTargetId
		);
	}
	setAccent(accent: string) {
		this.accent = accent;
	}
	getRenderTargets() {
		return this.outline?.targets ?? [];
	}
	/** Only for existing visual-test diagnostics; no production DOM picking. */
	snapshot(camera: PerspectiveCamera, width: number, height: number) {
		return {
			...this.session?.state,
			outlinePass: this.outline?.stats,
			targets: [...this.regions].map(([id, mesh]) => {
				mesh.updateWorldMatrix(true, false);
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
					opacity: 0,
					outline: !mesh.visible
						? 0
						: mesh.userData.inspectionSelected
							? selectionWidth
							: hoverWidth,
					tinted: Boolean(mesh.visible && mesh.userData.inspectionSelected),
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
					const mesh = new Mesh(geometry, this.hitMaterial);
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
	clear(release = true) {
		if (release) {
			this.outline?.dispose();
			this.outline = undefined;
		}
		this.resetMask();
		this.accelerated?.clear();
		this.accelerated = undefined;
		this.loading?.abort();
		this.loading = undefined;
		this.surfacesReady = false;
		this.surfaceTolerance = 0;
		this.session?.setAvailability(false, false);
		this.session = undefined;
		this.cachedDefinition = undefined;
		this.built = this.additions = this.stepIds = undefined;
		for (const mesh of this.regions.values()) mesh.geometry.dispose();
		this.group.clear();
		this.regions.clear();
		this.group.visible = false;
		this.products = [];
		this.roots = [];
	}
	dispose() {
		this.clear();
		this.hitMaterial.dispose();
		this.group.removeFromParent();
	}
}
