import { Color, type ColorRepresentation } from 'three';

/** Inputs and outputs are display-linear sRGB. Vary OKLab lightness along
 * the accent's hue ray, retreating in chroma only at the gamut boundary. */
export const luminance = (c: Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
export const contrastRatio = (a: number, b: number) =>
	(Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

function scale(c: Color) {
	const { r, g, b } = c;
	const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
	const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
	const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
	const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
	const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
	const d = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
	function at(x: number) {
		let low = 0,
			high = 1;
		const out = new Color().setRGB(x ** 3, x ** 3, x ** 3);
		for (let i = 0; i < 9; i++) {
			const k = i === 0 ? 1 : (low + high) / 2;
			const u = (x + k * (0.3963377774 * a + 0.2158037573 * d)) ** 3;
			const v = (x - k * (0.1055613458 * a + 0.0638541728 * d)) ** 3;
			const w = (x - k * (0.0894841775 * a + 1.291485548 * d)) ** 3;
			const red = 4.0767416621 * u - 3.3077115913 * v + 0.2309699292 * w;
			const green = -1.2684380046 * u + 2.6097574011 * v - 0.3413193965 * w;
			const blue = -0.0041960863 * u - 0.7034186147 * v + 1.707614701 * w;
			if (Math.min(red, green, blue) < 0 || Math.max(red, green, blue) > 1) high = k;
			else {
				out.setRGB(red, green, blue);
				low = k;
				if (k === 1) break;
			}
		}
		return out;
	}
	return { L, at };
}

export const paletteSize = 64;
export function highlightPalette(accent: ColorRepresentation) {
	const original = new Color(accent);
	const { L, at } = scale(original);
	const ramp = Array.from({ length: 257 }, (_, i) => ({
		color: at(i / 256),
		distance: Math.abs(i / 256 - L)
	})).sort((a, b) => a.distance - b.distance);
	const light = luminance(original);
	// The whole bin must clear the contrast threshold, including its worst end.
	const palette = Array.from({ length: paletteSize }, (_, i) => {
		const lo = (i / paletteSize) ** 2,
			hi = ((i + 1) / paletteSize) ** 2;
		return ramp.find(({ color }) => {
			const y = luminance(color);
			return y > hi ? contrastRatio(y, hi) >= 3 : y < lo && contrastRatio(y, lo) >= 3;
		})!.color;
	});
	return { original, light, palette };
}
export function contrastAccent(accent: ColorRepresentation, background: ColorRepresentation) {
	const y = luminance(new Color(background));
	const { original, light, palette } = highlightPalette(accent);
	return contrastRatio(light, y) >= 3
		? original
		: palette[Math.min(paletteSize - 1, Math.floor(Math.sqrt(y) * paletteSize))];
}
