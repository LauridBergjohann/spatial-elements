import { quadMatrix, type Quad } from '@spatial-elements/core/stage/portalGeometry';
import { smoothFade, spatialMotion } from '@spatial-elements/core/catalog/transitionTiming';

// Panels reuse their display's original SVG, with the same crop variables as the
// curved strips. This also keeps local paint servers and decoded assets alive.
export function panelBackdrop(display: HTMLElement) {
	const frame = display.querySelector<HTMLElement>('[data-backdrop-frame]');
	const strips = Array.from(display.querySelectorAll<HTMLElement>('[data-backdrop-strip]'));
	if (!frame || strips.length < 2) return;
	return continuousBackdrop(
		frame,
		display,
		strips,
		{
			x: parseFloat(frame.style.width),
			y: parseFloat(frame.style.height)
		},
		true
	);
}

export function continuousBackdrop(
	frame: HTMLElement,
	display: HTMLElement,
	strips: HTMLElement[],
	goal: { x: number; y: number },
	panel = false
) {
	const last = strips[strips.length - 1];
	const width = parseFloat(last.style.width),
		height = parseFloat(last.style.height);
	const opacity = strips.map((node) => node.style.opacity);
	const css = frame.style.cssText,
		saved = display.style.opacity;
	if (panel) frame.style.visibility = 'visible';
	Object.assign(frame.style, {
		width: goal.x + 'px',
		height: goal.y + 'px',
		overflow: 'clip',
		opacity: '0',
		transformOrigin: '0 0'
	});
	// Read submitted matrices, without a synchronous layout on every frame.
	const edge = (node: HTMLElement, x: number, y: number) => {
		const v = new DOMMatrixReadOnly(node.style.transform).transformPoint({ x, y });
		return { x: v.x / v.w, y: v.y / v.w };
	};
	let hidden = false;
	function hideStrips(value: boolean) {
		if (value === hidden) return;
		hidden = value;
		if (panel)
			strips.forEach((node, i) => {
				node.style.opacity = value ? '0' : opacity[i];
			});
		else display.style.opacity = value ? '0' : saved;
	}
	return {
		paint(p: number) {
			// A curved SVG and its flat projection cannot be blended without
			// duplicating landmarks. Keep a single owner while the lens moves.
			const amount = panel ? 1 : smoothFade(p, spatialMotion.portal.sheet);
			let left = 0, right = strips.length - 1;
			while (left <= right && strips[left].hidden) left++;
			while (right >= left && strips[right].hidden) right--;
			if (amount && left <= right) {
				// A tight portrait crop may cull the outer chords. Extend the
				// nearest submitted projection instead of reusing stale matrices.
				const x0 = -left * width, x1 = (strips.length - right) * width;
				const quad: Quad = [
					edge(strips[left], x0, 0),
					edge(strips[right], x1, 0),
					edge(strips[right], x1, height),
					edge(strips[left], x0, height)
				];
				frame.style.transform = 'matrix3d(' + quadMatrix(quad, goal.x, goal.y).join(',') + ')';
				frame.style.opacity = String(amount);
				hideStrips(amount === 1);
			} else if (!amount) {
				frame.style.opacity = '0';
				hideStrips(false);
			}
		},
		reset() {
			frame.style.cssText = css;
			hideStrips(false);
		}
	};
}
