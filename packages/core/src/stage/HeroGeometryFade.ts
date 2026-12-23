import { CanvasTarget, type WebGPURenderer } from 'three/webgpu';

/** Keep the last preview frame on its own surface. Once the live canvas has
 * a complete replacement frame, the compositor can fade the entire stack
 * (including transmission and shadows) without drawing both meshes per tick. */
export class HeroGeometryFade {
	readonly target: CanvasTarget;
	private readonly layer: HTMLCanvasElement;
	private animation?: Animation;
	private disposed = false;

	constructor(canvas: HTMLCanvasElement) {
		const layer = (this.layer = document.createElement('canvas'));
		layer.setAttribute('aria-hidden', 'true');
		layer.dataset.heroPreview = '';
		layer.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
		this.target = new CanvasTarget(layer);
		canvas.after(layer);
	}

	reveal(renderer: WebGPURenderer, done: () => void) {
		const queue = (renderer.backend as unknown as { device?: GPUDevice }).device?.queue;
		const begin = () => {
			if (this.disposed) return;
			this.animation = this.layer.animate([{ opacity: 1 }, { opacity: 0 }], {
				duration: 230,
				easing: 'ease-in-out',
				fill: 'forwards'
			});
			this.animation.onfinish = done;
		};
		if (queue) void queue.onSubmittedWorkDone().then(begin, done);
		else begin();
	}

	dispose() {
		if (this.disposed) return;
		this.disposed = true;
		this.animation?.cancel();
		this.layer.remove();
		this.target.dispose();
	}
}
