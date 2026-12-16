import { DETAIL_WHEEL_IDLE_MS } from './DetailWheelGesture.js';

type Sample = Pick<WheelEvent, 'ctrlKey' | 'metaKey' | 'deltaY' | 'deltaMode'>;

/** Browsers encode trackpad pinch as Ctrl+wheel, without a physical Ctrl key.
 * Keyboard/pointer state distinguishes it from deliberate modified scrolling.
 * This is a gesture heuristic, not a hardware identifier. */
export class WheelZoomInput {
	private controlDown = false;
	private lastTime = -Infinity;
	private pinch = false;
	private nativeScale?: number;

	connect(target: EventTarget, onScale?: (delta: number, x: number, y: number) => boolean) {
		// Desktop WebKit sends cumulative GestureEvent.scale instead of Ctrl+wheel.
		// Map successive scale ratios to the same logarithmic pixel deltas that
		// Chromium sends for a precision pinch. Ignore touch-owned iOS sequences.
		const end = () => { this.nativeScale = undefined; };
		const gesture = (raw: Event) => {
			const { scale, clientX, clientY } = raw as MouseEvent & { scale: number };
			if (!onScale || !Number.isFinite(scale) || scale <= 0) return;
			if (raw.type === 'gesturestart') this.nativeScale = scale;
			if (this.nativeScale === undefined) return;
			const delta = -100 * Math.log(scale / this.nativeScale);
			this.nativeScale = scale;
			if (onScale(delta, clientX, clientY)) raw.preventDefault();
			else end();
		};
		const capture = { capture: true };
		target.addEventListener('gesturestart', gesture, { ...capture, passive: false });
		target.addEventListener('gesturechange', gesture, { ...capture, passive: false });
		target.addEventListener('gestureend', end, capture);
		target.addEventListener('touchstart', end, capture);
		const modifier = (event: Event) => {
			const down = Boolean((event as KeyboardEvent | PointerEvent).ctrlKey);
			if (down !== this.controlDown) this.resetGesture();
			this.controlDown = down;
		};
		const blur = () => { this.controlDown = false; this.resetGesture(); };
		// Pointer state also handles Ctrl held before this runtime mounted or before
		// focus returned to the page. Wheel.ctrlKey must never update this state.
		const events = ['keydown', 'keyup', 'pointerdown', 'pointermove'] as const;
		for (const name of events) target.addEventListener(name, modifier, { capture: true });
		target.addEventListener('blur', blur);
		return () => {
			target.removeEventListener('gesturestart', gesture, capture);
			target.removeEventListener('gesturechange', gesture, capture);
			target.removeEventListener('gestureend', end, capture);
			target.removeEventListener('touchstart', end, capture);
			for (const name of events) target.removeEventListener(name, modifier, capture);
			target.removeEventListener('blur', blur);
			blur();
		};
	}

	resetGesture() { this.lastTime = -Infinity; this.pinch = false; this.nativeScale = undefined; }

	get nativePinchActive() { return this.nativeScale !== undefined; }

	isPinch(event: Sample, now: number): boolean {
		if (!event.ctrlKey || event.metaKey || this.controlDown || event.deltaMode !== 0) {
			this.resetGesture();
			return false;
		}
		if (now - this.lastTime >= DETAIL_WHEEL_IDLE_MS) {
			// Conservative fallback when keydown happened outside the page: coarse
			// wheel notches keep their old gain. Lock the choice for this burst so a
			// faster part of a pinch cannot change sensitivity halfway through it.
			this.pinch = Math.abs(event.deltaY) < 40;
		}
		this.lastTime = now;
		return this.pinch;
	}
}
