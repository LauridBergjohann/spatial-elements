import { smoothFade, spatialMotion } from '../catalog/transitionTiming.js';
import * as THREE from 'three/webgpu';
import type {
	SpatialGeometryCapture,
	SpatialElementProjection
} from '../catalog/SpatialGeometryCapture.js';

import type {
	SpatialEnvironment,
	SpatialHeroElement,
	SpatialDetailEnvironment
} from '../spatial-element/spatialHero.js';
import { resolveSpatialElementGeometry } from '../spatial-element/spatialElementGeometry.js';
import { interpolatePose } from '../catalog/CatalogSpatialElementLayer.js';
import { signature } from './SpatialEnvironmentWorld.js';
import { environmentVisibility } from './environmentVisibility.js';
import { TaskLight } from './TaskLight.js';
import { DetailEnvironment, worldCamera } from './DetailEnvironment.js';
import { EnvironmentBlend } from './EnvironmentBlend.js';
import { withRendererState } from './rendererState.js';
import type { resolveStageProfile } from './resolveStageProfile.js';

type Profile = ReturnType<typeof resolveStageProfile>;
export function compatibleWorld(
	environment: SpatialEnvironment,
	item: SpatialHeroElement,
	detail: SpatialDetailEnvironment
) {
	const { element, placementId: _placementId, href: _href, label: _label, ...placement } = item;
	return (
		!!element.geometry &&
		!!detail.environment &&
		signature(environment) ===
			signature({ ...detail.environment, hdr: detail.environment.hdr ?? element.hdr }) &&
		signature(placement) === signature(detail.environmentOptions?.placement ?? {})
	);
}

export function matchesProduct(
	item: SpatialHeroElement,
	environment: SpatialEnvironment,
	profile: Profile
) {
	const element = item.element;
	const pair = element.geometry && resolveSpatialElementGeometry(element.geometry);
	// A hero may use the full asset for its preview too (thin shelves, rails).
	// Only normalize that explicit promotion. The frame, High resource including
	// revision, and all other identity checks must still match the detail page.
	const expected =
		pair && pair.low === pair.high && profile.lodPair
			? { ...profile.lodPair, low: profile.lodPair.high }
			: profile.lodPair;
	return (
		!!profile.detailEnvironment &&
		profile.spatialElementId === element.id &&
		!!pair &&
		signature(pair) === signature(expected) &&
		signature(element.model ?? {}) === signature(profile.model) &&
		compatibleWorld(environment, item, profile.detailEnvironment)
	);
}

/** Extract the actual (possibly cropped and off-axis) frustum from the
 * normalized model-to-clip map. Only depth is replaced for the larger room. */
export function flightCamera(frame: SpatialElementProjection, placement: THREE.Matrix4) {
	const source = new THREE.PerspectiveCamera();
	source.coordinateSystem = THREE.WebGPUCoordinateSystem;
	frame.camera.decompose(source.position, source.quaternion, source.scale);
	source.updateMatrixWorld();
	const p = source.projectionMatrix
		.copy(frame.clip)
		.multiply(frame.model.clone().invert())
		.multiply(frame.camera);
	p.multiplyScalar(-1 / p.elements[11]);
	return worldCamera(source, frame.model, placement);
}

/** Arc about the authored product origin with logarithmic dolly distance.
 * Endpoints include the asymmetric panel framing and hero crop. */
export function sampleFlight(
	a: THREE.PerspectiveCamera,
	b: THREE.PerspectiveCamera,
	pa: THREE.Matrix4,
	pb: THREE.Matrix4,
	t: number
) {
	const placed = interpolatePose(pa, pb, t);
	const v = a.position.clone().sub(new THREE.Vector3().setFromMatrixPosition(pa));
	const w = b.position.clone().sub(new THREE.Vector3().setFromMatrixPosition(pb));
	const distance = Math.exp(
		THREE.MathUtils.lerp(
			Math.log(Math.max(0.0001, v.length())),
			Math.log(Math.max(0.0001, w.length())),
			t
		)
	);
	// Match the hero's depth precision at the room end of a flight. A fixed
	// 0.3 mm near plane loses the gap between a screen and its bezel at 2 m.
	const near = THREE.MathUtils.clamp(distance * 0.04, 0.0003, 0.05);
	const eye = new THREE.PerspectiveCamera(45, 1, near, 1000);
	eye.coordinateSystem = THREE.WebGPUCoordinateSystem;
	const arc = new THREE.Quaternion().setFromUnitVectors(v.normalize(), w.normalize());
	eye.position
		.setFromMatrixPosition(placed)
		.addScaledVector(v.applyQuaternion(new THREE.Quaternion().slerp(arc, t)), distance);
	eye.quaternion.slerpQuaternions(a.quaternion, b.quaternion, t);
	eye.updateMatrixWorld();
	eye.updateProjectionMatrix();
	const p = eye.projectionMatrix.elements;
	for (const i of [0, 1, 2, 4, 5, 6, 8, 9]) {
		p[i] = THREE.MathUtils.lerp(a.projectionMatrix.elements[i], b.projectionMatrix.elements[i], t);
	}
	// Keep the focus inside the interpolated framing even on the way back
	// from a steep underside view. Slerp alone can send it beyond the edge.
	const point = (m: THREE.Matrix4, c: THREE.PerspectiveCamera) =>
		new THREE.Vector3().setFromMatrixPosition(m).project(c);
	const desired = point(pa, a).lerp(point(pb, b), t);
	const actual = point(placed, eye);
	p[8] += actual.x - desired.x;
	p[9] += actual.y - desired.y;
	eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
	return { eye, placed };
}

export interface FlightSource {
	drawsHigh?: boolean;
	heroSupport?: number;
	/** Optional shared hero instance for a complete assembly returning from overview. */
	returnModel?: THREE.Object3D;
	item: SpatialHeroElement;
	detail: DetailEnvironment;
	siblings: THREE.Object3D[];
	bottom: number;
	valid: () => boolean;
}

export class LiveEnvironmentFlight {
	// Three caches render lists and node bindings per camera. Keep one GPU
	// camera from the stationary first frame until the destination takes over.
	private readonly camera = new THREE.PerspectiveCamera();

	private canvas = document.createElement('canvas');
	private output = new THREE.CanvasTarget(this.canvas);
	private blend?: EnvironmentBlend;
	private neutral = new THREE.MeshBasicNodeMaterial({
		depthWrite: false,
		depthTest: false,
		transparent: true,
		toneMapped: false
	});
	private cover = new THREE.QuadMesh(this.neutral);
	private width = 0;
	private height = 0;
	private progress = 0;
	private target?: SpatialElementProjection;
	private from: SpatialElementProjection;
	// Both projections are snapshots. Rebuild only on a rebind or change of room placement.
	private path?: { target: SpatialElementProjection; canonical: THREE.Matrix4;
		start: THREE.PerspectiveCamera; finish: THREE.PerspectiveCamera };
	private end?: ReturnType<typeof sampleFlight>;
	private detailVisibility = { support: 1, background: 1, validity: 1 };
	private disposed = false;
	private heroBottom: number;
	private list?: { element: HTMLElement; top: number; clip: string };
	private lastFrame = -1;
	private version = 0;
	constructor(
		private source: FlightSource,
		private capture: SpatialGeometryCapture,
		private container: HTMLElement,
		readonly forward: boolean,
		background: string
	) {
		this.neutral.color.set(background);
		this.from = capture.sourceProjection;
		this.heroBottom = source.bottom;
		this.canvas.setAttribute('aria-hidden', 'true');
		this.canvas.dataset.environmentFlight = '';
		this.canvas.style.cssText =
			'position:fixed;top:0;left:0;max-width:none;max-height:none;pointer-events:none;z-index:1;';
	}
	get drawsHigh() {
		return this.source.drawsHigh ?? (this.source.item.element.geometry?.heroLod !== 'low');
	}

	matches(profile: Profile) {
		return matchesProduct(this.source.item, this.source.detail.lease.value.env, profile);
	}
	setDetail(detail?: DetailEnvironment) {
		if (detail) {
			const { support, background, validity } = detail.stats;
			this.detailVisibility = { support, background, validity };
		}
	}
	setBottom(bottom: number) {
		this.heroBottom = bottom;
		// On return the actual list is already mounted above the WebGPU
		// canvases. Its hero and navigation live outside this scroll surface.
		const element = this.container.querySelector<HTMLElement>('[data-catalog-list]');
		if (element) {
			const clip = this.list?.element === element ? this.list.clip : element.style.clipPath;
			this.list = { element, top: element.getBoundingClientRect().top, clip };
		}
	}
	setTarget(target: SpatialElementProjection, t: number) {
		this.progress = t;
		this.target = target;
		this.version++;
	}
	get stats() {
		return {
			live: Boolean(this.end),
			eye: this.end?.eye.position.toArray(),
			environment: this.source.detail.stats
		};
	}
	render(renderer: THREE.WebGPURenderer, pixelRatio: number) {
		if (this.disposed || !this.source.valid() || !this.target) return false;
		const detail = this.source.detail;
		if (this.lastFrame === this.version && this.width === innerWidth && this.height === innerHeight)
			return true;
		const t = this.progress;
		const origin = this.from;
		const destination = this.target;
		const canonical = detail.frame(innerWidth < innerHeight, this.capture.model);
		const pa = this.forward ? origin.model : canonical;
		const pb = this.forward ? canonical : destination.model;
		if (this.path?.target !== destination || !this.path.canonical.equals(canonical)) {
			this.path = { target: destination, canonical: canonical.clone(),
				start: flightCamera(origin, pa), finish: flightCamera(destination, pb) };
		}
		const { start, finish } = this.path;
		const sample = sampleFlight(start, finish, pa, pb, t);
		const placed = sample.placed;
		const eye = this.camera.copy(sample.eye);
		eye.coordinateSystem = THREE.WebGPUCoordinateSystem;
		eye.updateMatrixWorld(true);
		const relocating = pa.elements.some((value, i) => Math.abs(pb.elements[i] - value) > 1e-5);
		const amount = this.forward ? t : 1 - t;
		const timing = spatialMotion.environment;
		const mix = smoothFade(amount, timing.mix);
		const pivot = new THREE.Vector3().setFromMatrixPosition(placed);
		const focus = eye.position
			.clone()
			.addScaledVector(eye.getWorldDirection(new THREE.Vector3()), eye.position.distanceTo(pivot));
		const view = environmentVisibility(
			detail.lease.value.env,
			detail.options,
			eye.position,
			focus,
			0
		);
		// A return from underneath must cross the plane before the table can
		// reappear. Let only the final hero pose override the grazing-angle rule.
		const heroWeight = 1 - smoothFade(amount, timing.support);
		const heroSupport = this.source.heroSupport ?? 1;
		// An intentionally hidden tray belongs only to the hero. Let it dissolve
		// across the move even before the first measured detail frame is ready.
		const tray = detail.options.surfaceVisibility === 'hidden';
		const visibility = {
			support: tray
				? heroSupport * (1 - smoothFade(amount, timing.tray))
				: Math.min(
						1 + (this.detailVisibility.support - 1) * amount,
						THREE.MathUtils.lerp(view.support, heroSupport, heroWeight)
					),
			background: Math.min(
				1 + (this.detailVisibility.background - 1) * amount,
				THREE.MathUtils.lerp(view.background, 1, heroWeight)
			),
			validity: view.validity
		};
		const shift = new THREE.Vector3()
			.setFromMatrixPosition(placed)
			.sub(new THREE.Vector3().setFromMatrixPosition(canonical));
		const model = this.source.returnModel ?? this.capture.model;
		const draw = (siblings: boolean) => {
			const objects = siblings ? this.source.siblings : [];
			const parents = objects.map((o) => o.parent);
			try {
				for (const o of objects) {
					if (o instanceof TaskLight) o.visible = detail.lease.value.lighting.taskLights;
					detail.scene.add(o);
				}
				detail.draw(
					renderer,
					model,
					eye,
					true,
					String(siblings) + (relocating ? amount : ''),
					focus,
					0,
					(opacity) => {
						this.neutral.opacity = opacity;
						this.cover.render(renderer);
					},
					{ placed, siblings, shift, visibility }
				);
			} finally {
				objects.forEach((o, i) => {
					o.removeFromParent();
					parents[i]?.add(o);
				});
			}
		};
		const autoClear = renderer.autoClear,
			exposure = renderer.toneMappingExposure,
			output = renderer.getOutputRenderTarget();
		try {
			withRendererState(renderer, () => {
				renderer.setCanvasTarget(this.output);
				renderer.setRenderTarget(null);
				renderer.setOutputRenderTarget(null);
				if (this.width !== innerWidth || this.height !== innerHeight) {
					this.width = innerWidth;
					this.height = innerHeight;
					renderer.setPixelRatio(pixelRatio);
					// Match the destination renderer's CSS pixels exactly. A percentage
					// width excludes classic scrollbar gutters from the flight canvas
					// even though both projection matrices include them.
					renderer.setSize(this.width, this.height, true);
				}
				renderer.setViewport(0, 0, this.width, this.height);
				renderer.setScissorTest(false);
				// Hero draws directly with its environment exposure. Detail is
				// tone-mapped when the stage presents the linear scene texture.
				// Match both endpoints, including frames that blend siblings.
				renderer.toneMappingExposure = THREE.MathUtils.lerp(
					detail.lease.value.lighting.exposure, exposure,
					smoothFade(amount, timing.exposure)
				);
				renderer.autoClear = false;
				renderer.setClearColor(0x302a22, 1);
				renderer.clear();
				// Prime the dissolve on the stationary source frame, before the clock
				// starts. Both passes share the exact same camera and retained product.
				if (this.source.siblings.length && (!this.end || (mix > 0 && mix < 1))) {
					draw(false);
					this.blend ??= new EnvironmentBlend(true);
					this.blend.composite(renderer, () => draw(true), 1 - mix);
				} else draw(mix === 0 && this.source.siblings.length > 0);
			});
		} finally {
			renderer.toneMappingExposure = exposure;
			renderer.autoClear = autoClear;
			renderer.setOutputRenderTarget(output);
		}
		const bottom = Math.max(0, innerHeight - this.heroBottom) * (1 - amount);
		if (this.list) {
			const { element, top } = this.list;
			element.style.clipPath = 'inset(' + Math.max(0, innerHeight - bottom - top) + 'px -100vw 0)';
		}
		this.canvas.style.clipPath = bottom > 0.1 ? 'inset(0 0 ' + bottom + 'px 0)' : 'none';
		if (!this.canvas.isConnected) {
			this.container.appendChild(this.canvas);
			document.documentElement.dataset.spatialFlight = '';
		}
		this.end = sample;
		this.lastFrame = this.version;
		this.capture.submitLive(
			{
				model: placed,
				camera: eye.matrixWorld.clone(),
				clip: eye.projectionMatrix.clone().multiply(eye.matrixWorldInverse).multiply(placed)
			},
			t
		);
		return true;
	}
	dispose() {
		if (this.disposed) return;
		this.disposed = true;
		if (this.list) this.list.element.style.clipPath = this.list.clip;
		if (this.canvas.isConnected) delete document.documentElement.dataset.spatialFlight;
		this.canvas.remove();
		this.output.dispose();
		this.blend?.dispose();
		this.neutral.dispose();
		this.source.detail.dispose();
	}
}
