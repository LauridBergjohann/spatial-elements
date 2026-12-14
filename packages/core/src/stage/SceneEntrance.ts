import type { SpatialHeroRegistration, SpatialHeroScene } from '../spatial-element/spatialHero.js';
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

export function sceneFrame(from: Box, to: Box, shift: number, progress: number) {
	const t = progress * progress * (3 - 2 * progress);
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
	private readonly radius: number;
	private readonly canvas: HTMLCanvasElement;
	private readonly origin: HTMLElement;
	private elapsed = 0;
	private previous?: number;
	private readonly clip: number[];
	private destination?: SpatialHeroRegistration;
	private timeout?: ReturnType<typeof setTimeout>;
	private animation?: Animation;
	private closed = false;
	constructor(source: SpatialHeroRegistration, expire: () => void) {
		this.canvas = source.canvas;
		this.origin = source.canvas.parentElement!;
		this.box = this.canvas.getBoundingClientRect();
		this.shift = source.frame().shift ?? 0;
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
		this.canvas.style.cssText =
			'position:fixed;pointer-events:none;z-index:2147483645;display:block;max-width:none;transform:none;opacity:1';
		this.position(this.box, 0);
		document.body.appendChild(this.canvas);
		this.timeout = setTimeout(expire, 1200);
	}
	private position(box: Box, progress: number) {
		Object.assign(this.canvas.style, {
			left: box.left + 'px',
			top: box.top + 'px',
			width: box.width + 'px',
			height: box.height + 'px',
			clipPath:
				'inset(' +
				this.clip.map((n) => n * (1 - progress) + 'px').join(' ') +
				' round ' +
				this.radius * (1 - progress) +
				'px)'
		});
	}
	begin(target: SpatialHeroRegistration) {
		clearTimeout(this.timeout);
		this.destination = target;
		const hero = target.canvas.closest<HTMLElement>('[data-spatial-hero]');
		if (hero) {
			hero.dataset.sceneEntering = '';
			this.animation = hero
				.closest('[data-spatial-content-page]')
				?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: 'ease-out' });
		}
	}
	sample(): Frame | undefined {
		const target = this.destination!;
		const now = performance.now();
		// A slow shader compilation must not skip half the camera path.
		this.elapsed += Math.min(40, now - (this.previous ?? now));
		this.previous = now;
		const p = Math.min(1, this.elapsed / 440);
		const frame = target.frame();
		if (p >= 1 || frame.progress > 0 || frame.reducedMotion || !target.canvas.isConnected) return;
		const rect = target.canvas.getBoundingClientRect();
		if (!rect.width || !rect.height) return;
		const next = sceneFrame(this.box, rect, this.shift, p);
		this.position(next, p);
		return next;
	}
	close() {
		if (this.closed) return;
		this.closed = true;
		clearTimeout(this.timeout);
		this.animation?.cancel();
		const hero = this.destination?.canvas.closest('[data-spatial-hero]');
		hero?.removeAttribute('data-scene-entering');
		if (hero?.isConnected && !this.destination?.frame().reducedMotion)
			for (const text of hero.querySelectorAll('.copy,.shade,.scan'))
				text.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' });
		delete this.canvas.dataset.sceneEntrance;
		this.canvas.style.cssText = '';
		if (!this.destination && this.origin.isConnected) this.origin.append(this.canvas);
		else this.canvas.remove();
	}
}
