import * as THREE from 'three/webgpu';
import {
	float,
	mix,
	mrt,
	output,
	positionView,
	screenUV,
	select,
	smoothstep,
	texture,
	uniform,
	uv,
	vec3,
	vec4
} from 'three/tsl';
import type { SpatialEnvironment } from '../spatial-element/spatialHero.js';
import type { EnvironmentLighting } from './environmentTheme.js';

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
	// Eight-bit linear output quantises the dark side of a blurred silhouette
	// before the final tone mapping. Preserve fractional colour and depth.
	private readonly blurred = new THREE.RenderTarget(1, 1, { depthBuffer: false, type: THREE.HalfFloatType });
	private readonly depthOutput: THREE.MRTNode;
	private readonly depthScale: number;
	private readonly rays = uniform(new THREE.Matrix3());
	private readonly origin = uniform(new THREE.Vector3());
	private readonly rotation = new THREE.Matrix4();
	private readonly lens = new THREE.Matrix3();
	private anchored = false;
	private readonly viewport = new THREE.Vector4();
	private readonly display = new THREE.Vector2();
	private readonly projection = new THREE.Matrix4();
	private readonly eye = new THREE.Matrix4();
	private readonly background = new THREE.MeshBasicNodeMaterial();
	private readonly screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.background);
	private ready = false;
	invalidate() { this.ready = false; }
	private floor?: THREE.MeshStandardNodeMaterial;
	private readonly fillLights: THREE.DirectionalLight[] = [];

	syncMaps(material: THREE.MeshStandardMaterial | THREE.MeshStandardNodeMaterial) {
		if (!this.floor) return;
		for (const key of ['map', 'roughnessMap', 'normalMap'] as const) this.floor[key] = material[key];
		this.ready = false;
	}

	/** A stationary eye may reuse its capture only while the baked lighting also matches. */
	syncLighting(lighting: EnvironmentLighting) {
		this.ready = false;
		if (!this.floor) return;
		this.floor.color.set(lighting.color);
		this.floor.roughness = lighting.roughness;
		if (this.floor.envMap) this.floor.envMapIntensity = lighting.reflectionIntensity ?? lighting.roomIntensity;
		this.scene.environmentIntensity = lighting.roomIntensity;
		this.syncLights(lighting.roomLights);
	}

	private syncLights(lights: EnvironmentLighting['roomLights']) {
		while (this.fillLights.length > lights.length) {
			const light = this.fillLights.pop()!;
			light.removeFromParent();
			light.dispose();
		}
		for (const [i, source] of lights.entries()) {
			const light = this.fillLights[i] ??= new THREE.DirectionalLight();
			light.position.fromArray(source.position);
			light.color.set(source.color ?? '#ffffff');
			light.intensity = source.intensity ?? 2;
			if (!light.parent) this.scene.add(light);
		}
	}

	constructor(
		private readonly options: Focus,
		support: THREE.Group
	) {
		// Pack inverse distance in unused alpha. The first-pass colour and
		// depth resolve at exactly the same samples, including foliage edges.
		this.capture.texture.name = 'room';
		this.depthScale = Math.max(0.001, options.near * 0.5);
		this.depthOutput = mrt({
			room: vec4(output.rgb, positionView.z.negate().reciprocal().mul(this.depthScale).clamp())
		});
		// At twice the output resolution each texel centre of the first pass
		// falls between four source texels. Integrate the whole 2x2 footprint
		// there. Pairing taps before reduction would skip some of those texels
		// and make thin, bright edges pulse as the camera moves.
		const filter = (map: THREE.Texture, axis: typeof this.horizontal, material: THREE.NodeMaterial, reduce: boolean) => {
			const source = texture(map);
			let colour = source.sample(uv()).mul(this.centre);
			for (let i = 0; i < (reduce ? this.coverage.length : this.taps.length); i++) {
				const delta = reduce ? axis.mul(i + 1) : axis.mul(this.taps[i].x);
				const symmetric = source.sample(uv().sub(delta)).add(source.sample(uv().add(delta)));
				colour = colour.add(symmetric.mul(reduce ? this.coverage[i] : this.taps[i].y));
			}
			material.fragmentNode = colour;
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
		const room = texture(this.blurred.texture);
		const ray = this.rays.mul(vec3(screenUV, 1));
		const uvAtInfinity = ray.xy.div(ray.z);
		const shift = this.origin.xy.sub(uvAtInfinity.mul(this.origin.z));
		const guess = uvAtInfinity.add(shift.div(Math.max(0.001, this.options.far)));
		// Detail views, flights and manual rotations already have an exact
		// capture. Skip the dependent depth read when the eyes coincide.
		const inverseDepth = room.sample(guess).level(float(0)).a.mul(1 / this.depthScale);
		const coords = select(
			this.origin.dot(this.origin).greaterThan(0),
			uvAtInfinity.add(shift.mul(inverseDepth)),
			uvAtInfinity
		);
		return room.sample(coords).rgb.mul(this.intensity);
	}

	/** Transform the current viewing ray and eye into the capture's projective
	 * coordinates. At each pixel the ray is intersected with the stored view
	 * depth. The perspective divide also accounts for off-centre card crops. */
	private project(eye: THREE.PerspectiveCamera, reference: THREE.PerspectiveCamera) {
		const a = eye.projectionMatrix.elements, b = reference.projectionMatrix.elements;
		const { x, y } = this.crop.value;
		if (eye === reference) {
			this.rays.value.set(x, 0, (1 - x) / 2, 0, y, (1 - y) / 2, 0, 0, 1);
			this.origin.value.set(0, 0, 0);
			return;
		}
		this.rotation.multiplyMatrices(reference.matrixWorldInverse, eye.matrixWorld);
		const rays = this.rays.value.set(
			2 / a[0], 0, (a[8] - 1) / a[0],
			0, -2 / a[5], (a[9] + 1) / a[5],
			0, 0, -1
		);
		rays.premultiply(this.lens.setFromMatrix4(this.rotation));
		this.lens.set(
			x * b[0] / 2, 0, (x * b[8] - 1) / 2,
			0, -y * b[5] / 2, (-y * b[9] - 1) / 2,
			0, 0, -1
		);
		rays.premultiply(this.lens);
		this.origin.value.setFromMatrixPosition(this.rotation).applyMatrix3(this.lens);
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
		lights: EnvironmentLighting['roomLights']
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
		this.syncLights(lights);
		const amount = smoothstep(this.options.near, this.options.far, positionView.z.negate());
		material.outputNode = mix(
			output,
			vec4(this.roomColour(), 1),
			amount
		);
		this.floor = distant.material;
		this.floor.transparent = true;
	}

	/** Detail, scroll warm-up and the live flight fill the same display. The
	 * temporary scene attachment can change size even with a stationary eye.
	 * Keep the room's guard band, filter footprint and cached pixels invariant. */
	renderDetail(renderer: THREE.WebGPURenderer, eye: THREE.PerspectiveCamera, softness: number, floorOpacity: number) {
		return this.render(renderer, eye, softness, floorOpacity, false, undefined,
			renderer.getDrawingBufferSize(this.display));
	}

	/** Number of additional draws for the stage diagnostics. */
	render(renderer: THREE.WebGPURenderer, eye: THREE.PerspectiveCamera, softness = 0, floorOpacity = 1, preview = false, anchor?: THREE.PerspectiveCamera, display?: THREE.Vector2) {
		const current = renderer.getRenderTarget();
		const view = display
			? this.viewport.set(0, 0, display.x, display.y)
			: current?.viewport ?? renderer.getViewport(this.viewport);
		const reference = anchor ?? eye;
		const anchored = !!anchor;
		// Sampling a card at one fifth resolution loses whole strips of ceiling
		// lights between frames. Keep a minimum angular sample density before
		// filtering, while retaining the same cap on the large hero and detail.
		const longEdge = Math.max(1, view.z, view.w);
		// Only the coverage pass uses twice this resolution. Keep both filter
		// targets small when a sensor drives several visible cards at once.
		const minimum = preview
			? Math.max(this.floor ? 192 : 128, this.options.previewResolution || 0)
			: 288;
		const scale = Math.min(512, Math.max(minimum, longEdge * (preview ? 0.2 : 0.27))) / longEdge;
		const innerWidth = Math.max(1, Math.round(view.z * scale));
		const innerHeight = Math.max(1, Math.round(view.w * scale));
		// Allow passive yaw/pitch to reveal the edges beyond the neutral pose.
		const pad = anchored ? Math.ceil(Math.min(innerWidth, innerHeight) * 0.14) : 0;
		const width = innerWidth + 2 * (border + pad), height = innerHeight + 2 * (border + pad);
		this.crop.value.set(innerWidth / width, innerHeight / height);
		this.project(eye, reference);
		if (
			this.ready &&
			anchored === this.anchored &&
			softness === this.softness &&
			floorOpacity === this.floorOpacity &&
			width === this.blurred.width &&
			height === this.blurred.height &&
			this.projection.equals(reference.projectionMatrix) &&
			this.eye.equals(reference.matrixWorld)
		)
			return 0;
		if (!this.ready || width !== this.blurred.width || height !== this.blurred.height ||
			softness !== this.softness) {
			this.capture.setSize(width * 2, height * 2);
			this.intermediate.setSize(width, height);
			this.blurred.setSize(width, height);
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
		this.camera.copy(reference);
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
		const previousMRT = renderer.getMRT?.() ?? null;
		try {
			renderer.autoClear = true;
			renderer.setRenderTarget(this.capture);
			if (anchored || previousMRT) renderer.setMRT(anchored ? this.depthOutput : null);
			renderer.render(this.scene, this.camera);
			if (anchored) renderer.setMRT(null);
			renderer.setRenderTarget(this.intermediate);
			this.first.render(renderer);
			renderer.setRenderTarget(this.blurred);
			this.second.render(renderer);
		} finally {
			if (anchored || previousMRT) renderer.setMRT(previousMRT);
			renderer.setRenderTarget(current);
			renderer.autoClear = auto;
		}
		this.anchored = anchored;
		this.eye.copy(reference.matrixWorld);
		this.projection.copy(reference.projectionMatrix);
		this.ready = true;
		return 3;
	}

	dispose() {
		this.syncLights([]);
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
