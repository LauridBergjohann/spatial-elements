import type { SpatialHeroRegistration } from '../spatial-element/spatialHero.js';

type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;
const smooth = (t: number, a: number, b: number) => {
	const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
	return x * x * (3 - 2 * x);
};

function layer(name: string, z: number) {
	const el = document.createElement('div');
	el.dataset.sceneLayer = name;
	el.className = 'catalog';
	el.inert = true;
	el.setAttribute('aria-hidden', 'true');
	el.style.cssText = 'position:fixed;inset:0;pointer-events:none;overflow:clip;z-index:' + z;
	return el;
}

function copy(source: HTMLElement, deep = true) {
	const el = source.cloneNode(deep) as HTMLElement;
	for (const node of [
		el,
		...el.querySelectorAll(
			'[id],[data-scene-source],[data-catalog-focus-key],[data-scene-preview],[data-catalog-geometry],[data-catalog-card],[data-spatial-element-id]'
		)
	]) {
		for (const attr of [
			'id',
			'data-scene-source',
			'data-catalog-focus-key',
			'data-catalog-card',
			'data-catalog-geometry',
			'data-spatial-element-id',
			'data-scene-preview',
			'data-spatial-rotatable'
		])
			node.removeAttribute(attr);
	}
	const style = getComputedStyle(source);
	el.style.font = style.font;
	for (const name of [
		'--ps-grid-body-size',
		'--ps-card-title-size',
		'--ps-radius',
		'--ps-font-family'
	]) {
		el.style.setProperty(name, style.getPropertyValue(name));
	}
	return el;
}

/** Only visible DOM and the last presented surfaces survive the route swap.
 * Never read back a GPU frame or run the outgoing card renderers. */
export class SceneFlightLayers {
	private peers?: HTMLElement;
	private caption?: HTMLElement;
	private captionBox?: DOMRect;
	private receiving?: HTMLElement;
	private moved: { canvas: HTMLCanvasElement; parent: HTMLElement }[] = [];
	private outputs: Animation[] = [];
	private enteringPage?: Animation;
	private readonly returning: boolean;
	constructor(source: SpatialHeroRegistration) {
		this.returning = !source.preview;
		const stage = source.canvas.closest?.<HTMLElement>('.stage');
		if (!stage) return;
		// During the flight the list renderer is suspended. Its front and rear
		// outputs still contain the old page, including any visible carousel.
		for (const el of stage.querySelectorAll(
			'.stage-webgpu-foreground,.stage-webgpu-carousel-rear'
		)) {
			const fade = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1000, fill: 'both' });
			fade.pause();
			this.outputs.push(fade);
		}
		const card = source.preview?.hitArea;
		if (!card?.matches('.ps-card')) return;
		this.captureCaption(card);
		const grid = card.closest('.catalog');
		if (!grid) return;
		const peers = layer('peers', 4);
		for (const other of grid.querySelectorAll<HTMLElement>('.ps-card')) {
			if (other === card) continue;
			const rect = other.getBoundingClientRect();
			if (rect.bottom <= 0 || rect.top >= innerHeight || rect.right <= 0 || rect.left >= innerWidth)
				continue;
			const replica = copy(other);
			const canvas = other.querySelector<HTMLCanvasElement>(
				'[data-scene-preview][data-live] canvas'
			);
			if (canvas?.parentElement) {
				this.moved.push({ canvas, parent: canvas.parentElement });
				replica.querySelector('canvas')?.replaceWith(canvas);
			}
			Object.assign(replica.style, {
				position: 'absolute',
				left: rect.left + 'px',
				top: rect.top + 'px',
				width: rect.width + 'px',
				height: rect.height + 'px',
				margin: '0'
			});
			peers.append(replica);
		}
		if (peers.childElementCount) {
			this.peers = peers;
			stage.append(peers);
		}
	}
	private captureCaption(card: HTMLElement) {
		if (!card.matches('[data-content-placement="overlay"]')) return;
		const content = card.querySelector<HTMLElement>('[data-ps-card-part="copy"]');
		if (!content) return;
		const rect = card.getBoundingClientRect();
		const plate = layer('caption', 2147483646);
		const shell = copy(card, false);
		const text = copy(content);
		// The gradient covers the full moving frame. Keep the line breaks of
		// the original copy so its last line cannot jump during the dissolve.
		const style = getComputedStyle(content);
		const lineWidth =
			content.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
		for (const child of text.children)
			if (child instanceof HTMLElement) child.style.width = lineWidth + 'px';
		shell.append(text);
		shell.style.cssText += ';width:100%;height:100%;--ps-border:transparent;--spatial-emphasis:0%';
		plate.append(shell);
		this.captionBox = rect;
		Object.assign(plate.style, {
			inset: 'auto',
			left: '0',
			top: '0',
			width: rect.width + 'px',
			height: rect.height + 'px',
			transformOrigin: '50% 100%',
			opacity: this.returning ? '0' : '1'
		});
		document.body.append(plate);
		text.scrollTop = content.scrollTop;
		this.caption = plate;
		if (this.returning) {
			this.receiving = content;
			content.style.opacity = '0';
		}
	}
	begin(target: SpatialHeroRegistration) {
		if (this.returning && target.preview?.hitArea?.matches('.ps-card'))
			this.captureCaption(target.preview.hitArea);
		const page = target.canvas.closest('[data-spatial-content-page]');
		if (page?.animate) {
			this.enteringPage = page.animate([{ opacity: 0 }, { opacity: 1 }], {
				duration: 1000,
				fill: 'both'
			});
			this.enteringPage.pause();
		}
	}
	sample(box: Box, progress: number) {
		const fade = this.returning ? smooth(progress, 0, 0.78) : smooth(progress, 0.78, 1);
		if (this.peers) this.peers.style.opacity = String(1 - fade);
		for (const output of this.outputs) output.currentTime = 1000 * fade;
		if (this.enteringPage)
			this.enteringPage.currentTime = 1000 * (this.returning ? smooth(progress, 0, 0.65) : fade);
		if (this.caption && this.captionBox) {
			const card = this.captionBox;
			const scale = Math.min(1.15, box.width / card.width);
			this.caption.style.width = box.width / scale + 'px';
			const x = box.left + (box.width - box.width / scale) / 2;
			const y = box.top + box.height - card.height;
			this.caption.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + scale + ')';
			this.caption.style.opacity = String(
				this.returning ? smooth(progress, 0.58, 1) : 1 - smooth(progress, 0, 0.56)
			);
		}
	}
	close(finished: boolean) {
		for (const { canvas, parent } of this.moved) if (parent.isConnected) parent.append(canvas);
		this.peers?.remove();
		this.caption?.remove();
		if (this.receiving) this.receiving.style.opacity = '';
		this.enteringPage?.cancel();
		for (const fade of this.outputs) {
			if (!finished) {
				fade.cancel();
				continue;
			}
			// Wait for the first new catalog submission before revealing its surface.
			fade.currentTime = 1000;
			requestAnimationFrame(() => requestAnimationFrame(() => fade.cancel()));
		}
	}
}
