import * as THREE from 'three/webgpu';
import {
	Fn,
	If,
	atomicLoad,
	atomicStore,
	float,
	max,
	mix,
	perspectiveDepthToViewZ,
	positionView,
	screenCoordinate,
	storage,
	texture,
	textureLoad,
	uint,
	uniform,
	uv,
	vec2,
	vec4
} from 'three/tsl';
import { withRendererState } from './rendererState.js';
import { AdaptiveInk } from './AdaptiveInk.js';

/** One union mask and one composite, independent of the number of placements.
 * RG encode projected silhouettes. BA encode depth-tested coverage separately,
 * so an occluder's own edge can never become part of the silhouette. */
export class InspectionOutlinePass {
	private readonly mask = new THREE.RenderTarget(1, 1, { depthBuffer: false, samples: 4 });
	private readonly surface = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
	private readonly composite = new THREE.NodeMaterial();
	private readonly quad = new THREE.QuadMesh(this.composite);
	private readonly ink = new AdaptiveInk();
	private readonly near = uniform(0.01);
	private readonly far = uniform(1000);
	private readonly texel = uniform(new THREE.Vector2());
	private readonly selection = uniform(0);
	private readonly preview = uniform(0);
	private readonly panel = uniform(false);
	private readonly stamp = uniform(0, 'uint');
	private readonly origin = uniform(new THREE.Vector2());
	private readonly extent = uniform(new THREE.Vector2());
	private readonly css = uniform(new THREE.Vector2());
	private readonly emphasis = uniform(0);
	private readonly depth = textureLoad(
		new THREE.DepthTexture(1, 1),
		screenCoordinate.xy.add(this.origin),
		0
	);
	private readonly box = new THREE.Box3();
	private readonly part = new THREE.Box3();
	private readonly matrix = new THREE.Matrix4();
	private readonly clip = new THREE.Matrix4();
	private readonly area = new THREE.Vector4();
	private readonly viewport = new THREE.Vector4();
	private readonly eye = new THREE.PerspectiveCamera();
	private frames = 0;
	private readonly visibility = new THREE.StorageBufferAttribute(new Uint32Array(256), 1);
	get targets() {
		return [this.mask];
	}
	get stats() {
		return { frames: this.frames, captures: this.frames };
	}
	constructor() {
		// Record per-placement visibility on the GPU. A generation stamp avoids
		// clearing the buffer, a readback and a one-frame lag during orbit.
		const seen = storage(this.visibility, 'uint', 256).toAtomic();
		const selected = uniform(0).onObjectUpdate(({ object }) =>
			Number(object?.userData.inspectionSelected)
		);
		const slot = uniform(0).onObjectUpdate(({ object }) =>
			Math.max(1, 256 - (object?.userData.inspectionIndex ?? 1))
		);
		this.surface.fragmentNode = Fn(() => {
			const z = perspectiveDepthToViewZ(this.depth.r, this.near, this.far);
			const visible = positionView.z.greaterThanEqual(
				z.sub(positionView.z.abs().mul(0.00045).max(0.000025))
			);
			If(this.panel.and(selected.lessThan(0.5)).and(visible), () => {
				atomicStore(seen.element(slot.toUint()), this.stamp);
			});
			const hover = selected.oneMinus();
			return vec4(
				selected,
				hover.mul(slot).div(255),
				selected.mul(visible.toFloat()),
				hover.mul(visible.toFloat())
			);
		})();
		this.surface.transparent = true;
		this.surface.depthTest = this.surface.depthWrite = false;
		this.surface.blending = THREE.CustomBlending;
		this.surface.blendEquation = THREE.MaxEquation;
		this.surface.blendSrc = this.surface.blendDst = THREE.OneFactor;
		this.surface.forceSinglePass = true;
		this.mask.texture.magFilter = this.mask.texture.minFilter = THREE.LinearFilter;
		this.mask.texture.generateMipmaps = false;
		this.composite.transparent = true;
		this.composite.depthTest = this.composite.depthWrite = false;
		this.composite.toneMapped = this.surface.toneMapped = false;
		const mask = texture(this.mask.texture);
		this.composite.fragmentNode = Fn(() => {
			const coord = uv().mul(this.extent);
			const centre = mask.sample(coord).toVar();
			const s = float(0).toVar(),
				h = float(0).toVar();
			const hoverId = float(0).toVar();
			const visible = vec2(0).toVar();
			const normal = vec2(0).toVar();
			const radius = this.selection.add(1.5);
			for (let i = 0; i < 12; i++) {
				const x = Math.cos((i * Math.PI) / 6),
					y = Math.sin((i * Math.PI) / 6);
				const dir = vec2(x, y);
				const a = mask.sample(coord.add(this.texel.mul(dir).mul(radius))).toVar();
				const b = mask.sample(coord.add(this.texel.mul(dir).mul(1.5))).toVar();
				// Use the high end of the ID range first so small groups retain
				// subpixel coverage after the MSAA resolve.
				const inside = b.g.mul(2).min(1);
				s.addAssign(a.r);
				h.addAssign(inside);
				normal.addAssign(dir.mul(a.r.max(inside)));
				hoverId.assign(max(hoverId, b.g));
				visible.assign(max(visible, vec2(a.b, b.a)));
			}
			const edge = s.mul(0.58).min(1).mul(centre.r.smoothstep(0.55, 1).oneMinus());
			const hint = h
				.mul(0.5)
				.min(1)
				.mul(centre.g.smoothstep(hoverId.mul(0.5), hoverId.max(0.001)).oneMinus());
			const hidden = float(0).toVar();
			If(this.panel.and(hint.greaterThan(0)).and(visible.y.lessThan(0.5)), () => {
				const id = uint(hoverId.mul(255).round());
				hidden.assign(atomicLoad(seen.element(id)).notEqual(this.stamp).toFloat());
			});
			// Project along the tangent, cross-fading at sector boundaries.
			// Phase is anchored to the crop, never advanced by a timer.
			const point = uv().sub(0.5).mul(this.css);
			const wave = (phase: THREE.Node<'float'>) =>
				phase.div(10).fract().sub(0.5).abs().smoothstep(0.245, 0.35).oneMinus();
			const ax = normal.x.abs(),
				ay = normal.y.abs();
			const axis = ax.greaterThan(ay).select(wave(point.y), wave(point.x));
			const diagonal = wave(point.x.sub(point.y.mul(normal.x.mul(normal.y).sign())).mul(0.7071));
			const incline = ax.min(ay).div(ax.max(ay).max(0.001)).smoothstep(0.23, 0.68);
			const dash = mix(axis, diagonal, incline).mul(0.44).add(0.06);
			const line = max(
				edge.mul(this.emphasis).mul(mix(dash, 1, visible.x)),
				hint.mul(this.preview).mul(max(visible.y, hidden.mul(dash)))
			);
			const tint = centre.b.mul(0.15).mul(this.selection);
			const color = this.ink.line(line).toVar();
			const opacity = line.toVar();
			If(tint.greaterThan(0).and(line.lessThan(1)), () => {
				color.assign(mix(this.ink.tint(tint), color, line));
				opacity.assign(1);
			});
			return vec4(color, opacity);
		})();
	}
	render(
		renderer: THREE.WebGPURenderer,
		maskScene: THREE.Scene,
		camera: THREE.PerspectiveCamera,
		active: ReadonlySet<THREE.Mesh>,
		accent: string,
		selection: number,
		preview: number,
		same: boolean,
		panel: boolean
	) {
		const destination = renderer.getRenderTarget();
		if (!destination?.depthTexture) return;
		// Preserve the real projection (including camera offsets). Bound both
		// the copy and the mask to the active geometry and reuse larger buckets.
		this.box.makeEmpty();
		this.clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
		for (const mesh of active) {
			mesh.updateWorldMatrix(true, false);
			if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
			this.matrix.multiplyMatrices(this.clip, mesh.matrixWorld);
			// Box3's perspective divide is conservative only in front of the eye.
			const bounds = mesh.geometry.boundingBox!;
			const m = this.matrix.elements;
			const nearest =
				m[15] +
				m[3] * (m[3] < 0 ? bounds.max.x : bounds.min.x) +
				m[7] * (m[7] < 0 ? bounds.max.y : bounds.min.y) +
				m[11] * (m[11] < 0 ? bounds.max.z : bounds.min.z);
			if (nearest <= 0) {
				this.box.min.setScalar(-1);
				this.box.max.setScalar(1);
				break;
			}
			this.part.copy(bounds).applyMatrix4(this.matrix);
			this.box.union(this.part);
		}
		const { width: w, height: h } = destination;
		const { min, max } = this.box;
		const padding = Math.ceil(5 * Math.max(w / innerWidth, h / innerHeight));
		const x = Math.max(0, Math.floor(((1 + min.x) * w) / 2) - padding);
		const y = Math.max(0, Math.floor(((1 - max.y) * h) / 2) - padding);
		const width = Math.min(w, Math.ceil(((1 + max.x) * w) / 2) + padding) - x;
		const height = Math.min(h, Math.ceil(((1 - min.y) * h) / 2) + padding) - y;
		if (!(width > 0 && height > 0)) return;
		this.mask.setSize(
			Math.min(w, Math.max(this.mask.width, Math.ceil(width / 128) * 128)),
			Math.min(h, Math.max(this.mask.height, Math.ceil(height / 128) * 128))
		);
		this.mask.viewport.set(0, 0, width, height);
		this.area.set(x, y, width, height);
		this.origin.value.set(x, y);
		this.extent.value.set(width / this.mask.width, height / this.mask.height);
		this.css.value.set((width * innerWidth) / w, (height * innerHeight) / h);
		this.eye.copy(camera);
		// In an authored room only its placement camera has been submitted so
		// far. Convert the stage lens before cropping, or Three rebuilds it on draw.
		if (this.eye.coordinateSystem !== renderer.coordinateSystem) {
			this.eye.coordinateSystem = renderer.coordinateSystem;
			this.eye.updateProjectionMatrix();
		}
		this.matrix.set(
			w / width,
			0,
			0,
			(w - 2 * x - width) / width,
			0,
			h / height,
			0,
			(2 * y + height - h) / height,
			0,
			0,
			1,
			0,
			0,
			0,
			0,
			1
		);
		this.eye.projectionMatrix.premultiply(this.matrix);
		this.eye.projectionMatrixInverse.copy(this.eye.projectionMatrix).invert();
		this.depth.value = destination.depthTexture;
		this.stamp.value = ++this.frames;
		this.texel.value.set(w / innerWidth / this.mask.width, h / innerHeight / this.mask.height);
		this.near.value = camera.near;
		this.far.value = camera.far;
		this.panel.value = panel;
		this.selection.value = selection;
		this.emphasis.value = same ? Math.max(selection, preview) : selection;
		this.preview.value = same ? 0 : preview;
		this.ink.capture(renderer, accent, this.area);
		this.viewport.copy(destination.viewport);
		const auto = renderer.autoClear;
		withRendererState(renderer, () => {
			try {
				renderer.setScissorTest(false);
				renderer.setClearColor(0, 0);
				renderer.setRenderTarget(this.mask);
				maskScene.overrideMaterial = this.surface;
				renderer.autoClear = true;
				renderer.render(maskScene, this.eye);
				renderer.autoClear = false;
				destination.viewport.copy(this.area);
				renderer.setRenderTarget(destination);
				this.quad.render(renderer);
			} finally {
				destination.viewport.copy(this.viewport);
				maskScene.overrideMaterial = null;
				renderer.autoClear = auto;
			}
		});
	}
	dispose() {
		this.ink.dispose();
		this.mask.dispose();
		this.visibility.dispose();
		this.surface.dispose();
		this.composite.dispose();
	}
}
