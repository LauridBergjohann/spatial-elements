import { describe, expect, it } from 'vitest';
import { Matrix4, PerspectiveCamera, Vector3 } from 'three/webgpu';
import type { SpatialSurfaceBinding } from '../spatial-element/spatialHero.js';
import { PortalLens } from './PortalLens.js';
import { interpolateQuad, portalCover, quadMatrix, rectQuad } from './portalGeometry.js';

describe('portal projection', () => {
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
			const cover = portalCover({ resolution:[1600,666], focus:[1070,197], anchor:[0.55,0.32] },width,height);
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
			const lens = new PortalLens(camera,strips,cover,{x:width,y:height},height*0.8);
			lens.t = 1;
			lens.sample(camera);
			strips.forEach((entry,i) => {
				const m = new Matrix4().fromArray(entry.worldMatrix!);
				lens.plane(entry,m);
				for (const {x,y} of rectQuad(0,0,100,666)) {
					const p = new Vector3(x,y,0).applyMatrix4(m).project(camera);
					expect((p.x+1)*width/2).toBeCloseTo(cover.x+(100*i+x)*cover.scale,5);
					expect((1-p.y)*height/2).toBeCloseTo(cover.y+y*cover.scale,5);
				}
			});
			expect(cover.x).toBeLessThan(0);
			expect(cover.y).toBeLessThan(0);
			expect(cover.x+cover.scale*1600).toBeGreaterThan(width);
			expect(cover.y+cover.scale*666).toBeGreaterThan(height);
			lens.t = 0;
			lens.sample(camera);
			expect(camera.position.distanceTo(initial.position)).toBeCloseTo(0);
			expect(camera.quaternion.angleTo(initial.quaternion)).toBeCloseTo(0);
		}
	);
});
