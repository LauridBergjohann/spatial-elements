import { Vector3 } from 'three';
import { TouchModelInertia } from './TouchModelInertia.js';

const noPan = new Vector3();

/** Wait for intent before stealing a link. With touch-action:pan-y the browser
 * keeps vertical scrolling, including inertia. Once horizontal intent is clear
 * the same contact may turn in either axis, also beyond the original target. */
export function dragIntent(dx: number, dy: number, touch: boolean) {
	if (dx * dx + dy * dy < (touch ? 100 : 25)) return 'pending';
	return touch && Math.abs(dx) <= Math.abs(dy) * 1.4 ? 'scroll' : 'drag';
}

type Mode = 'rotate' | 'pan';
type Options = {
	start(event: PointerEvent): Mode | undefined;
	/** Return radians per pixel for rotation. Panning has no release velocity. */
	move(dx: number, dy: number, mode: Mode, coasting: boolean): number | undefined;
	end?(): void;
};

/** One local owner per interactive surface. Global listeners exist only during contact. */
export function spatialDrag(area: HTMLElement, options: Options) {
	let pointer: { id: number; x: number; y: number; mode: Mode; touch: boolean } | undefined;
	let dragging = false;
	let blockClick = false;
	// Lazily allocate only for surfaces the user actually turns. Sample in
	// radians so a narrow card and a full viewport share the detail speed cap.
	let inertia: TouchModelInertia | undefined;
	let gain = 0;
	let last = 0;
	const stop = () => inertia?.stop();
	const advance = (now: number, reduced: boolean) => {
		if (!inertia?.active) return;
		if (reduced || now - last > 250) return stop();
		const dt = Math.max(0, now - last) / 1000;
		last = now;
		if (inertia.advance(dt)) {
			const { x, y } = inertia.rotation;
			if (!options.move(x / gain, y / gain, 'rotate', true)) stop();
		}
	};
	const finish = () => {
		if (!pointer) return;
		window.removeEventListener('pointermove', move, true);
		window.removeEventListener('pointerup', up, true);
		window.removeEventListener('pointercancel', up, true);
		window.removeEventListener('blur', finish);
		if (area.hasPointerCapture(pointer.id)) area.releasePointerCapture(pointer.id);
		pointer = undefined;
		if (dragging) {
			dragging = false;
			area.removeAttribute('data-spatial-dragging');
			options.end?.();
		}
	};
	const up = (event: PointerEvent) => {
		if (pointer?.id !== event.pointerId) return;
		if (dragging && gain && event.type === 'pointerup' && inertia?.release(event.timeStamp))
			last = performance.now();
		else stop();
		finish();
	};
	const move = (event: PointerEvent) => {
		if (!pointer || event.pointerId !== pointer.id) return;
		const dx = event.clientX - pointer.x,
			dy = event.clientY - pointer.y;
		if (!dragging) {
			const intent = dragIntent(dx, dy, pointer.touch);
			if (intent === 'pending') return;
			blockClick = true;
			if (intent === 'scroll') return finish();
			dragging = true;
			if (area.isConnected && event.isTrusted && event.buttons) area.setPointerCapture(pointer.id);
			area.setAttribute('data-spatial-dragging', '');
		}
		pointer.x = event.clientX;
		pointer.y = event.clientY;
		// Captured drag samples should not also tilt neighbouring cards.
		if (event.cancelable) event.preventDefault();
		gain = options.move(dx, dy, pointer.mode, false) ?? 0;
		if (gain) inertia?.sample(dx * gain, dy * gain, noPan, 1, event.timeStamp);
	};
	const down = (event: PointerEvent) => {
		finish();
		blockClick = !event.isPrimary;
		if (blockClick || event.defaultPrevented) return;
		const mode = options.start(event);
		if (!mode) return;
		gain = 0;
		if (mode === 'rotate') (inertia ??= new TouchModelInertia()).begin(event.timeStamp);
		else stop();
		pointer = {
			id: event.pointerId,
			x: event.clientX,
			y: event.clientY,
			mode,
			touch: event.pointerType === 'touch'
		};
		window.addEventListener('pointermove', move, true);
		window.addEventListener('pointerup', up, true);
		window.addEventListener('pointercancel', up, true);
		window.addEventListener('blur', finish);
	};
	const nativeDrag = (event: Event) => {
		if (pointer) event.preventDefault();
	};
	const click = (event: MouseEvent) => {
		// Native keyboard and programmatic activations have detail zero.
		if (!blockClick || !event.detail) return;
		event.preventDefault();
		event.stopImmediatePropagation();
	};
	area.addEventListener('pointerdown', down, true);
	area.addEventListener('dragstart', nativeDrag, true);
	area.addEventListener('click', click, true);
	return {
		advance,
		stop,
		get dragging() {
			return dragging;
		},
		cancel() {
			stop();
			blockClick = true;
			finish();
		},
		dispose() {
			stop();
			finish();
			area.removeEventListener('pointerdown', down, true);
			area.removeEventListener('dragstart', nativeDrag, true);
			area.removeEventListener('click', click, true);
		}
	};
}

/** Stretched links may belong to the caption even over the model. Check
 * the actual media rectangle once on press, leaving selectable copy alone. */
export function cardRotation(
	area: HTMLElement,
	media: HTMLElement,
	enabled: () => boolean,
	rotate: (
		dx: number,
		dy: number,
		width: number,
		height: number,
		coasting: boolean
	) => number | undefined,
	end?: () => void
) {
	let box: DOMRect;
	area.setAttribute('data-spatial-rotatable', '');
	const drag = spatialDrag(area, {
		start(event) {
			if (
				event.button !== 0 ||
				!enabled() ||
				(event.target as Element).closest(
					'button,input,textarea,select,.ps-actions,.copy-link,.description,.title-label,.eyebrow'
				)
			)
				return;
			box = media.getBoundingClientRect();
			if (
				box.width &&
				box.height &&
				event.clientX >= box.left &&
				event.clientX <= box.right &&
				event.clientY >= box.top &&
				event.clientY <= box.bottom
			)
				return 'rotate';
		},
		move(dx, dy, _, coasting) {
			if (enabled()) return rotate(dx, dy, box.width, box.height, coasting);
		},
		end
	});
	return {
		advance: drag.advance,
		get dragging() {
			return drag.dragging;
		},
		dispose() {
			drag.dispose();
			area.removeAttribute('data-spatial-rotatable');
		}
	};
}
