import { CardPointerMotion } from '../catalog/cardProximity.js';
import type { WebGPURenderer } from 'three/webgpu';
import type { SpatialHeroRegistration } from '../spatial-element/spatialHero.js';
import type { SpatialHeroScene } from './SpatialHeroScene.js';
import { compatibleScene, SceneEntrance } from './SceneEntrance.js';

type View = {
	scene?: SpatialHeroScene;
	hitRect?: DOMRect;
	visible: boolean;
	release?: ReturnType<typeof setTimeout>;
	cleanup(): void;
};

/** Registrations follow page lifetime. A captured scene belongs only to the transfer. */
export class ScenePreviews {
	private views = new Map<SpatialHeroRegistration, View>();
	private pointer?: { x: number; y: number };
	private readonly cardPointer = new CardPointerMotion();
	private pointerDirty = false;
	private move = (event: PointerEvent) => {
		if (event.pointerType !== 'mouse') return this.leave();
		if (event.defaultPrevented) return;
		this.cardPointer.move(event.clientX, event.clientY, event.timeStamp);
		this.pointer = { x: event.clientX, y: event.clientY };
		this.refreshPointer();
	};
	private leave = () => {
		if (!this.pointer) return;
		this.pointer = undefined;
		this.cardPointer.reset();
		this.refreshPointer();
	};
	private refreshPointer = () => {
		this.pointerDirty = true;
		this.invalidate();
	};
	private listen(active: boolean) {
		if (typeof window === 'undefined') return;
		const method = active ? 'addEventListener' : 'removeEventListener';
		window[method]('pointermove', this.move as EventListener);
		window[method]('pointerup', this.move as EventListener);
		window[method]('pointerleave', this.leave);
		window[method]('blur', this.leave);
		window[method]('scroll', this.refreshPointer, true);
		if (!active) {
			this.pointer = undefined;
			this.cardPointer.reset();
		}
	}
	private returning?: {
		occurrence?: string;
		source: SpatialHeroRegistration;
		scene: SpatialHeroScene;
		entrance: SceneEntrance;
	};
	private held?: {
		source: SpatialHeroRegistration;
		scene: SpatialHeroScene;
		entrance: SceneEntrance;
	};
	constructor(
		private create: (r: SpatialHeroRegistration) => SpatialHeroScene,
		private invalidate: () => void
	) {}

	register(registration: SpatialHeroRegistration) {
		const canvas = registration.canvas;
		const release = () => {
			view.scene?.dispose();
			view.scene = undefined;
			registration.onReady(false);
		};
		const observer = new IntersectionObserver(([entry]) => {
			if (!this.views.has(registration)) return;
			clearTimeout(view.release);
			view.visible = entry.isIntersecting;
			if (view.visible) this.refreshPointer();
			else {
				// Reuse a warm view when reversing a short scroll. Unmount still
				// releases everything immediately on navigation.
				view.release = setTimeout(release, 4000);
				if (this.returning?.occurrence && registration.preview?.occurrence === this.returning.occurrence) {
					// Allow history scroll restoration to land before declining an
					// off-screen target (for example after a viewport change).
					const pending = this.returning;
					requestAnimationFrame(() => {
						if (this.returning === pending && !view.visible) this.cancel();
					});
				}
			}
		});
		const resize = new ResizeObserver(this.refreshPointer);
		const view: View = {
			visible: false,
			cleanup: () => {
				observer.disconnect();
				resize.disconnect();
				clearTimeout(view.release);
			}
		};
		if (!this.views.size) this.listen(true);
		this.views.set(registration, view);
		observer.observe(canvas);
		resize.observe(canvas);
		if (registration.preview) resize.observe(registration.preview.hitArea);
		return () => {
			view.cleanup();
			if (this.views.delete(registration)) release();
			if (!this.views.size) this.listen(false);
		};
	}

	captureReturn(scene: SpatialHeroScene, occurrence?: string) {
		const source = scene.activeRegistration;
		if (
			!source ||
			!scene.presented ||
			scene.entering ||
			source.frame().reducedMotion ||
			!source.canvas.isConnected ||
			!source.read().sceneId
		)
			return false;
		this.cancel();
		scene.freezePreview();
		const entrance = new SceneEntrance(source, () => this.cancel());
		this.returning = { occurrence, source, scene, entrance };
		return true;
	}

	get transferring() {
		if (this.held || this.returning) return true;
		for (const view of this.views.values()) if (view.scene?.entering) return true;
		return false;
	}

	get canDeferColdLoads() {
		return this.views.size > 0 && !this.pointer && !this.transferring;
	}

	render(renderer: WebGPURenderer, scrolling = false) {
		if (document.hidden) return;
		if (this.held) return true;
		const back = this.returning;
		if (back) {
			const target = [...this.views.keys()].find((r) => r.preview?.occurrence === back.occurrence);
			if (!target || !target.canvas.isConnected || !this.views.get(target)?.visible) return true;
			if (compatibleScene(back.source.read(), target.read())) {
				this.returning = undefined;
				const view = this.views.get(target)!;
				view.scene?.dispose();
				view.scene = back.scene;
				back.scene.enter(back.entrance, target);
			} else this.cancel();
		}
		// Delay unrelated loads and GPU preparation until the return is visible.
		for (const view of this.views.values()) {
			if (!view.scene?.entering) continue;
			view.scene.render(renderer);
			if (!view.scene.entering) this.refreshPointer();
			return true;
		}
		// The compositor already moves the card and its last frame together.
		// Don't start GLB decoding, GPU pipelines or sensor redraws mid-fling.
		// StageExperience schedules a fresh frame as soon as scrolling settles.
		if (scrolling && !this.pointer) return;
		const update = this.pointerDirty;
		const response = this.cardPointer.response(performance.now());
		this.pointerDirty = false;
		// Read all hit boxes before proximity writes CSS variables on any card.
		// Interleaved reads and writes force WebKit to lay out neighbouring rows.
		if (update && this.pointer) {
			for (const [registration, view] of this.views) {
				if (view.visible && registration.canvas.isConnected)
					view.hitRect = registration.preview?.hitArea.getBoundingClientRect();
			}
		}
		for (const [registration, view] of this.views) {
			if (!view.visible || !registration.canvas.isConnected) continue;
			try {
				view.scene ??= this.create(registration);
				if (update) view.scene.approachPreview(this.pointer, view.hitRect);
				view.scene.render(renderer, response);
			} catch {
				view.scene?.dispose();
				view.scene = undefined;
				view.visible = false;
				registration.onReady(false);
			}
		}
	}
	capture(occurrence: string) {
		this.cancel();
		for (const [source, view] of this.views) {
			if (
				source.preview?.occurrence !== occurrence ||
				!view.visible ||
				!view.scene?.presented ||
				view.scene.entering ||
				!source.canvas.isConnected ||
				source.frame().reducedMotion
			)
				continue;
			const rect = source.canvas.getBoundingClientRect();
			if (
				!rect.width ||
				!rect.height ||
				rect.bottom <= 0 ||
				rect.top >= innerHeight ||
				rect.right <= 0 ||
				rect.left >= innerWidth
			)
				continue;
			// Keep the registration until its owner unmounts. Navigation may still abort.
			view.scene.freezePreview();
			const entrance = new SceneEntrance(source, () => this.cancel());
			this.held = { source, scene: view.scene, entrance };
			view.scene = undefined;
			return true;
		}
		return false;
	}
	adopt(target: SpatialHeroRegistration) {
		// A new hero (e.g. another menu destination) cannot be a return to a preview.
		if (this.returning) this.cancel();
		const pending = this.held;
		if (!pending) return;
		if (!compatibleScene(pending.source.read(), target.read())) {
			this.cancel();
			return;
		}
		this.held = undefined;
		this.views.get(pending.source)?.cleanup();
		this.views.delete(pending.source);
		if (!this.views.size) this.listen(false);
		pending.scene.enter(pending.entrance, target);
		return pending.scene;
	}
	cancel(keepReturn = false) {
		// Links to an overview may have no previous card (direct hero visit).
		// Resolve only after the destination has mounted and restored its scroll.
		if (keepReturn && this.returning) {
			const back = this.returning;
			const target = [...this.views.keys()].find(r => {
				if (!r.preview || !r.canvas.isConnected) return false;
				if (back.occurrence && back.occurrence !== r.preview.occurrence) return false;
				const box = r.canvas.getBoundingClientRect();
				return box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth &&
					compatibleScene(back.source.read(), r.read());
			});
			if (target) {
				back.occurrence = target.preview!.occurrence;
				this.views.get(target)!.visible = true;
			} else keepReturn = false;
		}
		if (!keepReturn && this.returning) {
			const back = this.returning;
			this.returning = undefined;
			back.entrance.close();
			back.scene.dispose();
			this.invalidate();
		}
		const pending = this.held;
		this.held = undefined;
		if (!pending) return;
		pending.entrance.close();
		const view = this.views.get(pending.source);
		if (view && pending.source.canvas.isConnected) {
			view.scene = pending.scene;
			view.scene.resumePreview();
			this.invalidate();
		} else pending.scene.dispose();
	}
	get stats() {
		return {
			registered: this.views.size,
			held: !!this.held || !!this.returning,
			views: Array.from(this.views, ([registration, view]) => ({
				occurrence: registration.preview?.occurrence,
				visible: view.visible,
				...view.scene?.getStats()
			}))
		};
	}
	dispose() {
		for (const view of this.views.values()) {
			view.cleanup();
			view.scene?.dispose();
		}
		this.listen(false);
		this.views.clear();
		this.cancel();
	}
}
