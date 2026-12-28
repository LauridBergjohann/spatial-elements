import { backdropPose, backdropTransform, type BackdropLayout, type BackdropPose } from '@spatial-elements/core/spatial-element/backdrop';
import { mix, portalSize, type Point } from '@spatial-elements/core/stage/portalGeometry';

/** Resolve named SVG planes in CSS pixels. Progress zero is the display. */
export type BackdropComposition = (width: number, height: number, progress: number) => Record<string, BackdropPose>;
export const compositions = new WeakMap<HTMLElement, BackdropComposition>();

export function backdropProjection(host: HTMLElement, compose?: BackdropComposition) {
	const frame = host.querySelector<HTMLElement>('[data-backdrop-frame]')!;
	// Each chord references the artwork through <use>. Mutating the original
	// SVG on each tick would rebuild every shadow tree. Set up inheritance
	// once and vary only the matrices on the common host.
	const planes = Array.from(host.querySelectorAll<SVGGElement>('[data-backdrop-plane]'), (node, i) => {
		const key = '--spatial-plane-' + i;
		if (compose) node.style.transform = 'var(' + key + ')';
		return { name: node.dataset.backdropPlane!, key, front: !!node.closest('[data-backdrop-foreground]') };
	});
	const layout = JSON.parse(host.dataset.layout!) as BackdropLayout;
	const display = { x: frame.offsetWidth || parseFloat(frame.style.width), y: frame.offsetHeight || parseFloat(frame.style.height) };
	const panel = host.hasAttribute('data-display');
	return (goal: Point, progress: number, foregroundOnly = false) => {
		const box = panel ? portalSize(display, goal, progress) : goal;
		const correction = panel ? display.y / box.y : 1;
		if (compose) {
			const poses = compose(box.x, box.y, progress);
			for (const { name, key, front } of planes) {
				if (foregroundOnly && !front) continue;
				const pose = poses[name];
				if (!pose) continue;
				const { x, y, scale } = pose;
				host.style.setProperty(key, 'matrix(' + [scale, 0, 0, scale * correction, x, y * correction].join(',') + ')');
			}
		} else if (panel) {
			const final = backdropPose(layout, goal.x, goal.y);
			const ratio = display.x / goal.x;
			const scale = mix(1, final.scale * ratio, progress);
			frame.querySelector('g')?.setAttribute('transform', 'matrix(' + [
				scale, 0, 0, scale * correction, final.x * ratio * progress, final.y * ratio * progress * correction
			].join(' ') + ')');
		} else frame.style.transform = backdropTransform(backdropPose(layout, goal.x, goal.y));
	};
}
