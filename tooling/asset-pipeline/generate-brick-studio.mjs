import fs from 'node:fs/promises';
import { Vector3 } from 'three';
import { hash } from './showcase-io.mjs';

// Authored lighting, not a downloaded photograph. Linear radiance from rectangular
// softboxes in a dark studio, sampled into an ordinary local Radiance RGBE file.
const width = 1024,
	height = 512;
const panels = [
	// Keep the large key outside the broad windscreen's frontal reflection at
	// the authored pose; narrower edge highlights reveal its thickness.
	{ center: [-4, 4, 0], width: 3, height: 3, radiance: [4, 3.8, 3.6] },
	{ center: [4, 2, 1], width: 1.4, height: 4, radiance: [2.5, 2.7, 3] },
	{ center: [0, 4, -3], width: 5, height: 1.5, radiance: [4, 4, 4] },
	{ center: [-4, 1, -2], width: 1, height: 3, radiance: [1.2, 1.2, 1.2] }
].map((panel) => {
	const center = new Vector3(...panel.center),
		normal = center.clone().normalize();
	const right = new Vector3().crossVectors(new Vector3(0, 1, 0), normal).normalize();
	return { ...panel, center, normal, right, up: new Vector3().crossVectors(normal, right) };
});
const chunks = [
	Buffer.from(
		`#?RADIANCE\n# Spatial Elements authored brick studio\nFORMAT=32-bit_rle_rgbe\n\n-Y ${height} +X ${width}\n`
	)
];
const direction = new Vector3(),
	hit = new Vector3();
for (let y = 0; y < height; y++) {
	const row = new Uint8Array(width * 4);
	for (let x = 0; x < width; x++) {
		const theta = (Math.PI * (y + 0.5)) / height,
			phi = 2 * Math.PI * ((x + 0.5) / width - 0.5);
		direction.set(
			Math.sin(theta) * Math.cos(phi),
			Math.cos(theta),
			Math.sin(theta) * Math.sin(phi)
		);
		// Broad neutral fill exposes dark ABS without clipping small specular
		// highlights. Live detail, cards and minimaps use environment-only light.
		const rgb = [0.7, 0.72, 0.75].map((v) => v + 0.08 * Math.max(0, -direction.y));
		for (const panel of panels) {
			const denominator = direction.dot(panel.normal);
			if (denominator <= 0) continue;
			hit
				.copy(direction)
				.multiplyScalar(panel.center.length() / denominator)
				.sub(panel.center);
			const edge = Math.max(
				Math.abs(hit.dot(panel.right)) / (panel.width / 2),
				Math.abs(hit.dot(panel.up)) / (panel.height / 2)
			);
			const weight = Math.max(0, Math.min(1, (1 - edge) / 0.04));
			for (let c = 0; c < 3; c++) rgb[c] += panel.radiance[c] * weight;
		}
		const exponent = Math.floor(Math.log2(Math.max(...rgb))) + 1,
			scale = 256 / 2 ** exponent;
		for (let c = 0; c < 3; c++) row[c * width + x] = Math.floor(rgb[c] * scale);
		row[3 * width + x] = exponent + 128;
	}
	chunks.push(Buffer.from([2, 2, width >> 8, width & 255]));
	for (let c = 0; c < 4; c++) {
		let x = c * width,
			end = x + width;
		while (x < end) {
			let run = 1;
			while (run < 127 && x + run < end && row[x + run] === row[x]) run++;
			if (run >= 3) {
				chunks.push(Buffer.from([128 + run, row[x]]));
				x += run;
			} else {
				const start = x++;
				while (x < end && x - start < 128 && !(row[x] === row[x + 1] && row[x] === row[x + 2])) x++;
				chunks.push(Buffer.from([x - start]), Buffer.from(row.subarray(start, x)));
			}
		}
	}
}
const bytes = Buffer.concat(chunks);
await fs.writeFile(
	new URL('../../apps/website/static/assets/playground/brick-studio.hdr', import.meta.url),
	bytes
);
await fs.writeFile(
	new URL('./bricks/studio-report.json', import.meta.url),
	JSON.stringify(
		{
			width,
			height,
			bytes: bytes.length,
			sha256: hash(bytes),
			source: 'Procedurally authored rectangular studio lights; no third-party imagery.'
		},
		null,
		2
	) + '\n'
);
console.log(`Brick studio: ${width} x ${height}, ${bytes.length} bytes`);
