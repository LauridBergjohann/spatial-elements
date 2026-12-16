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

const pairs = 4;
const border = pairs * 2 + 1;

type Focus = NonNullable<SpatialEnvironment['depthOfField']>;

/** Distant architecture never contains the product. Filtering a small buffer
 * keeps its silhouette, contact shadows and transparent parts perfectly sharp. */
export class RoomFocus {
	readonly scene = new THREE.Scene();
	private readonly camera = new THREE.PerspectiveCamera();
	private readonly capture = new THREE.RenderTarget(1, 1, {
		samples: 4
	});
	/** Same filtered architecture for the floor fade, without the sharp slab or its shadows. */
	readonly backdrop = new THREE.Scene();
	private readonly intermediate = new THREE.RenderTarget(1, 1, {
		depthBuffer: false, type: THREE.HalfFloatType
	});
	private readonly crop = uniform(new THREE.Vector2());
	private readonly horizontal = uniform(new THREE.Vector2());
	private readonly vertical = uniform(new THREE.Vector2());
	private readonly centre = uniform(1);
	private readonly taps = Array.from({ length: pairs }, () => uniform(new THREE.Vector2()));
	private readonly coverage = Array.from({ length: pairs * 2 }, () => uniform(0));
	private readonly firstPass = new THREE.NodeMaterial();
	private readonly secondPass = new THREE.NodeMaterial();
	private readonly first = new THREE.QuadMesh(this.firstPass);
	private readonly second = new THREE.QuadMesh(this.secondPass);
	private floorOpacity = 1;
	private softness = 0;
	private readonly intensity = uniform(1);
	setIntensity(value: number) {
		this.intensity.value = value;
	}
	private readonly blurred = new THREE.RenderTarget(1, 1, { depthBuffer: false });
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
		// At twice the output resolution each texel centre of the first pass
		// falls between four source texels. Integrate the whole 2x2 footprint
		// there. Pairing taps before reduction would skip some of those texels
		// and make thin, bright edges pulse as the camera moves.
		const filter = (map: THREE.Texture, axis: typeof this.horizontal, material: THREE.NodeMaterial, reduce: boolean) => {
			const source = texture(map);
			let colour = source.sample(uv()).rgb.mul(this.centre);
			for (let i = 0; i < (reduce ? this.coverage.length : this.taps.length); i++) {
				const delta = reduce ? axis.mul(i + 1) : axis.mul(this.taps[i].x);
				const symmetric = source.sample(uv().sub(delta)).rgb.add(source.sample(uv().add(delta)).rgb);
				colour = colour.add(symmetric.mul(reduce ? this.coverage[i] : this.taps[i].y));
			}
			material.fragmentNode = vec4(colour, 1);
			material.depthWrite = material.depthTest = material.toneMapped = false;
		};
		filter(this.capture.texture, this.horizontal, this.firstPass, true);
		filter(this.intermediate.texture, this.vertical, this.secondPass, false);
		this.background.colorNode = this.roomColour();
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
	private roomColour() {
		const coord = screenUV.sub(0.5).mul(this.crop).add(0.5);
		return texture(this.blurred.texture, coord).rgb.mul(this.intensity);
	}

	/** Both axes use the same normalized Gaussian. Only the vertical pass
	 * samples the reduced grid and can combine two adjacent coefficients. */
	private setKernel(sigma: number) {
		const width = Math.max(0.25, Math.min(3, sigma));
		const weight = (x: number) => Math.exp(-0.5 * (x / width) ** 2);
		let total = 1;
		for (let i = 0; i < pairs; i++) {
			const x = 2 * i + 1;
			const a = weight(x), b = weight(x + 1);
			this.taps[i].value.set(x + b / (a + b), a + b);
			total += 2 * (a + b);
		}
		this.centre.value = 1 / total;
		for (let i = 0; i < this.coverage.length; i++) this.coverage[i].value = weight(i + 1) / total;
		for (const tap of this.taps) tap.value.y /= total;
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
			vec4(this.roomColour(), 1),
			amount
		);
		this.floor = distant.material;
		this.floor.transparent = true;
	}

	/** Number of additional draws for the stage diagnostics. */
	render(renderer: THREE.WebGPURenderer, eye: THREE.PerspectiveCamera, softness = 0, floorOpacity = 1, preview = false) {
		const current = renderer.getRenderTarget();
		const view = current?.viewport ?? renderer.getViewport(this.viewport);
		// Sampling a card at one fifth resolution loses whole strips of ceiling
		// lights between frames. Keep a minimum angular sample density before
		// filtering, while retaining the same cap on the large hero and detail.
		const longEdge = Math.max(1, view.z, view.w);
		// Only the coverage pass uses twice this resolution. Keep both filter
		// targets small when a sensor drives several visible cards at once.
		const minimum = preview
			? Math.max(this.floor ? 192 : 128, this.options.previewResolution || 0)
			: 288;
		const scale = Math.min(384, Math.max(minimum, longEdge * 0.2)) / longEdge;
		const innerWidth = Math.max(1, Math.round(view.z * scale));
		const innerHeight = Math.max(1, Math.round(view.w * scale));
		const width = innerWidth + 2 * border, height = innerHeight + 2 * border;
		if (
			this.ready &&
			softness === this.softness &&
			floorOpacity === this.floorOpacity &&
			width === this.blurred.width &&
			height === this.blurred.height &&
			this.projection.equals(eye.projectionMatrix) &&
			this.eye.equals(eye.matrixWorld)
		)
			return 0;
		if (!this.ready || width !== this.blurred.width || height !== this.blurred.height ||
			softness !== this.softness) {
			this.capture.setSize(width * 2, height * 2);
			this.intermediate.setSize(width, height);
			this.blurred.setSize(width, height);
			this.crop.value.set(innerWidth / width, innerHeight / height);
			const sigma = this.options.radius * Math.min(innerWidth, innerHeight) * (0.58 + 0.32 * softness);
			this.setKernel(sigma);
			const step = Math.max(1, sigma / 3);
			this.horizontal.value.set(step / width, 0);
			this.vertical.value.set(0, step / height);
		}
		this.ready = false;
		this.softness = softness;
		this.floorOpacity = floorOpacity;
		if (this.floor) {
			this.floor.opacity = floorOpacity;
			this.floor.visible = floorOpacity > 0;
		}
		this.camera.copy(eye);
		// Capture a guard band instead of stretching edge texels across the
		// filter. Scale whole projection rows to preserve off-centre framing.
		const projection = this.camera.projectionMatrix;
		for (let i = 0; i < 16; i += 4) {
			projection.elements[i] *= this.crop.value.x;
			projection.elements[i + 1] *= this.crop.value.y;
		}
		this.camera.projectionMatrixInverse.copy(projection).invert();
		this.camera.layers.set(0);
		const auto = renderer.autoClear;
		try {
			renderer.autoClear = true;
			renderer.setRenderTarget(this.capture);
			renderer.render(this.scene, this.camera);
			renderer.setRenderTarget(this.intermediate);
			this.first.render(renderer);
			renderer.setRenderTarget(this.blurred);
			this.second.render(renderer);
		} finally {
			renderer.setRenderTarget(current);
			renderer.autoClear = auto;
		}
		this.eye.copy(eye.matrixWorld);
		this.projection.copy(eye.projectionMatrix);
		this.ready = true;
		return 3;
	}

	dispose() {
		this.backdrop.clear();
		this.scene.clear();
		this.capture.dispose();
		this.blurred.dispose();
		this.intermediate.dispose();
		this.firstPass.dispose();
		this.secondPass.dispose();
		this.floor?.dispose();
		this.screen.removeFromParent();
		this.screen.geometry.dispose();
		this.background.dispose();
	}
}
