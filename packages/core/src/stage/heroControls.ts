import type { SpatialHeroRegistration } from '../spatial-element/spatialHero.js';
import type { SceneOrbit } from './SceneOrbit.js';
import { spatialDrag } from './spatialDrag.js';
import { WheelZoomInput } from './WheelZoomInput.js';
import { normalizeWheelZoomDelta } from './stageMath.js';
import { detailWheelOwner } from './detailInput.js';

export function heroControls(
	registration: SpatialHeroRegistration,
	orbit: SceneOrbit,
	enabled: () => boolean,
	changed: () => void
) {
	const { canvas } = registration;
	canvas.setAttribute('data-spatial-rotatable', '');
	const limits = registration.read().camera.orbit;
	let pinch: { x: number; y: number; spread: number } | undefined;
	let box: DOMRect;
	const surface = canvas.closest?.<HTMLElement>('[data-spatial-hero]') ?? canvas;
	const drag = spatialDrag(surface, {
		start(event) {
			if (!enabled() || pinch) return;
			if (
				event.target !== canvas &&
				(event.pointerType !== 'touch' ||
					!(event.target as Element).closest('.copy h1, .support p'))
			)
				return;
			if (orbit.zoomed && (event.button === 2 || event.shiftKey)) return 'pan';
			if (event.button === 0) return 'rotate';
		},
		move(dx, dy, mode, coasting) {
			if (!enabled()) return;
			const { width, height } = registration.frame();
			if (!width || !height) return;
			if (!coasting) changed();
			if (mode === 'pan') orbit.zoom(1, 0, 0, dx / width, dy / height, limits);
			else return orbit.turn(dx, dy, width, window.innerHeight || height, limits, false);
		},
		end: changed
	});
	const context = (event: MouseEvent) => {
		if (enabled() && orbit.zoomed) event.preventDefault();
	};
	const applyWheel = (delta: number, x: number, y: number) => {
		if (!delta) return;
		drag.stop();
		const rect = canvas.getBoundingClientRect();
		if (!rect.width || !rect.height) return;
		orbit.wheel(
			delta,
			(x - rect.left) / rect.width - 0.5,
			(y - rect.top) / rect.height - 0.5,
			limits
		);
		changed();
	};
	const input = new WheelZoomInput();
	const display = canvas.parentElement?.querySelector<HTMLElement>('.surfaces');
	const disconnect = input.connect(window, (delta, x, y) => {
		if (pinch || !enabled()) return false;
		const target = document.elementFromPoint(x, y);
		if (target !== canvas && !display?.contains(target)) return false;
		applyWheel(normalizeWheelZoomDelta(delta, 0, true), x, y);
		return true;
	});
	const wheel = (event: WheelEvent) => {
		if (!enabled() || detailWheelOwner(event) !== 'zoom') return;
		event.preventDefault();
		if (pinch || input.nativePinchActive) return;
		applyWheel(
			normalizeWheelZoomDelta(
				event.deltaY,
				event.deltaMode,
				input.isPinch(event, performance.now())
			),
			event.clientX,
			event.clientY
		);
	};
	function sample(touches: TouchList) {
		const [a, b] = [touches[0], touches[1]];
		return {
			x: (a.clientX + b.clientX) / 2,
			y: (a.clientY + b.clientY) / 2,
			spread: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY))
		};
	}
	function move(event: TouchEvent) {
		if (!pinch || event.targetTouches.length !== 2 || !enabled()) return;
		if (event.cancelable) event.preventDefault();
		const next = sample(event.targetTouches);
		orbit.zoom(
			pinch.spread / next.spread,
			(pinch.x - box.left) / box.width - 0.5,
			(pinch.y - box.top) / box.height - 0.5,
			(next.x - pinch.x) / box.width,
			(next.y - pinch.y) / box.height,
			limits
		);
		pinch = next;
		changed();
	}
	function stop() {
		pinch = undefined;
		surface.removeEventListener('touchmove', move);
	}
	function contacts(event: TouchEvent) {
		stop();
		// Leave single-finger vertical panning entirely to the browser.
		if (!enabled() || event.targetTouches.length !== 2 || !event.cancelable) return;
		box = canvas.getBoundingClientRect();
		if (!box.width || !box.height) return;
		event.preventDefault();
		drag.cancel();
		pinch = sample(event.targetTouches);
		surface.addEventListener('touchmove', move, { passive: false });
	}
	display?.addEventListener('wheel', wheel, { passive: false });
	display?.addEventListener('touchstart', contacts, { passive: false });
	display?.addEventListener('touchend', contacts);
	display?.addEventListener('touchcancel', stop);
	canvas.addEventListener('wheel', wheel, { passive: false });
	canvas.addEventListener('contextmenu', context);
	canvas.addEventListener('touchstart', contacts, { passive: false });
	canvas.addEventListener('touchend', contacts);
	canvas.addEventListener('touchcancel', stop);
	return {
		advance: drag.advance,
		get active() {
			return drag.dragging || !!pinch;
		},
		dispose() {
			canvas.removeAttribute('data-spatial-rotatable');
			stop();
			drag.dispose();
			disconnect();
			display?.removeEventListener('wheel', wheel);
			display?.removeEventListener('touchstart', contacts);
			display?.removeEventListener('touchend', contacts);
			display?.removeEventListener('touchcancel', stop);
			canvas.removeEventListener('wheel', wheel);
			canvas.removeEventListener('contextmenu', context);
			canvas.removeEventListener('touchstart', contacts);
			canvas.removeEventListener('touchend', contacts);
			canvas.removeEventListener('touchcancel', stop);
		}
	};
}
