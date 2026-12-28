import { hoverWidth } from './outlineStroke.js';
import { Euler, Matrix4, Vector3, type Mesh, type Object3D } from 'three/webgpu';
import type { SpatialSurfaceBinding, SpatialSurfaceOptions } from '../spatial-element/spatialHero.js';
import { getMeshMaterials, isMesh } from './stageSceneUtils.js';
import type { PortalLens } from './PortalLens.js';

function findDisplay(root: Object3D, target: NonNullable<SpatialSurfaceOptions['target']>) {
	if (typeof target === 'string') {
		const node = root.getObjectByName(target);
		return node && isMesh(node) ? node : undefined;
	}
	let match: Mesh | undefined;
	root.traverse(node => {
		if (!match && isMesh(node) && getMeshMaterials(node).some(m => m.name === target.material))
			match = node;
	});
	return match;
}

// Sample the horizontal profile once per binding. A curved panel can carry
// separate DOM windows on adjacent chords without duplicating live content.
function depthAt(mesh: Mesh, x: number) {
	const positions = mesh.geometry.getAttribute('position');
	let left = -Infinity, right = Infinity, z0 = 0, z1 = 0;
	for (let i = 0; i < positions.count; i++) {
		const u = positions.getX(i);
		if (u <= x && u > left) {
			left = u;
			z0 = positions.getZ(i);
		}
		if (u >= x && u < right) {
			right = u;
			z1 = positions.getZ(i);
		}
	}
	if (!Number.isFinite(left)) return z1;
	if (left === right || !Number.isFinite(right)) return z0;
	return z0 + (z1 - z0) * (x - left) / (right - left);
}

/** Logical top-left CSS pixels to the target's local coordinate system. */
export function surfacePlane(options: SpatialSurfaceOptions, mesh?: Mesh) {
	const [w, h] = options.resolution;
	let [width, height] = options.size ?? [0, 0];
	const local = new Matrix4();
	if (mesh) {
		const geometry = mesh.geometry;
		if (!geometry.boundingBox) geometry.computeBoundingBox();
		const { min, max } = geometry.boundingBox!;
		const [u, v, du, dv] = options.region ?? [0, 0, 1, 1];
		const x = min.x + (max.x - min.x) * u;
		const dx = (max.x - min.x) * du;
		const z0 = depthAt(mesh, x), z1 = depthAt(mesh, x + dx);
		local.makeRotationY(-Math.atan2(z1 - z0, dx));
		local.setPosition(x + dx / 2, max.y - (max.y - min.y) * (v + dv / 2), (z0 + z1) / 2);
		if (!options.size) {
			width = Math.hypot(dx, z1 - z0);
			height = (max.y - min.y) * dv;
		}
	}
	if (![w, h, width, height].every(n => Number.isFinite(n) && n > 0)) return;
	const offset = new Matrix4().makeRotationFromEuler(new Euler(...(options.rotation ?? [0, 0, 0])));
	if (options.position) offset.setPosition(...options.position);
	return local.multiply(offset)
		.multiply(new Matrix4().makeTranslation(-width / 2, height / 2, 0))
		.scale(new Vector3(width / w, -height / h, 1));
}

function visible(binding: SpatialSurfaceBinding, show: boolean) {
	const { element, options } = binding;
	if (element.hidden === show) element.hidden = !show;
	const inert = !show || !options.interactive;
	if (element.inert !== inert) element.inert = inert;
	if (!show) binding.worldMatrix = undefined;
}

/** One projector per live scene. No layout reads, texture uploads or extra clock. */
export class SurfaceProjector {
	private cache = new WeakMap<SpatialSurfaceBinding, { parent: Object3D; local: Matrix4; transform?: string }>();
	private world = new Matrix4();
	private clip = new Matrix4();
	private viewport = new Matrix4();
	private corners = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];

	reset(entries?: Map<string, SpatialSurfaceBinding>) {
		if (entries) for (const binding of entries.values()) {
			visible(binding, false);
			if (binding.options.poster && binding.options.visible !== false && (binding.options.opacity ?? 1) > 0) {
				binding.element.style.transform = '';
				binding.element.style.removeProperty('--surface-stroke');
				visible(binding, true);
			}
		}
		this.cache = new WeakMap();
	}

	project(binding: SpatialSurfaceBinding, root: Object3D | undefined, view: Matrix4, width: number, height: number, lens?: PortalLens) {
		const { options, element } = binding;
		if (!root || options.visible === false || (options.opacity ?? 1) <= 0) return visible(binding, false);
		let pose = this.cache.get(binding);
		if (pose) {
			let node: Object3D | null = pose.parent;
			while (node && node !== root) node = node.parent;
			if (!node) pose = undefined; // rebind after LOD replacement
		}
		if (!pose) {
			const mesh = options.target !== undefined ? findDisplay(root, options.target) : undefined;
			if (options.target !== undefined && !mesh) return visible(binding, false);
			const local = surfacePlane(options, mesh);
			if (!local) return visible(binding, false);
			pose = { parent: mesh ?? root, local };
			this.cache.set(binding, pose);
		}
		for (let node: Object3D | null = pose.parent; node; node = node.parent)
			if (!node.visible) return visible(binding, false);
		pose.parent.updateWorldMatrix(true, false);
		this.world.multiplyMatrices(pose.parent.matrixWorld, pose.local);
		lens?.plane(binding, this.world);
		const clip = this.clip.multiplyMatrices(view, this.world);
		const [w, h] = options.resolution;
		const [a, b, c, d] = this.corners;
		a.set(0, 0, 0);
		b.set(w, 0, 0);
		c.set(0, h, 0);
		d.set(w, h, 0);
		const m = clip.elements;
		for (const point of this.corners) {
			// Never divide by a negative W or draw a rectangle crossing the eye.
			if (!(m[3] * point.x + m[7] * point.y + m[15] > 0)) return visible(binding, false);
			point.applyMatrix4(clip);
			if (point.z < 0 || point.z > 1) return visible(binding, false);
			point.x = (1 + point.x) * width / 2;
			point.y = (1 - point.y) * height / 2;
		}
		const projectedWidth = Math.hypot(b.x - a.x, b.y - a.y);
		if ((b.x - a.x) * (c.y - a.y) <= (b.y - a.y) * (c.x - a.x) ||
			Math.max(a.x, b.x, c.x, d.x) <= 0 || Math.min(a.x, b.x, c.x, d.x) >= width ||
			Math.max(a.y, b.y, c.y, d.y) <= 0 || Math.min(a.y, b.y, c.y, d.y) >= height ||
			projectedWidth < (options.minWidth ?? 1)) return visible(binding, false);

		// Preserve clip W for perspective-correct native hit testing. Flatten
		// depth in CSS so stacking stays within the hero's existing DOM layer.
		const css = this.viewport.set(
			width / 2, 0, 0, width / 2,
			0, -height / 2, 0, height / 2,
			0, 0, 0, 0,
			0, 0, 0, 1
		).multiply(clip).multiplyScalar(1 / m[15]).elements;
		css[8] = css[9] = css[11] = 0;
		css[10] = 1;
		const transform = 'matrix3d(' + css.join(',') + ')';
		// Browser CSS serialization rounds coefficients. Comparing with the
		// serialized style would rewrite it on every highlight-only repaint.
		if (pose.transform !== transform) {
			element.style.transform = pose.transform = transform;
			// Compensate for the display projection so the stroke matches the mesh outline.
			if (options.interactive) element.style.setProperty('--surface-stroke', hoverWidth * w / projectedWidth + 'px');
		}
		if (!binding.worldMatrix || !this.world.elements.every((v, i) => v === binding.worldMatrix![i]))
			binding.worldMatrix = this.world.toArray();
		visible(binding, true);
	}
}
