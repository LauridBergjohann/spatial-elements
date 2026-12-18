import * as THREE from 'three/webgpu';
import {
	Fn,
	If,
	Loop,
	Continue,
	Discard,
	atomicLoad,
	atomicStore,
	cameraProjectionMatrix,
	float,
	int,
	max,
	min,
	modelViewMatrix,
	perspectiveDepthToViewZ,
	positionGeometry,
	screenCoordinate,
	storage,
	texture,
	textureLoad,
	uniform,
	uniformArray,
	varying,
	vec2,
	vec4
} from 'three/tsl';
import { withRendererState } from './rendererState.js';
import { AdaptiveInk } from './AdaptiveInk.js';
import { InspectionAtlas } from './InspectionAtlas.js';
import {
	contrastZone,
	directions,
	hiddenWidth,
	hoverStroke,
	selectionWidth
} from './outlineStroke.js';

/** One atlas render and one composite regardless of the number of placements.
 * Red is the whole projection. Green stores only depth-tested coverage. */
export class InspectionOutlinePass {
	private readonly mask = new THREE.RenderTarget(1, 1, {
		depthBuffer: false,
		samples: 4,
		format: THREE.RGFormat
	});
	private readonly surface = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
	private readonly composite = new THREE.NodeMaterial();
	private readonly quad = new THREE.QuadMesh(this.composite);
	private readonly ink = new AdaptiveInk();
	private readonly atlas: InspectionAtlas;
	private readonly near = uniform(0.01);
	private readonly far = uniform(1000);
	private readonly texel = uniform(new THREE.Vector2());
	private readonly selection = uniform(0);
	private readonly preview = uniform(0);
	private readonly panel = uniform(false);
	private readonly stamp = uniform(0, 'uint');
	private readonly resolution = uniform(new THREE.Vector2());
	private readonly size = uniform(new THREE.Vector2());
	private readonly scale = uniform(1);
	private readonly count = uniform(0, 'int');
	private readonly slot = uniform(0, 'int').onObjectUpdate(
		({ object }) => object?.userData.inspectionSlot ?? -1
	);
	private readonly depth = textureLoad(new THREE.DepthTexture(1, 1));
	private readonly viewport = new THREE.Vector4();
	private readonly eye = new THREE.PerspectiveCamera();
	private frames = 0;
	private readonly visibility: THREE.StorageBufferAttribute;
	get targets() {
		return [this.mask];
	}
	get stats() {
		return { frames: this.frames, captures: this.frames };
	}
	constructor(maskSlots: number) {
		this.atlas = new InspectionAtlas(maskSlots);
		const bounds = uniformArray<'vec4'>(this.atlas.bounds, 'vec4');
		const offsets = uniformArray<'vec4'>(this.atlas.offsets, 'vec4');
		const shiftPixels = offsets.element(this.slot.lessThan(0).select(int(0), this.slot)).xy;
		const pixel = screenCoordinate.xy.sub(shiftPixels).div(this.scale);
		this.depth.uvNode = pixel;
		this.visibility = new THREE.StorageBufferAttribute(new Uint32Array(maskSlots), 1);
		const seen = storage(this.visibility, 'uint', maskSlots).toAtomic();
		// Move only clip XY into the tile. Preserve W and interpolate original
		// view Z, not a reconstruction from the translated clip position.
		const view = modelViewMatrix.mul(vec4(positionGeometry, 1));
		const viewZ = varying(view.z);
		const clip = cameraProjectionMatrix.mul(view);
		const flip = vec2(1, -1);
		const screen = clip.xy.mul(flip).add(clip.w).mul(this.resolution).mul(this.scale);
		const shift = shiftPixels.mul(2).sub(this.size);
		this.surface.vertexNode = vec4(screen.add(shift.mul(clip.w)).div(this.size).mul(flip), clip.zw);
		this.surface.fragmentNode = Fn(() => {
			// Geometry outside the camera frustum must not spill into an adjacent tile.
			If(
				this.slot
					.lessThan(0)
					.or(pixel.x.lessThan(0))
					.or(pixel.y.lessThan(0))
					.or(pixel.x.greaterThanEqual(this.resolution.x))
					.or(pixel.y.greaterThanEqual(this.resolution.y)),
				() => {
					Discard();
				}
			);
			// The scene attachment is 4x MSAA. Looking at just sample zero
			// punches moving pinholes along steep facets and narrow seams.
			const bias = viewZ.abs().mul(0.00045).max(0.000025);
			const coverage = float(0).toVar();
			for (let j = 0; j < 4; j++) {
				const z = perspectiveDepthToViewZ(this.depth.level(float(j)).r, this.near, this.far);
				coverage.addAssign(viewZ.greaterThanEqual(z.sub(bias)).toFloat().mul(0.25));
			}
			const visible = coverage.smoothstep(0.05, 0.58);
			If(
				this.panel.and(offsets.element(this.slot).z.lessThan(0.5)).and(visible.greaterThan(0.5)),
				() => {
					atomicStore(seen.element(this.slot), this.stamp);
				}
			);
			return vec4(1, visible, 0, 1);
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
			const solid = float(0).toVar(),
				zone = float(0).toVar(),
				hidden = float(0).toVar(),
				tint = float(0).toVar();
			const point = screenCoordinate.xy;
			Loop(this.count, ({ i }) => {
				const rect = bounds.element(i);
				If(
					point.x
						.lessThan(rect.x)
						.or(point.y.lessThan(rect.y))
						.or(point.x.greaterThanEqual(rect.z))
						.or(point.y.greaterThanEqual(rect.w)),
					() => {
						Continue();
					}
				);
				const address = offsets.element(i);
				const pos = point.mul(this.scale).add(address.xy);
				const sample = (delta: THREE.Node<'vec2'>) =>
					mask
						.sample(
							pos
								.add(delta)
								.clamp(
									rect.xy.mul(this.scale).add(address.xy).add(0.5),
									rect.zw.mul(this.scale).add(address.xy).sub(0.5)
								)
								.div(this.size)
						)
						.level(float(0)).rg;
				const centre = sample(vec2(0)).toVar();
				const selected = address.z.greaterThan(0.5);
				const hint = this.panel.and(atomicLoad(seen.element(i)).notEqual(this.stamp));
				If(selected.or(hint), () => {
					// Edge of the complete part first. Only the associated object
					// samples decide visibility, never the outer background.
					const outer = centre.toVar(),
						inner = centre.r.toVar();
					for (const dir of directions) {
						const a = sample(this.texel.mul(dir).mul(selectionWidth / 2)).toVar();
						outer.assign(max(outer, a));
						inner.assign(min(inner, a.r));
					}
					const visible = centre.r
						.greaterThan(0.5)
						.select(centre.g, outer.g)
						.smoothstep(0.05, 0.65);
					const weight = selected.select(this.selection, this.preview);
					solid.assign(max(solid, outer.r.sub(inner).mul(visible).mul(weight)));
					// Visible placements never use the second, narrower stroke.
					// Keep the full ring for partially and fully occluded edges.
					If(visible.lessThan(1), () => {
						const large = centre.r.toVar(),
							small = centre.r.toVar();
						for (const dir of directions) {
							const b = sample(this.texel.mul(dir).mul(hiddenWidth / 2)).r.toVar();
							large.assign(max(large, b));
							small.assign(min(small, b));
						}
						hidden.assign(max(hidden, large.sub(small).mul(weight)));
					});
					const edge = contrastZone(centre.r, (dir) => sample(this.texel.mul(dir)).r);
					zone.assign(max(zone, edge.mul(weight).mul(visible.mul(0.55).add(0.45))));
					If(selected, () => {
						tint.assign(max(tint, centre.g.mul(this.selection).mul(0.15)));
					});
				}).Else(() => {
					const maskAt = (dir: THREE.Node<'vec2'>) => sample(this.texel.mul(dir)).g;
					const hover = hoverStroke(centre.g, maskAt, true);
					solid.assign(max(solid, hover.mul(this.preview)));
					zone.assign(max(zone, contrastZone(centre.g, maskAt, true).mul(this.preview)));
				});
			});
			return this.ink.composite(solid, zone, hidden, tint);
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
		const { width: w, height: h } = destination;
		const padding = Math.ceil(6 * Math.max(w / innerWidth, h / innerHeight));
		const atlas = this.atlas;
		if (!atlas.layout(active, camera, w, h, padding)) return;
		this.mask.setSize(
			Math.max(this.mask.width, Math.ceil(atlas.width / 128) * 128),
			Math.max(this.mask.height, Math.ceil(atlas.height / 128) * 128)
		);
		this.count.value = atlas.count;
		this.size.value.set(this.mask.width, this.mask.height);
		this.resolution.value.set(w, h);
		this.scale.value = atlas.scale;
		this.texel.value.set(w / innerWidth, h / innerHeight).multiplyScalar(atlas.scale);
		this.eye.copy(camera);
		this.depth.value = destination.depthTexture;
		this.stamp.value = ++this.frames;
		this.near.value = camera.near;
		this.far.value = camera.far;
		this.panel.value = panel;
		this.selection.value = same ? Math.max(selection, preview) : selection;
		this.preview.value = same ? 0 : preview;
		this.ink.capture(renderer, accent, atlas.area);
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
				destination.viewport.copy(atlas.area);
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
