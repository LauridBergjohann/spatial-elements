import { describe, expect, it } from 'vitest';
import { Matrix4, PerspectiveCamera, Vector3 } from 'three/webgpu';
import type { SpatialSurfaceBinding } from '../spatial-element/spatialHero.js';
import { PortalLens } from './PortalLens.js';
import { panelPartRect, stackedCaptionRect, heroMotion, photoDuration, advancePortal, interpolateQuad, portalDuration, portalProgress, portalSize, quadMatrix, rectQuad } from './portalGeometry.js';

describe('portal projection', () => {
	it('routes a caption around the thumbnail when a list stacks in portrait', () => {
		const from = { x: 8, y: 58, width: 138, height: 78 };
		const to = { x: 12, y: 170, width: 360, height: 202 };
		const a = { x: 158, y: 53, width: 370, height: 30 };
		const b = { x: 12, y: 400, width: 360, height: 52 };
		for (let i = 0; i <= 100; i++) {
			const image = panelPartRect(from, to, i / 100);
			const title = stackedCaptionRect(a, b, i / 100, { from, to });
			expect(title.x >= image.x + image.width || title.y >= image.y + image.height).toBe(true);
			expect(title.width).toBeGreaterThan(0);
			if (!i || i === 100) expect(title).toEqual(i ? b : a);
		}
	});
	it('carries keyed rectangles through the same bounded arc in reverse', () => {
		const a = { x: 16, y: 80, width: 136, height: 83 }, b = { x: 520, y: 14, width: 620, height: 348 };
		expect(panelPartRect(a, b, -1, 84)).toEqual(a);
		expect(panelPartRect(a, b, 2, 84)).toEqual(b);
		expect(panelPartRect(a, b, 0.25, 84)).toEqual(panelPartRect(b, a, 0.75, 84));
	});
	it('shares the hero curve between monitor and photo flights of different lengths', () => {
		expect(photoDuration).toBe(620);
		expect(advancePortal(photoDuration - 5, 32, photoDuration)).toBe(photoDuration);
		for (const time of [0, 0.125, 0.25, 0.32, 0.5, 0.75, 0.875, 1]) {
			expect(portalProgress(time * portalDuration)).toBeCloseTo(heroMotion(time), 10);
			expect(portalProgress(time * portalDuration, true)).toBeCloseTo(heroMotion(1 - time), 10);
		}
		expect(heroMotion(0.5)).toBe(0.5);
		expect(heroMotion(0.75)).toBeCloseTo(1 - heroMotion(0.25), 10);
	});
	it('uses elapsed time and the same continuous path, even when frames are dropped', () => {
		expect(portalDuration).toBe(900);
		expect(portalProgress(0)).toBe(0);
		expect(portalProgress(16)).toBeGreaterThan(0);
		expect(portalProgress(1100)).toBe(1);
		for (let ms = 1; ms <= 900; ms++) {
			const next = portalProgress(ms);
			expect(next).toBeGreaterThan(portalProgress(ms - 1));
			expect(next).toBeCloseTo(portalProgress(900 - ms, true), 10);
		}
	});
	it('does not skip the shot after a blocked frame', () => {
		let elapsed = advancePortal(0, 1100);
		expect(elapsed).toBeLessThan(60);
		expect(advancePortal(elapsed, -1)).toBe(elapsed);
		for (let ms = 45; ms < portalDuration; ms += 15) elapsed = advancePortal(elapsed, 15);
		expect(elapsed).toBeCloseTo(portalDuration);
		expect(portalProgress(elapsed, true)).toBeCloseTo(0);
	});
	it('carries four hovered, projected corners in both directions', () => {
		const initial = [{x:300,y:128},{x:593,y:90},{x:564,y:280},{x:311,y:252}] as ReturnType<typeof rectQuad>;
		const end = rectQuad(700,300,450,305);
		for (const t of [0,0.25,0.5,0.75,1]) {
			const quad = interpolateQuad(initial,end,t,50);
			const reverse = interpolateQuad(end,initial,1-t,50);
			const matrix = new Matrix4().fromArray(quadMatrix(quad,540,366));
			rectQuad(0,0,540,366).forEach(({x,y},i) => {
				const corner = new Vector3(x,y,0).applyMatrix4(matrix);
				expect(corner.x).toBeCloseTo(reverse[i].x, 7);
				expect(corner.y).toBeCloseTo(reverse[i].y, 7);
			});
		}
	});

	it.each([[2560,1080],[1920,1080],[1440,900],[1024,768]])(
		'flattens the curved source into the same CSS frame at %i × %i', (width,height) => {
			const goal = { x: width, y: Math.min(height * 0.78, Math.max(544, width * 0.45)) };
			const camera = new PerspectiveCamera(35,2,0.01,100);
			camera.position.set(0.3,0.75,2);
			camera.lookAt(0,0.4,0);
			camera.updateMatrixWorld();
			const initial = camera.clone();
			const world = new Matrix4().makeRotationY(0.16);
			const strips = Array.from({length:16}, (_,i) => {
				const x = (i-8)*0.05;
				const start = 0.29*x*x;
				const m = new Matrix4().set(
					0.0005,0,0,x,
					0,-0.00051,0,0.4,
					(0.29*(x+0.05)**2-start)/100,0,1,start,
					0,0,0,1
				).premultiply(world);
				return {options:{id:String(i),resolution:[100,666]},worldMatrix:m.toArray()} as SpatialSurfaceBinding;
			});
			const lens = new PortalLens(camera, strips, goal, height * 0.8);
			for (let time = 0; time <= portalDuration; time += 15) {
				lens.t = portalProgress(time);
				lens.sample(camera);
				expect(lens.height).toBeLessThanOrEqual(Math.max(height * 0.8, goal.y));
				const frame = portalSize({ x: 1600, y: 666 }, goal, lens.t);
				expect(frame.y).toBeCloseTo(666 * (1 - lens.t) + goal.y / width * 1600 * lens.t);
			}
			lens.t = 1;
			lens.sample(camera);
			strips.forEach((entry,i) => {
				const m = new Matrix4().fromArray(entry.worldMatrix!);
				lens.plane(entry,m);
				for (const {x,y} of rectQuad(0,0,100,666)) {
					const p = new Vector3(x,y,0).applyMatrix4(m).project(camera);
					expect((p.x+1)*width/2).toBeCloseTo((100*i+x)*width/1600,5);
					expect((1-p.y)*goal.y/2).toBeCloseTo(y*goal.y/666,5);
				}
			});
			lens.t = 0;
			lens.sample(camera);
			expect(camera.position.distanceTo(initial.position)).toBeCloseTo(0);
			expect(camera.quaternion.angleTo(initial.quaternion)).toBeCloseTo(0);
		}
	);
});
