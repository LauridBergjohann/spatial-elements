import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BoxGeometry, ExtrudeGeometry, PlaneGeometry, Shape } from 'three';
import sharp from 'sharp';

// A continuous grain field in millimetres. Quarter-cut staves have different
// growth-ring centres and a few fine medullary rays, with no repeating tile.
export async function beech(width) {
	const height = width / 2,
		rgb = Buffer.alloc(width * height * 3);
	let seed = 12015;
	const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
	const values = Float32Array.from({ length: 65536 }, () => random() - 0.5);
	const mix = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t);
	function noise(x, y) {
		const i = Math.floor(x),
			j = Math.floor(y);
		const a = (i + 997 * j) & 65535;
		return mix(
			mix(values[a], values[(a + 1) & 65535], x - i),
			mix(values[(a + 997) & 65535], values[(a + 998) & 65535], x - i),
			y - j
		);
	}
	for (let j = 0; j < height; j++)
		for (let i = 0; i < width; i++) {
			const x = (i * 1500) / width,
				y = (j * 750) / height,
				board = Math.floor(y / 75);
			const v =
				y + 6 * noise(x / 300, board) + 2 * noise(x / 135, y / 60) + 0.4 * noise(x / 30, y / 20);
			const t = v - 75 * board - 35 + noise(board, 0) * 90;
			const r = Math.hypot(t, 35 + 30 * noise(x / 550, board + 37));
			const ring = Math.cos(1.42 * r + 4 * noise(x / 250, v / 15));
			const grain =
				15 * noise(x / 120, v / 2.5) + 9 * noise(x / 39, v / 0.85) - 11 * Math.max(0, ring) ** 5;
			const k = grain + 17 * noise(board, 4) + 10 * noise(x / 250, v / 35) + 7 * (random() - 0.5);
			const p = (j * width + i) * 3;
			rgb[p] = 198 + k * 0.87;
			rgb[p + 1] = 142 + k;
			rgb[p + 2] = 87 + k;
		}
	for (let i = 0; i < width * 6; i++) {
		const x = Math.floor(random() * (width - 14)),
			y = Math.floor(random() * height);
		const length = 1 + Math.floor((random() ** 3 * width) / 155);
		for (let j = 0; j < length * 3; j++) rgb[(y * width + x) * 3 + j] -= 10;
	}
	return sharp(rgb, { raw: { width, height, channels: 3 } })
		.jpeg({ quality: 91 })
		.toBuffer();
}

// An original display graphic, distinct from the manufacturer's drawings.
export function screen(width) {
	return sharp(
		Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">
 <defs>
 <linearGradient id="sky" x2="0.9" y2="1"><stop stop-color="#416983"/><stop offset="1" stop-color="#102538"/></linearGradient>
 <pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0V30" stroke="#bce3f7" fill="none" opacity=".16"/></pattern>
 <g id="profile" stroke="#ceeafb" stroke-width="2" fill="#426680" stroke-linejoin="round">
 <path d="M0 0L260 -150l60 34L60 34Z" fill="#85adc1"/><path d="M60 34l260 -150v68L60 102Z"/>
 <path d="M0 0l60 34v68L0 68Z" fill="#273f54"/>
 <path d="M26 15l260 -150m7 4L33 19M60 62l260 -150m0 12L60 74" stroke="#152d41" stroke-width="5"/>
 <circle cx="30" cy="51" r="13" fill="#0c2538"/>
 </g></defs>
 <rect width="960" height="540" fill="url(#sky)"/><rect width="960" height="540" fill="url(#grid)"/>
 <rect width="960" height="44" fill="#182939"/><g fill="#e1f3ff" font-family="sans-serif" font-size="18"><text x="25" y="29" font-weight="bold">CAD   /   08</text><text x="740" y="29">PROFILE   40 × 40</text></g>
 <use href="#profile" x="258" y="260"/><use href="#profile" x="372" y="325"/>
 <path d="M318 380v50l60 34v-50m-122-189l-43-25L467 53l51 26" stroke="#ffd574" stroke-width="3" fill="none"/>
 <path d="M53 470l53-30m-53 30v-61m0 61l53 30" stroke="#38c9bc" stroke-width="4" fill="none"/>
 <rect x="775" y="470" width="138" height="6" fill="#d0eafb"/></svg>`)
	)
		.resize(width)
		.jpeg({ quality: 93 })
		.toBuffer();
}

function shape(geometry, material, x, y, z) {
	geometry.translate(x, y, z);
	if (material === 18) {
		const uv = geometry.attributes.uv;
		for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
	}
	const { position, normal, uv } = geometry.attributes;
	return {
		material,
		p: position.array,
		n: normal.array,
		uv: uv.array,
		indices: geometry.index?.array ?? Uint32Array.from({ length: position.count }, (_, i) => i)
	};
}
export function worktop() {
	const top = shape(new RoundedBoxGeometry(1500, 40, 750, 3, 3), 8, 750, 909.5, 536);
	for (let i = 0; i < top.p.length / 3; i++) {
		const [x, y, z] = top.p.subarray(3 * i, 3 * i + 3);
		top.uv[i * 2] = (x + Math.abs(top.n[3 * i]) * (z - x)) / 1500;
		top.uv[i * 2 + 1] =
			Math.abs(top.n[3 * i + 1]) > 0.5 ? (z - 161) / 750 : (y - 889.5) / 750 + 0.23;
	}
	return top;
}
export function block(material, box) {
	const { min, max } = box;
	return shape(
		new BoxGeometry(max.x - min.x, max.y - min.y, max.z - min.z),
		material,
		(min.x + max.x) / 2,
		(min.y + max.y) / 2,
		(min.z + max.z) / 2
	);
}
const swingYaw = (-25 * Math.PI) / 180;

// Weight the small lip radii towards the adjoining panel face. Their individual
// facets are subpixel at the default viewing distance. Keep the perpendicular
// walls, the floor of each slot and the end faces at their true orientation.
export function finishPanel({ n }, id) {
	const yaw = id === 208 ? swingYaw : 0;
	const s = Math.sin(yaw),
		c = Math.cos(yaw);
	for (let i = 0; i < n.length; i += 3) {
		const lengthwise = c * n[i] - s * n[i + 2];
		if (Math.abs(lengthwise) > 0.01) continue;
		const h = n[i + 1],
			depth = s * n[i] + c * n[i + 2];
		if (Math.abs(depth) < 0.01 || Math.abs(h) < 0.01) continue;
		const length = Math.hypot(depth, 0.2 * h);
		n[i] = (s * depth) / length;
		n[i + 1] = (h * 0.2) / length;
		n[i + 2] = (c * depth) / length;
	}
}

// At preview scale keep the CAD's alternating T slots (40 mm pitch on
// each face, 8.3 mm throat). Omit the enclosed bores and sub-mm fillets.
// Extrude the entire section once so the lips cannot intersect a backing plane.
export function previewPanel(id) {
	const swing = id === 208;
	const width = swing ? 540 : 854;
	const section = new Shape();
	section.moveTo(-200, 7);
	for (const side of [1, -1]) {
		const shifted = (id === 135) === (side === 1);
		for (let y = shifted ? -160 : -180; y < 200; y += 40) {
			for (const [dy, z] of [
				[-5.65, 7],
				[-4.15, 5.5],
				[-4.15, 2.5],
				[-6.85, 2.5],
				[-6.85, -5.55],
				[6.85, -5.55],
				[6.85, 2.5],
				[4.15, 2.5],
				[4.15, 5.5],
				[5.65, 7]
			])
				section.lineTo(side * (y + dy), side * z);
		}
		section.lineTo(side * 200, side * 7);
		section.lineTo(side * 200, -side * 7);
	}
	const geo = new ExtrudeGeometry(section, { depth: width, bevelEnabled: false });
	// Map (height, thickness, extrusion) to (X, Y, Z).
	geo
		.translate(0, 0, -width / 2)
		.rotateZ(Math.PI / 2)
		.rotateY(Math.PI / 2);
	// The only vertices in this extrusion are at the two open ends. Sampling
	// occlusion there would light the whole channel from the sides. Use the
	// CAD bake's middle-of-channel values for the lands, lips and recesses.
	const { position, normal } = geo.attributes;
	const shade = Float32Array.from({ length: position.count }, (_, i) => {
		if (Math.abs(normal.getX(i)) > 0.99) return 1;
		const z = position.getZ(i);
		const depth = Math.abs(normal.getZ(i)) < 0.01 ? Math.abs(z) : z * Math.sign(normal.getZ(i));
		return depth > 6.9 ? 1 : depth > 5 ? 0.65 : depth > 2 ? 0.43 : 0.37;
	});
	if (swing) geo.rotateY(swingYaw);
	const part = swing
		? shape(geo, 19, 1796.6, 1402.5, 395.963)
		: shape(geo, 19, 1012, id === 130 ? 1389.5 : 1789.5, 154);
	delete part.uv;
	part.shade = shade;
	return part;
}
export function monitor() {
	// Replace the two front triangles of the flat area with the actual screen.
	// At grazing angles even a small physical gap can quantize to the same depth.
	const shell = shape(new RoundedBoxGeometry(490, 287, 18, 3, 5), 3, 30, 1737.29, 821.87);
	const front = 830.87;
	const keep = [];
	for (let i = 0; i < shell.indices.length; i += 3) {
		const tri = shell.indices.subarray(i, i + 3);
		if (!tri.every((j) => Math.abs(shell.p[3 * j + 2] - front) < 0.001)) keep.push(...tri);
	}
	if (keep.length !== shell.indices.length - 6) throw Error('Unexpected display face');
	shell.indices = Uint32Array.from(keep);
	return [
		shape(new RoundedBoxGeometry(210, 145, 22, 3, 9), 4, 30, 1737.29, 801.87),
		shell,
		shape(new PlaneGeometry(480, 277), 18, 30, 1737.29, front)
	];
}
