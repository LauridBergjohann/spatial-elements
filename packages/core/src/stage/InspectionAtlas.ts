import { Box3, Matrix4, Vector4, type Mesh, type PerspectiveCamera } from 'three/webgpu';

/** Integer screen rectangles and translations into a single MSAA attachment.
 * Keep projected material groups of a part together, but give each physical
 * placement a private rectangle, even for coincident projections. */
export class InspectionAtlas {
	readonly bounds: Vector4[];
	readonly offsets: Vector4[];
	constructor(capacity: number) {
		this.bounds = Array.from({ length: capacity }, () => new Vector4());
		this.offsets = Array.from({ length: capacity }, () => new Vector4());
	}
	readonly area = new Vector4();
	private readonly part = new Box3();
	private readonly matrix = new Matrix4();
	private readonly clip = new Matrix4();
	count = 0;
	width = 0;
	height = 0;
	scale = 1;

	layout(active: ReadonlySet<Mesh>, camera: PerspectiveCamera, w: number, h: number, pad: number) {
		this.count = 0;
		this.clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
		let left = w,
			top = h,
			right = 0,
			bottom = 0,
			pixels = 0,
			longest = 0;
		for (const mesh of active) {
			mesh.updateWorldMatrix(true, false);
			if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
			this.matrix.multiplyMatrices(this.clip, mesh.matrixWorld);
			const box = mesh.geometry.boundingBox!;
			const m = this.matrix.elements;
			// A perspective divide is conservative only in front of the eye.
			const nearest =
				m[15] +
				m[3] * (m[3] < 0 ? box.max.x : box.min.x) +
				m[7] * (m[7] < 0 ? box.max.y : box.min.y) +
				m[11] * (m[11] < 0 ? box.max.z : box.min.z);
			if (nearest <= 0) {
				this.part.min.setScalar(-1);
				this.part.max.setScalar(1);
			} else this.part.copy(box).applyMatrix4(this.matrix);
			const { min, max } = this.part;
			const x = Math.max(0, Math.floor(((1 + min.x) * w) / 2) - pad);
			const y = Math.max(0, Math.floor(((1 - max.y) * h) / 2) - pad);
			const r = Math.min(w, Math.ceil(((1 + max.x) * w) / 2) + pad);
			const b = Math.min(h, Math.ceil(((1 - min.y) * h) / 2) + pad);
			mesh.userData.inspectionSlot = -1;
			if (r <= x || b <= y || this.count >= this.bounds.length) continue;
			const slot = this.count++;
			mesh.userData.inspectionSlot = slot;
			this.bounds[slot].set(x, y, r, b);
			this.offsets[slot].z = Number(mesh.userData.inspectionSelected);
			left = Math.min(x, left);
			top = Math.min(y, top);
			right = Math.max(right, r);
			bottom = Math.max(bottom, b);
			pixels += (r - x) * (b - y);
			longest = Math.max(longest, r - x);
		}
		this.area.set(left, top, right - left, bottom - top);
		// Avoid huge attachments if many instances fill the view at extreme zoom.
		this.scale = 1;
		while (this.count) {
			const limit = Math.ceil(Math.max(longest, Math.sqrt(pixels) * 1.3) * this.scale);
			let x = 0,
				y = 0,
				row = 0;
			this.width = 0;
			for (let i = 0; i < this.count; i++) {
				const box = this.bounds[i],
					offset = this.offsets[i];
				const width = Math.ceil((box.z - box.x) * this.scale),
					height = Math.ceil((box.w - box.y) * this.scale);
				if (x + width > limit) {
					x = 0;
					y += row;
					row = 0;
				}
				offset.x = x - box.x * this.scale;
				offset.y = y - box.y * this.scale;
				x += width;
				row = Math.max(row, height);
				this.width = Math.max(x, this.width);
			}
			this.height = y + row;
			if (Math.max(this.width, this.height) <= 4096) break;
			this.scale *= 0.5;
		}
		return this.count;
	}
}
