import { PANEL_FOCUS_MAX_BLUR } from './stageConstants.js';

// The browser composites native text and panel filters outside WebGPU.
// Exercise the same small blur kernels on a detached 2D surface, one per
// idle frame. Sharing the compositor's shader cache is browser dependent.
const RADII = [0.25, 0.6, 1, 1.4, 1.8, 2.1, 2.6, 3.8, 4, 4.6, 5.6, PANEL_FOCUS_MAX_BLUR];

export class ZoomFilterPreparation {
	private frame?: number;
	private idle?: number;
	private context?: CanvasRenderingContext2D;
	private index = 0;
	private idleMisses = 0;
	private readonly loaded = () => this.schedule();

	constructor(private readonly available: () => boolean) {}

	schedule() {
		if (this.index === RADII.length || this.frame !== undefined || this.idle !== undefined ||
			!window.requestIdleCallback || !this.available() || document.hidden) return;
		if (document.readyState !== 'complete') {
			window.addEventListener('load', this.loaded, { once: true });
			return;
		}
		this.frame = requestAnimationFrame(() => {
			this.frame = undefined;
			this.idle = window.requestIdleCallback(this.prepare);
		});
	}

	private readonly prepare = (deadline: IdleDeadline) => {
		this.idle = undefined;
		if (document.hidden || !this.available()) return;
		if (deadline.timeRemaining() < 4) {
			// Don't keep a busy device rendering frames just to look for idle time.
			if (++this.idleMisses < 3) this.schedule();
			return;
		}
		this.idleMisses = 0;
		try {
			if (!this.context) {
				const canvas = document.createElement('canvas');
				canvas.width = 320;
				canvas.height = 128;
				const context = canvas.getContext('2d');
				if (!context || !('filter' in context)) {
					this.index = RADII.length;
					return;
				}
				this.context = context;
			}
			const ctx = this.context;
			ctx.filter = `blur(${RADII[this.index++]}px)`;
			ctx.fillRect(22, 22, 276, 84);
			if (this.index < RADII.length) this.schedule();
			else {
				// Flush deferred 2D draws without a synchronous pixel readback.
				this.context = undefined;
				void createImageBitmap(ctx.canvas).then(bitmap => bitmap.close(), () => {});
			}
		} catch {
			// Optional cache preparation must never delay or disable a real zoom.
			this.context = undefined;
			this.index = RADII.length;
		}
	};

	cancel() {
		window.removeEventListener('load', this.loaded);
		if (this.frame !== undefined) cancelAnimationFrame(this.frame);
		if (this.idle !== undefined) window.cancelIdleCallback(this.idle);
		this.frame = this.idle = undefined;
		this.context = undefined;
	}
}
