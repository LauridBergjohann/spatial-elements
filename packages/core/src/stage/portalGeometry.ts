import { backdropPose, type BackdropLayout, type BackdropPose } from '../spatial-element/backdrop.js';

export type Point = { x: number; y: number };
export type Quad = [Point, Point, Point, Point]; // clockwise from top left
export const handoff = 0.67;
export function ease(value: number) {
	const t = Math.min(1, Math.max(0, value));
	return t * t * (3 - 2 * t);
}
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function portalCover(layout: BackdropLayout, width: number, height: number) {
	// Keep the entire footprint inside a safety inset, even with a rounded bezel.
	const inset = Math.max(width, height) * 0.038;
	const pose = backdropPose(layout, width + inset * 2, height + inset * 2, true);
	return { x: pose.x - inset, y: pose.y - inset, scale: pose.scale };
}

export function interpolateBackdrop(a: BackdropPose, b: BackdropPose, t: number) {
	return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), scale: mix(a.scale, b.scale, t) };
}

export function rectQuad(x: number, y: number, w: number, h: number): Quad {
	return [{ x, y }, { x: x+w, y }, { x: x+w, y: y+h }, { x, y: y+h }];
}

export function interpolateQuad(a: Quad, b: Quad, t: number, bend = 0): Quad {
	return a.map(({ x, y }, i) => ({
		x: mix(x, b[i].x, t),
		y: mix(y, b[i].y, t) + 4 * bend * t * (1-t)
	})) as Quad;
}

// Map the four corners exactly. A bounding rectangle would lose the shear,
// foreshortening and perspective divisor of a hovered DOM surface.
export function quadMatrix([a, b, c, d]: Quad, width: number, height: number) {
	const dx = a.x - b.x + c.x - d.x, dy = a.y - b.y + c.y - d.y;
	const det = (b.x-c.x)*(d.y-c.y) - (d.x-c.x)*(b.y-c.y);
	if (Math.abs(det) < 1e-6) throw new RangeError('Degenerate portal projection');
	const g = (dx * (d.y-c.y) - (d.x-c.x) * dy) / det;
	const h = ((b.x-c.x) * dy - dx * (b.y-c.y)) / det;
	return [
		(b.x*(1+g)-a.x)/width, (b.y*(1+g)-a.y)/width, 0, g/width,
		(d.x*(1+h)-a.x)/height, (d.y*(1+h)-a.y)/height, 0, h/height,
		0, 0, 1, 0, a.x, a.y, 0, 1
	];
}

export interface PortalCamera {
	/** Request a frame from the existing stage. Resolve after submitting its current lens. */
	present(t: number): Promise<void>;
	release(): void;
}
export const portalCameras = new WeakMap<HTMLCanvasElement, (id: string, cover: BackdropPose, viewport: Point) => PortalCamera | undefined>();
