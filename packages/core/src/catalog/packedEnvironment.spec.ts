import { DataUtils } from 'three/webgpu';
import { expect, it } from 'vitest';
import { unpackEnvironment } from './packedEnvironment.js';

it('reconstructs independent linear RGB planes including super-white highlights', () => {
	const rgb = [0, 51, 102, 153, 204, 255];
	const bytes = Uint8ClampedArray.from(rgb.flatMap((v) => [v, v, v, 255]));
	const { data } = unpackEnvironment(bytes, 2, 1);
	expect(Array.from(data, (h) => DataUtils.fromHalfFloat(h))).toEqual([
		0,
		255 / 64,
		1023.5,
		1,
		15 / 64,
		63.96875,
		16376,
		1
	]);
	expect(() => unpackEnvironment(bytes, 3, 1)).toThrow('planes');
});
