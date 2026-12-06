import {
	BoxGeometry,
	EdgesGeometry,
	Group,
	LineBasicMaterial,
	LineSegments,
	Matrix4,
	Mesh,
	MeshBasicMaterial,
	Raycaster,
	Vector2,
	Vector3,
	type Object3D,
	type PerspectiveCamera
} from 'three/webgpu';
import type {
	SpatialInspectionHit,
	SpatialInspectionSession
} from '../spatial-element/spatialInspection.js';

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
	private session?: SpatialInspectionSession;
	private readonly regions = new Map<string, Mesh<BoxGeometry, MeshBasicMaterial>>();
	private products: Object3D[] = [];
	private roots: Object3D[] = [];
	private readonly ray = new Raycaster();
	private readonly ndc = new Vector2();
	private warned?: SpatialInspectionSession;
	constructor(private readonly requestRender: () => void) {
		this.group.matrixAutoUpdate = false;
		this.group.visible = false;
	}
	update(
		session: SpatialInspectionSession | undefined,
		model: Object3D | undefined,
		roots: Object3D[],
		frameRevision: string | undefined,
		rotation: Matrix4
	) {
		if (this.session !== session) {
			this.clear();
			this.session = session;
			if (session)
				for (const [id, target] of session.index.targets) {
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
					const edges = new LineSegments(
						new EdgesGeometry(geometry),
						new LineBasicMaterial({
							color: '#00866a',
							transparent: true,
							opacity: 0.65,
							depthWrite: false,
							toneMapped: false
						})
					);
					mesh.add(edges);
					this.group.add(mesh);
					this.regions.set(id, mesh);
				}
		}
		const ready = Boolean(
			model && roots.length && frameRevision === session?.definition.frameRevision
		);
		if (session && model && !ready && this.warned !== session) {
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
			const selected = owner === state.selectedItemId,
				hovered = owner === state.hoveredItemId;
			mesh.material.opacity = selected ? 0.38 : hovered ? 0.22 : 0.07;
			mesh.material.color.set(selected ? '#007d67' : hovered ? '#e5a323' : '#00866a');
			const edge = (mesh.children[0] as LineSegments<EdgesGeometry, LineBasicMaterial>).material;
			edge.color.copy(mesh.material.color);
			edge.opacity = selected ? 1 : hovered ? 0.95 : 0.65;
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
		const hits = [...this.regions].flatMap(([id, mesh]) =>
			visible(mesh)
				? this.ray.intersectObject(mesh, false).map((hit) => ({ id, distance: hit.distance }))
				: []
		);
		hits.sort((a, b) => a.distance - b.distance || a.id.localeCompare(b.id));
		const nearest = hits[0];
		if (!nearest) return;
		const occluder = this.ray.intersectObjects(this.products.filter(visible), false)[0];
		// Regions are shallow visible slabs above actual terminals. No through-case picking.
		if (occluder && occluder.distance + 1e-7 < nearest.distance) return;
		return { session: this.session, targetId: nearest.id };
	}
	hover(hit?: SpatialInspectionHit) {
		this.session?.hoverTarget(hit?.session === this.session ? hit.targetId : undefined);
	}
	select(hit: SpatialInspectionHit) {
		if (hit.session !== this.session || !this.group.visible) return false;
		const handled = this.session.selectTarget(hit.targetId);
		if (handled) this.requestRender();
		return handled;
	}
	/** Only for existing visual-test diagnostics; no production DOM picking. */
	snapshot(camera: PerspectiveCamera, width: number, height: number) {
		return {
			...this.session?.state,
			targets: [...this.regions].map(([id, mesh]) => {
				const point = mesh.getWorldPosition(new Vector3()).project(camera);
				const x = ((point.x + 1) * width) / 2,
					y = ((1 - point.y) * height) / 2;
				return {
					id,
					itemId: this.session?.index.owners.get(id),
					x,
					y,
					opacity: mesh.material.opacity,
					pickable: this.pick(x, y, camera, width, height)?.targetId === id
				};
			}),
			visible: this.group.visible
		};
	}
	clear() {
		this.session?.setAvailability(false, false);
		this.session = undefined;
		for (const mesh of this.regions.values()) {
			const edges = mesh.children[0] as LineSegments<EdgesGeometry, LineBasicMaterial>;
			edges.geometry.dispose();
			edges.material.dispose();
			mesh.geometry.dispose();
			mesh.material.dispose();
		}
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
