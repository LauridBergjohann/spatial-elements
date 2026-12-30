import type { SpatialHeroRegistration, SpatialHeroScene } from '../spatial-element/spatialHero.js';
import { SceneFlightLayers } from './SceneFlightLayers.js';
import { easeOutQuad } from '../catalog/transitionTiming.js';
import { signature } from './SpatialEnvironmentWorld.js';

type Frame = ReturnType<SpatialHeroRegistration['frame']>;
type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;
export function compatibleScene(source: SpatialHeroScene, target: SpatialHeroScene) {
	if (!source.sceneId || source.sceneId !== target.sceneId) return false;
	const shape = ({ environment, elements, camera, portraitCamera }: SpatialHeroScene) => ({
		environment,
		camera,
		portraitCamera,
		elements: elements.map(({ element, href, label, ...placement }) => ({
			...placement,
			id: element.id,
			geometry: element.geometry,
			model: element.model
		}))
	});
	return signature(shape(source)) === signature(shape(target));
}

export function sceneFrame(from: Box, to: Box, shift: number, t: number) {
	const mix = (a: number, b: number) => a + (b - a) * t;
	return {
		left: mix(from.left, to.left),
		top: mix(from.top, to.top),
		width: mix(from.width, to.width),
		height: mix(from.height, to.height),
		shift: shift * (1 - t),
		portraitMix: mix(Number(from.width < from.height), Number(to.width < to.height)),
		previewWeight: 1 - t,
		flight: true,
		progress: 0,
		reducedMotion: false
	};
}

/** The preview's already presented canvas is moved, not copied. The stage owns its clock. */
export class SceneEntrance {
	private readonly box: DOMRect;
	private readonly shift: number;
	private readonly initial: Frame;
	private radius: number;
	private readonly canvas: HTMLCanvasElement;
	private readonly origin: HTMLElement;
	private readonly layers: SceneFlightLayers;
	private previous?: number;
	private elapsed = 0;
	private readonly returning: boolean;
	private readonly scroll: number;
	buffer?: { width: number; height: number };
	private readonly clip: number[];
	private endClip?: number[];
	private destination?: SpatialHeroRegistration;
	private timeout?: ReturnType<typeof setTimeout>;
	private finished = false;
	private closed = false;
	constructor(source: SpatialHeroRegistration, expire: () => void) {
		this.returning = !source.preview;
		this.scroll = source.frame().progress ?? 0;
		this.canvas = source.canvas;
		this.layers = new SceneFlightLayers(source);
		this.origin = source.canvas.parentElement!;
		this.box = this.canvas.getBoundingClientRect();
		this.initial = source.frame();
		this.shift = this.initial.shift ?? 0;
		const container =
			this.origin.closest<HTMLElement>('.media-viewport,.spatial-element-target') ?? this.origin;
		const style = getComputedStyle(container);
		this.radius = parseFloat(style.borderTopLeftRadius) || 0;
		const rect = this.box;
		const inset = container.closest('.ring')?.getBoundingClientRect();
		this.clip = [
			Math.max(0, -rect.top),
			Math.max(0, rect.right - innerWidth),
			Math.max(0, rect.bottom - innerHeight),
			Math.max(0, -rect.left)
		];
		if (inset && getComputedStyle(container.closest('.ring')!).overflowX === 'auto') {
			this.clip[1] = Math.max(this.clip[1], rect.right - inset.right);
			this.clip[3] = Math.max(this.clip[3], inset.left - rect.left);
		}
		this.canvas.dataset.sceneEntrance = source.read().sceneId;
		if (this.returning) {
			this.canvas.dataset.sceneReturn = '';
			const hero = this.origin.closest('[data-spatial-hero]')?.getBoundingClientRect();
			if (hero) {
				this.clip[0] = Math.max(this.clip[0], hero.top - rect.top);
				this.clip[2] = Math.max(this.clip[2], rect.bottom - hero.bottom);
			}
		}
		this.canvas.style.cssText =
			'position:fixed;pointer-events:none;z-index:2;display:block;object-fit:fill;max-width:none;transform:none;opacity:1;visibility:visible';
		this.position(this.box, 0);
		(this.layers.overlay ?? document.body).appendChild(this.canvas);
		this.timeout = setTimeout(expire, 1200);
	}
	private get duration() {
		return this.returning ? 390 : 410;
	}

	// The rectangle, clip and WebGPU lens are sampled once per submitted
	// frame. A compositor scale racing a main-thread resize makes edges reverse.
	private position(box: Box, progress: number) {
		const clip = this.clip.map((n, i) => n * (1 - progress) + (this.endClip?.[i] ?? 0) * progress);
		this.layers.sample(box, progress, clip);
		Object.assign(this.canvas.style, {
			left: box.left + 'px',
			top: box.top + 'px',
			width: box.width + 'px',
			height: box.height + 'px',
			clipPath:
				'inset(' +
				clip.map((n) => n + 'px').join(' ') +
				' round ' +
				this.radius * (this.returning ? progress : 1 - progress) +
				'px)'
		});
	}
	begin(target: SpatialHeroRegistration) {
		clearTimeout(this.timeout);
		this.destination = target;
		this.layers.begin(target);
		// One backing allocation for the whole flight. CSS and the lens follow
		// the same continuously changing aspect, independent of pixel storage.
		const large = this.returning ? this.box : target.canvas.getBoundingClientRect();
		const density = Math.min(1, Math.sqrt(1555200 / Math.max(1, large.width * large.height)));
		this.buffer = {
			width: Math.max(1, Math.round(large.width * density)),
			height: Math.max(1, Math.round(large.height * density))
		};
		if (this.returning) {
			const container = target.canvas.closest<HTMLElement>(
				'.media-viewport,.spatial-element-target'
			);
			this.radius = container
				? parseFloat(getComputedStyle(container).borderTopLeftRadius) || 0
				: 0;
			const ring = container?.closest('.ring');
			if (ring && getComputedStyle(ring).overflowX === 'auto') {
				const slot = target.canvas.getBoundingClientRect(),
					viewport = ring.getBoundingClientRect();
				this.endClip = [
					0,
					Math.max(0, slot.right - viewport.right),
					0,
					Math.max(0, viewport.left - slot.left)
				];
			}
			target.canvas.parentElement?.setAttribute('data-receiving', '');
			return;
		}
		const hero = target.canvas.closest<HTMLElement>('[data-spatial-hero]');
		if (hero) hero.dataset.sceneEntering = '';
	}
	sample(): Frame | undefined {
		const target = this.destination!;
		const frame = target.frame();
		if (frame.progress > 0 || frame.reducedMotion || !target.canvas.isConnected) return;
		const rect = target.canvas.getBoundingClientRect();
		if (!rect.width || !rect.height) return;
		const now = performance.now();
		// A cold pipeline or a busy route mount can block longer than the
		// whole flight. Keep real-time timing at 20 Hz and up, but never
		// consume the entire dissolve in one late frame.
		this.elapsed += Math.min(50, Math.max(0, now - (this.previous ?? now)));
		this.previous = now;
		const p = Math.min(1, this.elapsed / this.duration);
		if (p >= 1) {
			this.finished = true;
			return;
		}
		// Ease elapsed time before reversing the endpoints so both directions
		// start promptly and settle into the destination.
		const motion = easeOutQuad(p);
		const next = this.returning
			? sceneFrame(rect, this.box, frame.shift ?? 0, 1 - motion)
			: sceneFrame(this.box, rect, this.shift, motion);
		const hero = this.returning ? this.initial : frame;
		const weight = 1 - next.previewWeight;
		const result: Frame = next;
		result.viewScale = 1 + ((hero.viewScale ?? 1) - 1) * weight;
		next.shift += (hero.shift ?? 0) * weight;
		if (hero.portraitMix !== undefined) {
			const card = this.returning ? rect : this.box;
			next.portraitMix = Number(card.width < card.height) * next.previewWeight + hero.portraitMix * weight;
		}
		if (this.returning) next.progress = this.scroll * (1 - next.previewWeight);
		this.position(next, motion);
		return next;
	}
	close() {
		if (this.closed) return;
		this.closed = true;
		clearTimeout(this.timeout);
		this.layers.close(this.finished);
		const hero = this.destination?.canvas.closest('[data-spatial-hero]');
		hero?.removeAttribute('data-scene-entering');
		if (hero?.isConnected && !this.destination?.frame().reducedMotion)
			for (const text of hero.querySelectorAll('.copy,.shade,.scan'))
				text.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' });
		if (this.returning) {
			delete this.canvas.dataset.sceneReturn;
			this.destination?.canvas.parentElement?.removeAttribute('data-receiving');
		}
		delete this.canvas.dataset.sceneEntrance;
		this.canvas.style.cssText = '';
		if (!this.destination && this.origin.isConnected) this.origin.append(this.canvas);
		else this.canvas.remove();
	}
}
