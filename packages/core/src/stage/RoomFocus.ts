import * as THREE from 'three/webgpu';
import {
	mix,
	output,
	positionView,
	screenUV,
	smoothstep,
	texture,
	uniform,
	uv,
	vec2,
	vec4
} from 'three/tsl';
import type { SpatialEnvironment } from '../spatial-element/spatialHero.js';

type Focus = NonNullable<SpatialEnvironment['depthOfField']>;

/** Distant architecture never contains the product. Filtering a small buffer
 * keeps its silhouette, contact shadows and transparent parts perfectly sharp. */
export class RoomFocus {
	readonly scene = new THREE.Scene();
	private readonly camera = new THREE.PerspectiveCamera();
	private readonly capture = new THREE.RenderTarget(1, 1, {
		samples: 4,
		generateMipmaps: true,
		minFilter: THREE.LinearMipmapLinearFilter
	});
	/** Same filtered architecture for the floor fade, without the sharp slab or its shadows. */
	readonly backdrop = new THREE.Scene();
	private readonly mip = uniform(0.85);
	private softness = 0;
	private readonly intensity = uniform(1);
	setIntensity(value: number) {
		this.intensity.value = value;
	}
	private readonly blurred = new THREE.RenderTarget(1, 1, { depthBuffer: false });
	private readonly radius = uniform(new THREE.Vector2());
	private readonly aperture = new THREE.NodeMaterial();
	private readonly quad = new THREE.QuadMesh(this.aperture);
	private readonly viewport = new THREE.Vector4();
	private readonly projection = new THREE.Matrix4();
	private readonly eye = new THREE.Matrix4();
	private readonly background = new THREE.MeshBasicNodeMaterial();
	private readonly screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.background);
	private ready = false;
	private floor?: THREE.Material;

	constructor(
		private readonly options: Focus,
		support: THREE.Group
	) {
		// Golden-angle sampling over a circular aperture in linear colour space.
		// A gentle highlight weighting keeps individual lamps luminous.
		const source = texture(this.capture.texture);
		let sum: THREE.Node<'vec4'> = vec4(0, 0, 0, 0);
		const samples = 16;
		for (let i = 0; i < samples; i++) {
			const angle = i * 2.39996323;
			const r = Math.sqrt((i + 0.5) / samples);
			const coord = uv().add(this.radius.mul(vec2(Math.cos(angle) * r, Math.sin(angle) * r)));
			// Prefilter thin window frames and the floor line before the sparse
			// aperture taps. This avoids bright single-pixel flashes during orbits.
			const rgb = source.sample(coord).level(this.mip).rgb.toVar();
			const weight = rgb.g.mul(rgb.g).mul(1.25).add(1);
			sum = sum.add(vec4(rgb.mul(weight), weight));
		}
		const taps = sum.toVar();
		this.aperture.fragmentNode = vec4(taps.rgb.div(taps.a), 1);
		this.aperture.depthWrite = this.aperture.depthTest = this.aperture.toneMapped = false;
		this.background.colorNode = texture(this.blurred.texture, screenUV).rgb.mul(this.intensity);
		// Draw only the pixels that the floor and opaque products leave uncovered.
		this.background.depthWrite = false;
		this.background.vertexNode = vec4(uv().mul(2).sub(1), 1, 1);
		this.screen.frustumCulled = false;
		this.screen.renderOrder = 100;
		support.add(this.screen);
		const backdrop = this.screen.clone();
		backdrop.layers.enable(30);
		this.backdrop.add(backdrop);
	}
	/** Reuse the sharp slab's geometry, texture maps and light directions.
	 * The full-resolution material alone samples the blurred room. */
	addFloor(
		floor: THREE.Mesh,
		material: THREE.MeshStandardNodeMaterial,
		scene: THREE.Scene,
		lights: THREE.DirectionalLight[]
	) {
		const distant = new THREE.Mesh(floor.geometry, material.clone());
		distant.position.copy(floor.position);
		distant.quaternion.copy(floor.quaternion);
		this.scene.add(distant);
		// A neutral continuation at the open bottom of the walls, never the lighting HDR.
		this.scene.background = scene.background ?? new THREE.Color(0xa6a6a2);
		this.scene.backgroundBlurriness = scene.backgroundBlurriness;
		this.scene.backgroundRotation.copy(scene.backgroundRotation);
		this.scene.environment = scene.environment;
		this.scene.environmentIntensity = scene.environmentIntensity;
		this.scene.environmentRotation.copy(scene.environmentRotation);
		for (const light of lights) {
			const copy = light.clone();
			copy.castShadow = false;
			this.scene.add(copy);
		}
		const amount = smoothstep(this.options.near, this.options.far, positionView.z.negate());
		material.outputNode = mix(
			output,
			vec4(texture(this.blurred.texture, screenUV).rgb.mul(this.intensity), 1),
			amount
		);
		this.floor = distant.material;
		this.floor.transparent = true;
	}

	/** Number of additional draws for the stage diagnostics. */
	render(renderer: THREE.WebGPURenderer, eye: THREE.PerspectiveCamera, softness = 0) {
		const current = renderer.getRenderTarget();
		const view = current?.viewport ?? renderer.getViewport(this.viewport);
		const scale = Math.min(0.2, 384 / Math.max(1, view.z, view.w));
		const width = Math.max(1, Math.round(view.z * scale));
		const height = Math.max(1, Math.round(view.w * scale));
		if (
			this.ready &&
			softness === this.softness &&
			width === this.capture.width &&
			height === this.capture.height &&
			this.projection.equals(eye.projectionMatrix) &&
			this.eye.equals(eye.matrixWorld)
		)
			return 0;
		this.ready = false;
		this.capture.setSize(width, height);
		this.blurred.setSize(width, height);
		this.softness = softness;
		// Fade the lower-resolution continuation too, before it turns edge-on.
		if (this.floor) this.floor.opacity = 1 - softness;
		this.mip.value = 0.85 + 2.3 * softness;
		const radius = this.options.radius * Math.min(width, height) * (1 + 2.5 * softness);
		this.radius.value.set(radius / width, radius / height);
		this.camera.copy(eye);
		this.camera.layers.set(0);
		const auto = renderer.autoClear;
		try {
			renderer.autoClear = true;
			renderer.setRenderTarget(this.capture);
			renderer.render(this.scene, this.camera);
			renderer.setRenderTarget(this.blurred);
			this.quad.render(renderer);
		} finally {
			renderer.setRenderTarget(current);
			renderer.autoClear = auto;
		}
		this.eye.copy(eye.matrixWorld);
		this.projection.copy(eye.projectionMatrix);
		this.ready = true;
		return 2;
	}

	dispose() {
		this.backdrop.clear();
		this.scene.clear();
		this.capture.dispose();
		this.blurred.dispose();
		this.aperture.dispose();
		this.floor?.dispose();
		this.screen.removeFromParent();
		this.screen.geometry.dispose();
		this.background.dispose();
	}
}
