import { DataUtils } from 'three/webgpu';

// Matches tooling/asset-pipeline/pack-environments.mjs. A single lookup per
// channel reconstructs linear HDR before the ordinary PMREM and sky passes.
const linear = Uint16Array.from({ length: 256 }, (_, i) =>
	DataUtils.toHalfFloat((2 ** ((i * 20) / 255) - 1) / 64)
);

export function unpackEnvironment(planes: Uint8ClampedArray, width: number, height: number) {
	const count = width * height;
	if (!height || width !== height * 2 || planes.length !== count * 12)
		throw new Error('Expected three packed 2:1 radiance planes');
	const data = new Uint16Array(count * 4);
	for (let i = 0; i < count * 4; i += 4) {
		data[i] = linear[planes[i]];
		data[i + 1] = linear[planes[i + count * 4]];
		data[i + 2] = linear[planes[i + count * 8]];
		data[i + 3] = 0x3c00;
	}
	return { data, width, height };
}

export async function decodePackedEnvironment(bytes: ArrayBuffer, signal: AbortSignal) {
	const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/webp' }), {
		colorSpaceConversion: 'none'
	});
	try {
		signal.throwIfAborted();
		const { width, height } = bitmap;
		const canvas = new OffscreenCanvas(width, height);
		const context = canvas.getContext('2d');
		if (!context) throw Error('Cannot read the environment image');
		context.drawImage(bitmap, 0, 0);
		const planes = context.getImageData(0, 0, width, height).data;
		canvas.width = canvas.height = 0;
		return unpackEnvironment(planes, width, height / 3);
	} finally {
		bitmap.close();
	}
}
