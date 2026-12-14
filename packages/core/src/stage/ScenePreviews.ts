import type { WebGPURenderer } from 'three/webgpu';
import type { SpatialHeroRegistration } from '../spatial-element/spatialHero.js';
import type { SpatialHeroScene } from './SpatialHeroScene.js';
import { compatibleScene, SceneEntrance } from './SceneEntrance.js';

type View = {
	scene?: SpatialHeroScene;
	visible: boolean;
	release?: ReturnType<typeof setTimeout>;
	cleanup(): void;
};

/** Registrations follow page lifetime. A captured scene belongs only to the transfer. */
export class ScenePreviews {
	private views = new Map<SpatialHeroRegistration, View>();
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
			if (view.visible) this.invalidate();
			else view.release = setTimeout(release, 1200);
		});
		const resize = new ResizeObserver(() => this.invalidate());
		const view: View = {
			visible: false,
			cleanup: () => {
				observer.disconnect();
				resize.disconnect();
				clearTimeout(view.release);
			}
		};
		this.views.set(registration, view);
		observer.observe(canvas);
		resize.observe(canvas);
		return () => {
			view.cleanup();
			if (this.views.delete(registration)) release();
		};
	}

	render(renderer: WebGPURenderer) {
		if (this.held || document.hidden) return;
		for (const [registration, view] of this.views) {
			if (!view.visible || !registration.canvas.isConnected) continue;
			try {
				view.scene ??= this.create(registration);
				view.scene.render(renderer);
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
		const pending = this.held;
		if (!pending) return;
		if (!compatibleScene(pending.source.read(), target.read())) {
			this.cancel();
			return;
		}
		this.held = undefined;
		this.views.get(pending.source)?.cleanup();
		this.views.delete(pending.source);
		pending.scene.enter(pending.entrance, target);
		return pending.scene;
	}
	cancel() {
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
			held: !!this.held,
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
		this.views.clear();
		this.cancel();
	}
}
