export type Point = { x: number; y: number };
export type Quad = [Point, Point, Point, Point]; // clockwise from top left
export const portalDuration = 900;
export const clamp = (value: number) => Math.min(1, Math.max(0, value));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// A route can take longer to mount than the entire shot. Credit only the
// visible lead-in, never network latency or a blocked rendering thread.
export function portalPathDuration(lead: number) {
	return portalDuration - Math.min(portalDuration / 5, Math.max(0, lead));
}

// Keep the lens, artwork and window fades together after a missed frame.
// The clock is in nominal shot milliseconds, including in frame-step mode.
export function advancePortal(elapsed: number, delta: number, duration: number) {
	return Math.min(portalDuration, elapsed + Math.min(45, Math.max(0, delta)) * portalDuration / duration);
}

export function portalProgress(elapsed: number, reverse = false) {
	const t = clamp(elapsed / portalDuration);
	const u = reverse ? 1 - t : t;
	// Zero velocity at each dock, in both directions.
	return u * u * (3 - 2 * u);
}

export function portalSize(display: Point, viewport: Point, progress: number) {
	return { x: display.x, y: mix(display.y, display.x * viewport.y / viewport.x, progress) };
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
	draw(progress: number): void;
	release(): void;
}
export interface PortalDriver {
	readonly spatialHeroReady?: Promise<void>;
	detachPortal(copy: HTMLElement): boolean;
	openPortal(id: string, goal: Point, reverse: boolean): PortalCamera | undefined;
	animatePortal(update: (now: number) => void): () => void;
	closePortal(retain: boolean): void;
}
