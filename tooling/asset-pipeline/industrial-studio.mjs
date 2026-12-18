// Neutral industrial product lighting. Shape the reflection of long windows,
// ceiling strips and dark gaps between them in the HDR, with no runtime lights.
// As in pack-environments.mjs, write three stacked log-radiance planes.
import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';

const width = 512,
	height = width / 2,
	size = width * height;
const planes = Buffer.alloc(3 * size);
function panel(distance, halfSize, softness = 0.18) {
	return 1 / (1 + Math.exp((Math.abs(distance) / halfSize - 1) / softness));
}
for (let y = 0; y < height; y++) {
	const latitude = (0.5 - (y + 0.5) / height) * 180;
	for (let x = 0; x < width; x++) {
		const longitude = ((x + 0.5) / width - 0.5) * 360;
		const wrap = (a) => ((longitude - a + 540) % 360) - 180;
		const floor = 0.23 * panel(latitude + 70, 32);
		const windows =
			panel(latitude - 8, 24) *
			(0.72 * panel(wrap(-123), 20) +
				1.04 * panel(wrap(-5), 14) +
				0.68 * panel(wrap(56), 29) +
				1.02 * panel(wrap(164), 16));
		const strips =
			panel(latitude - 29, 42, 0.07) *
			(9.4 * panel(wrap(-78), 3.2) +
				7.5 * panel(wrap(105), 3.3) +
				7.6 * panel(wrap(-174), 3.15) +
				6.2 * panel(wrap(28), 2.8));
		const skylight =
			5.3 * panel(latitude - 44, 4.9) * (0.72 + 0.28 * Math.cos((longitude * Math.PI) / 45));
		const light =
			0.09 +
			0.52 * panel(latitude - 15, 3.5) +
			floor +
			windows +
			strips +
			skylight +
			0.68 * panel(latitude - 90, 15);
		for (let c = 0; c < 3; c++) {
			const radiance = light * [1.012, 1, 0.988][c];
			planes[c * size + y * width + x] = Math.round((Math.log2(1 + 64 * radiance) * 255) / 20);
		}
	}
}
const texture = await sharp(planes, { raw: { width, height: height * 3, channels: 1 } })
	.webp({ lossless: true })
	.toBuffer();
await writeFile(
	new URL('../../apps/website/static/assets/environments/industrial.loghdr.webp', import.meta.url),
	texture
);
