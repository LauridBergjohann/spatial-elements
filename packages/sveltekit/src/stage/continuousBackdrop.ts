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
	const first = strips[0],
		last = strips[strips.length - 1];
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
			const amount = smoothFade(p, panel ? spatialMotion.panel.sheet : spatialMotion.portal.sheet);
			if (amount && !first.hidden && !last.hidden) {
				const quad: Quad = [
					edge(first, 0, 0),
					edge(last, width, 0),
					edge(last, width, height),
					edge(first, 0, height)
				];
				frame.style.transform = 'matrix3d(' + quadMatrix(quad, goal.x, goal.y).join(',') + ')';
				frame.style.opacity = String(amount);
				hideStrips(amount === 1);
			} else {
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
