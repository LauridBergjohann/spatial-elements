import * as THREE from 'three/webgpu';
import { firstHeroPaint, heroJourneyTiming } from '../catalog/transitionTiming.js';
import { HeroDissolve } from './HeroDissolve.js';
import { SceneFlightLayers } from './SceneFlightLayers.js';
import type { SpatialHeroScene } from './SpatialHeroScene.js';
import { withRendererState } from './rendererState.js';

type View = NonNullable<ReturnType<SpatialHeroScene['journeyView']>>;
type Picked = NonNullable<ReturnType<SpatialHeroScene['heroPick']>>;
type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;
type Placement = { id: string; placement?: string; index: number };

/** Placement IDs break ties between repeated copies of one object. Never
 * borrow a destination twice, even if it is also on the outgoing page. */
export function pairHeroObjects<T extends Placement>(a: T[], b: T[]) {
	const source = [...a].sort((x, y) => x.index - y.index);
	const available = [...b].sort((x, y) => x.index - y.index);
	const pairs: { from: T; to: T }[] = [];
	for (const exact of [true, false]) {
		for (const from of source) {
			if (pairs.some((pair) => pair.from === from)) continue;
			const index = available.findIndex(
				(to) => to.id === from.id && (!exact || to.placement === from.placement)
			);
			if (index !== -1) pairs.push({ from, to: available.splice(index, 1)[0] });
		}
	}
	return pairs;
}

export function interpolateLens(
	eye: THREE.PerspectiveCamera,
	a: THREE.PerspectiveCamera,
	b: THREE.PerspectiveCamera,
	t: number,
	aspect: number
) {
	const mix = THREE.MathUtils.lerp;
	eye.position.lerpVectors(a.position, b.position, t);
	eye.quaternion.slerpQuaternions(a.quaternion, b.quaternion, t);
	eye.fov = mix(a.getEffectiveFOV(), b.getEffectiveFOV(), t);
	eye.near = mix(a.near, b.near, t);
	eye.far = mix(a.far, b.far, t);
	eye.aspect = aspect;
	eye.coordinateSystem = b.coordinateSystem;
	eye.updateProjectionMatrix();
	// Preserve a panned, off-axis start lens, not just the camera rotation.
	for (const i of [8, 9])
		eye.projectionMatrix.elements[i] = mix(
			a.projectionMatrix.elements[i],
			b.projectionMatrix.elements[i],
			t
		);
	eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
	eye.updateMatrixWorld();
}

function track(node: THREE.Group, end: THREE.Group) {
	const position = node.position.clone();
	const rotation = node.quaternion.clone();
	const scale = node.scale.clone();
	return (t: number) => {
		// Move out of the departing group before the lens reaches the new one.
		node.position.lerpVectors(position, end.position, t * (1.45 - 0.45 * t));
		node.quaternion.slerpQuaternions(rotation, end.quaternion, t);
		node.scale.lerpVectors(scale, end.scale, t);
	};
}

type Traveller = { root: THREE.Group; contact?: THREE.Group };

// Baked contact patches can have different lighting and UV tiles at
// each end. Carry both on the same transform without touching the live
// destination or owning its atlas. Ordinary multi-foot contacts stay as-is.
function blendPatches(from?: THREE.Group, to?: THREE.Group) {
	if (!from || !to || from.children.length !== 1 || to.children.length !== 1) return;
	const [a] = from.children, [b] = to.children;
	if (!(a instanceof THREE.Mesh) || !(b instanceof THREE.Mesh) ||
		!(a.material instanceof THREE.MeshBasicMaterial) ||
		!(b.material instanceof THREE.MeshBasicMaterial) ||
		!a.material.map || !b.material.map || a.material.map === b.material.map) return;
	const incoming = b.clone();
	incoming.material = b.material.clone();
	const start = a.material.opacity, end = b.material.opacity;
	incoming.material.opacity = 0;
	from.add(incoming);
	return {
		sample(t: number) {
			a.material.opacity = start * (1 - t);
			incoming.material.opacity = end * t;
		},
		reset() {
			a.material.opacity = start;
			incoming.removeFromParent();
			incoming.material.dispose();
		}
	};
}

/** A changing lens can turn even a straight world-space path into an arc.
 * Follow the same point on the model in viewport Y, retaining the authored
 * depth, horizontal travel and rotation. Both groups live at scene level. */
export function trackHeroPair(
	from: Traveller,
	to: Traveller,
	camera: THREE.PerspectiveCamera,
	start: Box
) {
	const move = track(from.root, to.root);
	const contact = from.contact && to.contact ? track(from.contact, to.contact) : undefined;
	const patches = blendPatches(from.contact, to.contact);
	const bounds = new THREE.Box3().setFromObject(from.root);
	const centre = from.root.worldToLocal(bounds.getCenter(new THREE.Vector3()));
	const point = new THREE.Vector3();
	const projected = new THREE.Vector3();
	function screenY(node: THREE.Group, lens: THREE.PerspectiveCamera, box: Box) {
		node.localToWorld(point.copy(centre)).applyMatrix4(lens.matrixWorldInverse);
		if (point.z >= -lens.near) return NaN;
		const y = projected.copy(point).applyMatrix4(lens.projectionMatrix).y;
		return box.top + (1 - y) * box.height / 2;
	}
	const y0 = bounds.isEmpty() || !from.root.matrixWorld.determinant()
		? NaN : screenY(from.root, camera, start);
	return {
		reset() {
			move(0);
			contact?.(0);
			patches?.reset();
		},
		sample(t: number, eye: THREE.PerspectiveCamera, box: Box, target: THREE.PerspectiveCamera, end: Box) {
			move(t);
			contact?.(t);
			patches?.sample(t);
			if (t === 0 || t === 1 || !Number.isFinite(y0) || box.height <= 0) return;
			const y1 = screenY(to.root, target, end);
			const y = screenY(from.root, eye, box);
			// Shift parallel to camera up at the current view-space depth.
			const distance = (y - THREE.MathUtils.lerp(y0, y1, t)) * 2 / box.height;
			const offset = distance * -point.z / eye.projectionMatrix.elements[5];
			if (!Number.isFinite(offset)) return;
			const delta = point.set(0, offset, 0).applyQuaternion(eye.quaternion);
			from.root.position.add(delta);
			if (contact) from.contact!.position.add(delta);
		}
	};
}

function cacheRoom(
	renderer: THREE.WebGPURenderer,
	view: View,
	target: THREE.RenderTarget,
	shared: View['models'],
	{
		width,
		height
	}: Pick<Box, 'width' | 'height'> = view.registration.canvas.getBoundingClientRect()
) {
	const ratio = Math.min(1, Math.sqrt(1555200 / Math.max(1, width * height)));
	target.setSize(Math.max(1, Math.round(width * ratio)), Math.max(1, Math.round(height * ratio)));
	const hidden = shared.flatMap(({ root, contact }) => (contact ? [root, contact] : [root]));
	const previous = hidden.map((node) => node.visible);
	try {
		for (const node of hidden) node.visible = false;
		renderer.setRenderTarget(target);
		renderer.autoClear = true;
		renderer.toneMappingExposure = view.exposure;
		view.draw(renderer);
	} finally {
		hidden.forEach((node, i) => {
			node.visible = previous[i];
		});
	}
}

function withHeroOutput<T>(renderer: THREE.WebGPURenderer, view: View, render: () => T) {
	const { autoClear, toneMappingExposure } = renderer;
	const shadows = renderer.shadowMap.enabled;
	const output = renderer.getOutputRenderTarget();
	try {
		return withRendererState(renderer, () => {
			renderer.setCanvasTarget(view.target);
			renderer.setOutputRenderTarget(null);
			renderer.setRenderTarget(null);
			renderer.setScissorTest(false);
			renderer.autoClear = true;
			renderer.shadowMap.enabled = true;
			return render();
		});
	} finally {
		renderer.autoClear = autoClear;
		renderer.toneMappingExposure = toneMappingExposure;
		renderer.shadowMap.enabled = shadows;
		renderer.setOutputRenderTarget(output);
	}
}

function createComposite(to: View) {
	const scene = new THREE.Scene();
	const dissolve = new HeroDissolve();
	scene.backgroundNode = dissolve.background();
	scene.environment = to.scene.environment;
	scene.environmentRotation.copy(to.scene.environmentRotation);
	const lamps = to.lights.map((light) => {
		const lamp = new THREE.DirectionalLight(light.color, light.intensity);
		lamp.position.copy(light.position);
		scene.add(lamp);
		return lamp;
	});
	return {
		scene,
		dissolve,
		dispose() {
			scene.clear();
			scene.backgroundNode = null;
			dissolve.dispose();
			for (const light of lamps) light.dispose();
		}
	};
}

function gpuQueue(renderer: THREE.WebGPURenderer) {
	return (renderer.backend as unknown as { device?: GPUDevice }).device?.queue;
}

/** Prepare both endpoints. A newer frame of the desk invalidates only its
 * own cached image, including after an orbit, tilt or mesh refinement. */
export function prepareHeroRoom(
	renderer: THREE.WebGPURenderer,
	source: SpatialHeroScene,
	destination: SpatialHeroScene
) {
	const from = source.journeyView();
	const to = destination.journeyView();
	if (!from || !to) return;
	const pairs = pairHeroObjects(from.models, to.models);
	const shared = pairs.map((pair) => pair.to);
	if (!shared.length) return;
	const frame = to.registration.frame();
	destination.render(renderer, 1, true);
	const composite = createComposite(to);
	try {
		withHeroOutput(renderer, to, () => {
			const { dissolve, scene } = composite;
			cacheRoom(renderer, to, dissolve.to, shared, frame);
			cacheRoom(
				renderer,
				from,
				dissolve.from,
				pairs.map((pair) => pair.from)
			);
			// Prime the actual dissolve and lighting pipelines on the detached
			// canvas. Borrow only destination objects, never the interactive ones.
			const nodes = shared.flatMap(({ root, contact }) => (contact ? [root, contact] : [root]));
			try {
				scene.add(...nodes);
				renderer.setRenderTarget(null);
				renderer.setPixelRatio(1);
				renderer.setSize(32, 32, false);
				renderer.setViewport(0, 0, 32, 32);
				renderer.shadowMap.enabled = false;
				renderer.render(scene, to.camera);
			} finally {
				to.scene.add(...nodes);
			}
		});
		let ready = false;
		void gpuQueue(renderer)
			?.onSubmittedWorkDone()
			.then(
				() => {
					ready = true;
				},
				() => {}
			);
		const projection = to.camera.projectionMatrix.clone();
		const view = to.camera.matrixWorldInverse.clone();
		return {
			composite,
			get ready() {
				return ready;
			},
			matchesSource: (current: View) =>
				from.registration === current.registration && from.roomRevision === current.roomRevision,
			matches: (end: Box, camera: THREE.PerspectiveCamera, hidden: View['models']) =>
				Math.abs(end.width - frame.width) < 1 &&
				Math.abs(end.height - frame.height) < 1 &&
				projection.equals(camera.projectionMatrix) &&
				view.equals(camera.matrixWorldInverse) &&
				shared.length === hidden.length &&
				shared.every((item) => hidden.some((h) => h.root === item.root))
		};
	} catch (error) {
		composite.dispose();
		throw error;
	}
}

/** Retain the presented WebGPU canvas across the route swap. Rasterise the
 * non-travelling objects once per endpoint. Only shared geometry and the
 * procedural background use the GPU on each animation frame. */
export class HeroJourney {
	private readonly layers: SceneFlightLayers;
	private readonly start: Box;
	private readonly canvas: HTMLCanvasElement;
	private readonly eye = new THREE.PerspectiveCamera();
	private composite?: ReturnType<typeof createComposite>;
	private readonly tracks: ReturnType<typeof trackHeroPair>[] = [];
	private readonly timeout: ReturnType<typeof setTimeout>;
	private readonly abort = new AbortController();
	private readonly resolution = new THREE.Vector2();
	private startedAt?: number;
	private arrived = false;
	private end?: Box;
	private to?: View;
	private prepared?: ReturnType<typeof prepareHeroRoom>;

	usePreparedRoom(room: ReturnType<typeof prepareHeroRoom>) {
		this.prepared = room;
	}
	private closed = false;
	private primed = false;
	private prewarmed = false;
	private warming = false;
	private queued = 0;
	private attached = false;
	private landingIndex?: number;
	private lens?: { projection: THREE.Matrix4; view: THREE.Matrix4 };
	private readonly config: ReturnType<View['registration']['read']>;
	private readonly originalFrame: ReturnType<View['registration']['frame']>;
	private readonly borrowed: THREE.Group[] = [];
	private firstMotion?: () => void;
	firstPaint?: Promise<void>;

	get sharedIds() {
		return new Set(this.from.models.map((model) => model.id));
	}

	onMotion(action: () => void) {
		this.firstMotion = action;
	}

	static capture(source: SpatialHeroScene, pick: Picked, cancel: () => void, inward = false, dark = false) {
		const view = source.journeyView();
		if (!view || !source.presented || document.hidden) return;
		const frame = view.registration.frame();
		if (frame.reducedMotion || frame.progress !== 0 || !view.registration.canvas.isConnected)
			return;
		return new HeroJourney(source, view, pick, cancel, inward, dark);
	}

	private constructor(
		private source: SpatialHeroScene,
		private from: View,
		private pick: Picked,
		cancel: () => void,
		private readonly inward: boolean,
		private readonly dark: boolean
	) {
		this.config = from.registration.read();
		this.originalFrame = from.registration.frame();
		source.freezePreview();
		this.canvas = from.registration.canvas;
		this.start = this.canvas.getBoundingClientRect();
		this.layers = new SceneFlightLayers(from.registration);
		this.layers.holdSurfaces(from.registration);
		this.layers.holdVisibleSections(this.canvas, this.start.top + this.start.height);
		this.canvas.dataset.heroJourney = pick.id;
		this.canvas.dataset.heroDirection = inward ? 'in' : 'out';
		this.canvas.style.cssText =
			'position:fixed;inset:auto;pointer-events:none;z-index:2;display:block;object-fit:fill;max-width:none;transform:none;opacity:1;visibility:visible';
		this.layers.sampleSurfaces(this.position(0), 0, this.inward, this.pick.origin);
		(this.layers.overlay ?? document.body).append(this.canvas);
		this.timeout = setTimeout(cancel, 10000);
		const { innerWidth: width, innerHeight: height } = window;
		const { signal } = this.abort;
		window.addEventListener(
			'keydown',
			(event) => {
				if (event.key === 'Escape') cancel();
			},
			{ signal }
		);
		window.addEventListener(
			'resize',
			() => {
				if (innerWidth !== width || innerHeight !== height) cancel();
			},
			{ signal }
		);
		document.addEventListener(
			'visibilitychange',
			() => {
				if (document.hidden) cancel();
			},
			{ signal }
		);
	}

	private position(t: number) {
		const a = this.start,
			b = this.end ?? a;
		const mix = (x: number, y: number) => THREE.MathUtils.lerp(x, y, t);
		const box = {
			left: mix(a.left, b.left),
			top: mix(a.top, b.top),
			width: mix(a.width, b.width),
			height: mix(a.height, b.height)
		};
		Object.assign(this.canvas.style, {
			left: box.left + 'px',
			top: box.top + 'px',
			width: box.width + 'px',
			height: box.height + 'px'
		});
		this.layers.sampleHero(box, t);
		return box;
	}

	private prepare(renderer: THREE.WebGPURenderer, target: SpatialHeroScene, to: View, early?: Box) {
		const pairs = pairHeroObjects(this.from.models, to.models);
		const selected = pairs.find(({ from }) => from.index === this.pick.index);
		if (!selected) return false;
		const end = (this.end = early ?? to.registration.canvas.getBoundingClientRect());
		if (!end.width || !end.height) return false;
		target.render(renderer, 1, true);
		// Read the destination projection before borrowing the source objects.
		// It includes the destination's camera, aspect and portrait placement.
		if (this.inward) {
			this.landingIndex = selected.to.index;
			const landing = target.heroPick(selected.to.index);
			if (!landing) return false;
			this.pick.origin.copy(landing.origin);
		}
		this.to = to;
		if (!early) {
			this.layers.beginHero(to.registration);
			this.attached = true;
		}
		const hidden = pairs.map((pair) => pair.to);
		const prepared = this.prepared;
		const reuse = prepared?.matches(end, to.camera, hidden) ? prepared : undefined;
		const { scene, dissolve } = (this.composite = reuse?.composite ?? createComposite(to));
		if (reuse) this.prepared = undefined;
		if (reuse?.matchesSource(this.from)) {
			this.prewarmed = reuse.ready;
		} else {
			cacheRoom(
				renderer,
				this.from,
				dissolve.from,
				pairs.map((pair) => pair.from)
			);
		}
		if (!reuse) cacheRoom(renderer, to, dissolve.to, hidden);
		for (const { from, to: dest } of pairs) {
			this.tracks.push(trackHeroPair(from, dest, this.from.camera, this.start));
			this.borrowed.push(from.root);
			scene.add(from.root);
			if (from.contact && dest.contact) {
				this.borrowed.push(from.contact);
				scene.add(from.contact);
			}
		}
		// One fixed allocation for the complete animation, irrespective of
		// changes in hero height. The lens follows the actual CSS rectangle.
		const w = Math.max(end.width, this.start.width),
			h = Math.max(end.height, this.start.height);
		const ratio = Math.min(1, Math.sqrt(1280000 / (w * h)));
		this.resolution.set(Math.round(w * ratio), Math.round(h * ratio));
		return true;
	}

	/** Submit motion on the outgoing canvas before Kit mounts the new page.
	 * Only an already rendered, validated pair may bypass the first-frame wait. */
	startPrepared(renderer: THREE.WebGPURenderer, target: SpatialHeroScene) {
		const room = this.prepared;
		const to = target.journeyView();
		if (!room?.ready || !to || !room.matchesSource(this.from)) return false;
		const { width, height } = to.registration.frame();
		const box = { width, height, left: 0, top: 0 };
		const shared = pairHeroObjects(this.from.models, to.models).map((pair) => pair.to);
		if (!room.matches(box, to.camera, shared)) return false;
		if (!withHeroOutput(renderer, this.from, () => this.prepare(renderer, target, to, box)))
			return false;
		this.lens = {
			projection: to.camera.projectionMatrix.clone(),
			view: to.camera.matrixWorldInverse.clone()
		};
		if (!this.render(renderer, target, true)) return false;
		this.firstPaint = firstHeroPaint();
		return true;
	}

	render(renderer: THREE.WebGPURenderer, target: SpatialHeroScene, early = false) {
		if (this.closed || document.hidden) return false;
		const endpoint = this.attached ? this.to : target.journeyView();
		if (!endpoint) return false;
		const frame = endpoint.registration.frame();
		if (frame.reducedMotion || frame.progress > 0 || !this.canvas.isConnected) return false;
		if (this.to && !early && !this.attached) {
			// The mounted registration must own the same models as the speculative one.
			if (endpoint.scene !== this.to.scene) return false;
			const end = endpoint.registration.canvas.getBoundingClientRect();
			if (!end.width || !end.height) return false;
			target.render(renderer, 1, true);
			if (
				Math.abs(end.width - this.end!.width) >= 1 ||
				Math.abs(end.height - this.end!.height) >= 1 ||
				!this.lens?.projection.equals(endpoint.camera.projectionMatrix) ||
				!this.lens.view.equals(endpoint.camera.matrixWorldInverse)
			) {
				if (this.landingIndex !== undefined) {
					const landing = target.heroPick(this.landingIndex);
					if (landing) this.pick.origin.copy(landing.origin);
				}
				const shared = pairHeroObjects(this.from.models, endpoint.models).map((pair) => pair.to);
				withHeroOutput(renderer, this.from, () =>
					cacheRoom(renderer, endpoint, this.composite!.dissolve.to, shared, end)
				);
			}
			this.end = end;
			this.to = endpoint;
			this.layers.beginHero(endpoint.registration);
			this.attached = true;
			this.startedAt = performance.now();
		}
		if (!this.to) {
			const ready = withHeroOutput(renderer, this.from, () =>
				this.prepare(renderer, target, endpoint)
			);
			if (!ready) return false;
		}
		if (this.warming || this.queued >= 2) return true;
		// Exclude route binding and first-frame GPU warmup. Once in motion,
		// sample real elapsed time so a missed frame never extends the flight.
		const now = performance.now();
		const { progress: p, motion: t, reveal } = heroJourneyTiming(
			now - (this.startedAt ?? now),
			this.prewarmed
		);
		if (p === 1) {
			this.arrived = true;
			return false;
		}
		const box = this.position(t);
		const exposure = Math.max(
			0.001,
			THREE.MathUtils.lerp(this.from.exposure, endpoint.exposure, t)
		);
		interpolateLens(this.eye, this.from.camera, endpoint.camera, t, box.width / box.height);
		for (const move of this.tracks) move.sample(t, this.eye, box, endpoint.camera, this.end!);
		const { scene, dissolve } = this.composite!;
		scene.environmentIntensity = THREE.MathUtils.lerp(
			this.from.scene.environmentIntensity,
			endpoint.scene.environmentIntensity,
			t
		);
		dissolve.update(
			this.pick.origin,
			box.width,
			box.height,
			t,
			reveal,
			this.from.exposure,
			endpoint.exposure,
			exposure,
			this.inward,
			this.dark
		);
		this.layers.sampleSurfaces(box, t, this.inward, this.pick.origin, dissolve);
		withHeroOutput(renderer, this.from, () => {
			if (!this.primed) {
				renderer.setPixelRatio(1);
				renderer.setSize(this.resolution.x, this.resolution.y, false);
			}
			renderer.setViewport(0, 0, this.resolution.x, this.resolution.y);
			renderer.toneMappingExposure = exposure;
			renderer.shadowMap.enabled = false;
			renderer.render(scene, this.eye);
		});
		const queue = gpuQueue(renderer);
		if (queue) {
			this.queued++;
			if (!this.primed && !this.prewarmed) this.warming = true;
			const complete = () => {
				this.queued--;
				if (this.warming) {
					this.warming = false;
					this.startedAt = performance.now();
				}
			};
			void queue.onSubmittedWorkDone().then(complete, complete);
		}
		if (p > 0) {
			this.canvas.dataset.progress = p.toFixed(3);
			this.firstMotion?.();
			this.firstMotion = undefined;
		}
		if (!this.primed && !early) this.startedAt = performance.now();
		this.primed = true;
		return true;
	}

	close(finished: boolean) {
		if (this.closed) return;
		this.closed = true;
		this.abort.abort();
		clearTimeout(this.timeout);
		this.layers.close(finished);
		this.canvas.remove();
		this.prepared?.composite.dispose();
		this.composite?.dispose();
		// Also release transient shadow materials on cancellation.
		for (const move of this.tracks) move.reset();
		if (finished && this.attached && this.arrived && this.config.sceneId) {
			this.from.scene.add(...this.borrowed);
			if (this.source.suspend())
				return { hero: this.source, config: this.config, frame: this.originalFrame };
		}
		this.source.dispose();
	}
}
