import type { WebGPURenderer } from 'three/webgpu';
import type {
	SpatialHeroRegistration,
	SpatialHeroScene as Scene
} from '../spatial-element/spatialHero.js';
import { prepareHeroRoom, type HeroJourney } from './HeroJourney.js';
import type { SpatialHeroScene } from './SpatialHeroScene.js';
import { signature } from './SpatialEnvironmentWorld.js';

interface Pending {
	id: string;
	hero: SpatialHeroScene;
	timeout: ReturnType<typeof setTimeout>;
	room?: ReturnType<typeof prepareHeroRoom>;
	dark?: boolean;
	returning: boolean;
	warmup?: ReturnType<typeof setTimeout>;
}

/** One bounded, disposable destination per stage. The live route can claim
 * the scene at any point, including while its Draco jobs are running. */
export class HeroPreload {
	private pending?: Pending;

	get stats() {
		const entry = this.pending;
		return entry && !entry.returning ? { id: entry.id, prepared: !!entry.room?.ready } : null;
	}

	get retained() {
		const entry = this.pending;
		return entry?.returning ? { id: entry.id, prepared: !!entry.room?.ready } : null;
	}

	/** Move ownership of a fully submitted pair to the flight, leaving the
	 * detached target available for the real registration to claim. */
	startMotion(id: string, journey: HeroJourney, renderer: WebGPURenderer, dark: boolean) {
		const entry = this.pending;
		if (entry?.id !== id || entry.dark !== dark || !entry.room?.ready) return false;
		journey.usePreparedRoom(entry.room);
		entry.room = undefined;
		return journey.startPrepared(renderer, entry.hero);
	}

	start(
		config: Scene,
		source: SpatialHeroScene,
		create: (
			registration: SpatialHeroRegistration,
			shared: ReadonlySet<string>
		) => SpatialHeroScene,
		renderer: WebGPURenderer,
		isDark: () => boolean,
		parked?: NonNullable<ReturnType<HeroJourney['close']>>
	) {
		const id = config.sceneId;
		if (!id || !source.presented || document.hidden) return parked?.hero.dispose();
		const active = source.activeRegistration;
		if (!active || active.frame().progress !== 0 || active.read().sceneId === id)
			return parked?.hero.dispose();
		const expire = (returning: boolean) =>
			setTimeout(() => this.clear(), returning ? 60000 : 30000);
		if (!parked && this.pending?.id === id) {
			clearTimeout(this.pending.timeout);
			this.pending.timeout = expire(this.pending.returning);
			return;
		}
		this.clear();
		// The actual route measures its own hero. Assume a full viewport for the
		// optional GPU pass and validate the lens and crop again on adoption.
		const registration: SpatialHeroRegistration = {
			canvas: document.createElement('canvas'),
			read: () => config,
			frame: () =>
				parked?.frame ?? {
					width: document.documentElement.clientWidth,
					height: window.innerHeight,
					reducedMotion: false,
					progress: 0
				},
			onReady() {},
			onHover() {}
		};
		if (parked && !parked.hero.resume(registration, true)) return parked.hero.dispose();
		const hero =
			parked?.hero ??
			create(registration, new Set(active.read().elements.map((item) => item.element.id)));
		const entry: Pending = { id, hero, timeout: expire(!!parked), returning: !!parked };
		this.pending = entry;
		void hero.loaded.then(() => {
			if (this.pending !== entry) return;
			if (!hero.journeyView()) return this.clear();
			// A shared environment has a single movable support. Never detach
			// that support from the visible scene during speculative rendering.
			if (
				active.frame().reducedMotion ||
				signature(config.environment) === signature(active.read().environment)
			)
				return;
			const warm = () =>
				requestAnimationFrame(() => {
					if (
						this.pending !== entry ||
						document.hidden ||
						!active.canvas.isConnected ||
						active.frame().progress !== 0 ||
						!renderer.initialized
					)
						return;
					try {
						entry.dark = isDark();
						entry.room = prepareHeroRoom(renderer, source, hero);
					} catch {
						// The loaded scene is still usable even without the optional pass.
					}
				});
			// Don't compete with presentation of the new hero and the first visible cards.
			if (parked) entry.warmup = setTimeout(warm, 350);
			else warm();
		});
	}

	adopt(registration: SpatialHeroRegistration, journey: HeroJourney | undefined, dark: boolean) {
		const entry = this.pending;
		if (!entry) return;
		if (entry.id !== registration.read().sceneId || !entry.hero.resume(registration)) {
			this.clear();
			return;
		}
		this.pending = undefined;
		clearTimeout(entry.timeout);
		clearTimeout(entry.warmup);
		if (journey && entry.room && entry.dark === dark) journey.usePreparedRoom(entry.room);
		else entry.room?.composite.dispose();
		return entry.hero;
	}

	clear() {
		const entry = this.pending;
		if (!entry) return;
		this.pending = undefined;
		clearTimeout(entry.timeout);
		clearTimeout(entry.warmup);
		entry.room?.composite.dispose();
		entry.hero.dispose();
	}
}
