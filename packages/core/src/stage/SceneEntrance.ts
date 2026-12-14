import type { SpatialHeroRegistration, SpatialHeroScene } from '../spatial-element/spatialHero.js';
import { signature } from './SpatialEnvironmentWorld.js';

type Frame = ReturnType<SpatialHeroRegistration['frame']>;
type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;
export function compatibleScene(source: SpatialHeroScene, target: SpatialHeroScene) {
	if (!source.sceneId || source.sceneId !== target.sceneId) return false;
	const shape = ({environment, elements, camera, portraitCamera}: SpatialHeroScene) => ({
		environment, camera, portraitCamera, elements: elements.map(({element, href, label, ...placement}) =>
			({ ...placement, id: element.id, geometry: element.geometry, model: element.model }))
	});
	return signature(shape(source)) === signature(shape(target));
}

export function sceneFrame(from: Box, to: Box, shift: number, progress: number) {
	const t = progress * progress * (3 - 2 * progress);
	const mix = (a: number,b: number) => a + (b-a)*t;
	return {
		left: mix(from.left, to.left), top: mix(from.top, to.top),
		width: mix(from.width,to.width), height: mix(from.height,to.height),
		shift: shift*(1-t), portraitMix: mix(Number(from.width < from.height),Number(to.width < to.height)),
		flight: true, progress: 0, reducedMotion: false
	};
}

/** The preview's already presented canvas is moved, not copied. The stage owns its clock. */
export class SceneEntrance {
	private readonly box: DOMRect;
	private readonly shift: number;
	private readonly radius: number;
	private readonly canvas: HTMLCanvasElement;
	private readonly origin: HTMLElement;
	private start?: number;
	private destination?: SpatialHeroRegistration;
	private timeout?: ReturnType<typeof setTimeout>;
	private animation?: Animation;
	private closed = false;
	constructor(source: SpatialHeroRegistration, expire: () => void) {
		this.canvas = source.canvas;
		this.origin = source.canvas.parentElement!;
		this.box = this.canvas.getBoundingClientRect();
		this.shift = source.frame().shift ?? 0;
		this.radius = parseFloat(getComputedStyle(this.origin).borderTopLeftRadius) || 0;
		this.canvas.dataset.sceneEntrance = source.read().sceneId;
		this.canvas.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483645;display:block;max-width:none;transform:none;opacity:1';
		this.position(this.box, this.radius);
		document.body.appendChild(this.canvas);
		this.timeout = setTimeout(expire, 1200);
	}
	private position(box: Box, radius: number) {
		Object.assign(this.canvas.style, {
			left: box.left + 'px', top: box.top + 'px', width: box.width + 'px',
			height: box.height + 'px', borderRadius: radius + 'px'
		});
	}
	begin(target: SpatialHeroRegistration) {
		clearTimeout(this.timeout);
		this.destination = target;
		const hero = target.canvas.closest<HTMLElement>('[data-spatial-hero]');
		if (hero) {
			hero.dataset.sceneEntering = '';
			this.animation = hero.closest('[data-spatial-content-page]')?.animate(
				[{opacity: 0}, {opacity: 1}], {duration: 380, easing: 'ease-out'});
		}
	}
	sample(): Frame | undefined {
		const target = this.destination!;
		const now = performance.now();
		this.start ??= now;
		const p = Math.min(1, (now-this.start)/480);
		const frame = target.frame();
		if (p >= 1 || frame.progress > 0 || frame.reducedMotion || !target.canvas.isConnected) return;
		const rect = target.canvas.getBoundingClientRect();
		if (!rect.width || !rect.height) return;
		const next = sceneFrame(this.box, rect, this.shift, p);
		this.position(next, this.radius*(1-p));
		return next;
	}
	close() {
		if (this.closed) return;
		this.closed = true;
		clearTimeout(this.timeout);
		this.animation?.cancel();
		this.destination?.canvas.closest('[data-spatial-hero]')?.removeAttribute('data-scene-entering');
		delete this.canvas.dataset.sceneEntrance;
		this.canvas.style.cssText = '';
		if (!this.destination && this.origin.isConnected) this.origin.append(this.canvas);
		else this.canvas.remove();
	}
}
