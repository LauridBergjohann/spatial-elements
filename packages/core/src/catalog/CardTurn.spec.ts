import { expect, test } from 'vitest';
import { Euler, Quaternion, Vector3 } from 'three/webgpu';
import { getCameraOrbitQuaternion } from '../stage/stageMath.js';
import { CardTurn } from './CardTurn.js';
import { cardMotionFit, extendCardSupport } from './cardModelFit.js';

test('a full horizontal turn keeps the authored elevation and allows inspecting the underside', () => {
	const turn = new CardTurn();
	const authored = getCameraOrbitQuaternion(42, 23).invert();
	const view = new Quaternion();
	turn.move(400, 0, 300, 200, authored);
	turn.step(1, true);
	turn.apply(view, authored);
	expect(view.angleTo(authored)).toBeCloseTo(0);
	turn.move(50, -500, 300, 200, authored);
	turn.step(1, true);
	turn.apply(view.identity(), authored);
	expect(new Vector3(0, 1, 0).applyQuaternion(view).z).toBeCloseTo(-1);
});

test('long, narrow objects stay in the media even with combined manual and passive rotation', () => {
	const authored = getCameraOrbitQuaternion(20, 17).invert();
	const corners = [-1, 1].flatMap((x) =>
		[-0.12, 0.12].flatMap((y) => [-0.2, 0.2].map((z) => new Vector3(x, y, z)))
	);
	const rotated = corners.map((p) => p.clone().applyQuaternion(authored));
	const support = new Vector3();
	for (const v of rotated) extendCardSupport(support, v);
	const w = 450,
		h = 130,
		scale = cardMotionFit(rotated, w, h, 1, support);
	const turn = new CardTurn();
	for (let i = 0; i < 100; i++) {
		turn.move(7, 5 * Math.sin(i / 10), w, h, authored);
		turn.step(0.016, false);
		const view = new Quaternion().setFromEuler(new Euler(0.12, -0.25, 0.09, 'ZXY'));
		turn.apply(view, authored);
		const s = turn.fit(view, corners, support, corners[0].length(), w, h, scale);
		expect(s).toBeLessThanOrEqual(scale);
		for (const v of corners) {
			const p = v.clone().applyQuaternion(view).multiplyScalar(s);
			const perspective = 1 / (1 - p.z / 1000);
			expect(Math.abs(p.x) * perspective).toBeLessThan(w / 2);
			expect(Math.abs(p.y) * perspective).toBeLessThan(h / 2);
		}
	}
});
