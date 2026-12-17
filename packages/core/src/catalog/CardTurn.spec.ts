import { expect, test } from 'vitest';
import { Quaternion } from 'three/webgpu';
import { getCameraOrbitQuaternion } from '../stage/stageMath.js';
import { CardTurn } from './CardTurn.js';

test('a full turn on either axis restores the authored view without stopping at a pole', () => {
	const turn = new CardTurn();
	const authored = getCameraOrbitQuaternion(42, 23).invert();
	const view = new Quaternion();
	turn.move(400, 0, 300, 200);
	turn.step(1, true);
	turn.apply(view, authored);
	expect(view.angleTo(authored)).toBeCloseTo(0);
	turn.move(0, -400, 300, 200);
	turn.step(1, true);
	turn.apply(view.identity(), authored);
	expect(turn.pitch).toBeCloseTo(-2 * Math.PI);
	expect(view.angleTo(authored)).toBeCloseTo(0);
});

test('manual rotation preserves vector length at every angle', () => {
	const turn = new CardTurn();
	const authored = getCameraOrbitQuaternion(20, 17).invert();
	for (let i = 0; i < 100; i++) {
		turn.move(7, 5, 450, 130);
		turn.step(0.016, false);
		const view = new Quaternion();
		turn.apply(view, authored);
		expect(view.length()).toBeCloseTo(1);
	}
});
