import { Color } from 'three';
import sharp from 'sharp';

// Satin aluminium: keep a diffuse contribution under the compact studio lights.
export const aluminium = { hex: 'c2c6cb', metalness: 0.46, roughness: 0.405 };
export function anodise(material, vertexColour = false) {
	return material
		.setMetallicFactor(aluminium.metalness)
		.setRoughnessFactor(aluminium.roughness)
		.setBaseColorFactor([
			...new Color(vertexColour ? '#ffffff' : '#' + aluminium.hex).toArray(),
			1
		]);
}

// Both CAD panels have a 40 mm pitch. Sample a continuous, filtered profile
// instead of rendering hundreds of subpixel specular lips over one another.
export async function grooveMap() {
	const w = 32,
		h = 1024,
		data = Buffer.alloc(w * h);
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			const mm = ((y + 0.5) * 400) / h;
			const shifted = x >= 16;
			const offset = ((mm + (shifted ? 20 : 0)) % 40) - 20;
			const distance = Math.abs(offset);
			const channel = shifted && (mm < 20 || mm > 380) ? false : x >= 4;
			const c =
				!channel || distance > 6
					? 249
					: distance > 4.1
						? 190 + 60 * Math.cos((distance - 6) * 1.5) + (offset < 0 ? 5 : -16)
						: 110 + offset * 5;
			data[y * w + x] = Math.min(255, c);
		}
	return sharp(data, { raw: { width: w, height: h, channels: 1 } })
		.png()
		.toBuffer();
}
