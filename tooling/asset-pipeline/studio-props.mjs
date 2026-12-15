// Rebuild the desktop with node tooling/asset-pipeline/studio-props.mjs.
// The decanter passes through optimize-showcase.mjs like the industrial models.
// Dimensions are in metres. One primitive per finish, no imported camera or light.
import { Document } from '@gltf-transform/core';
import { draco, weld } from '@gltf-transform/functions';
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import {
	BoxGeometry,
	CylinderGeometry,
	LatheGeometry,
	PlaneGeometry,
	Vector2,
	Color,
	SphereGeometry,
	Float32BufferAttribute
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createIO } from './showcase-io.mjs';

const tau = 2 * Math.PI;
function studio() {
	const doc = new Document(),
		buffer = doc.createBuffer(),
		scene = doc.createScene(),
		mesh = doc.createMesh();
	scene.addChild(doc.createNode().setMesh(mesh));
	const batches = new Map();
	function finish(name, hex, metal, roughness) {
		const mat = doc
			.createMaterial(name)
			.setBaseColorFactor([...new Color(hex).toArray(), 1])
			.setMetallicFactor(metal)
			.setRoughnessFactor(roughness);
		batches.set(mat, []);
		return mat;
	}
	function texture(bytes) {
		return doc.createTexture().setImage(bytes).setMimeType('image/png');
	}
	function place(mat, geom, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
		geom.rotateX(rx);
		geom.rotateY(ry);
		geom.rotateZ(rz);
		geom.translate(x, y, z);
		if (!mat.getBaseColorTexture() && !mat.getEmissiveTexture()) geom.deleteAttribute('uv');
		batches.get(mat).push(geom.index ? geom.toNonIndexed() : geom);
	}
	function box(mat, dims, pos, r = 0, rot = []) {
		place(
			mat,
			r ? new RoundedBoxGeometry(...dims, 2, r) : new BoxGeometry(...dims),
			...pos,
			...rot
		);
	}
	function turn(mat, profile, n = 96) {
		const g = new LatheGeometry(
			profile.map(([y, r]) => new Vector2(r, y)),
			n
		);
		place(mat, g);
	}
	function cyl(mat, r, h, y, x = 0, z = 0, n = 80) {
		place(mat, new CylinderGeometry(r, r, h, n), x, y, z);
	}
	async function save(io, path, pack = false) {
		const attribute = (type, arr) =>
			doc.createAccessor().setBuffer(buffer).setType(type).setArray(arr);
		for (const [mat, parts] of batches) {
			const g = mergeGeometries(parts);
			const p = doc.createPrimitive().setMaterial(mat);
			for (const [key, name] of Object.entries({
				position: 'POSITION',
				normal: 'NORMAL',
				color: 'COLOR_0',
				uv: 'TEXCOORD_0'
			})) {
				const a = g.getAttribute(key);
				if (a) p.setAttribute(name, attribute('VEC' + a.itemSize, a.array));
			}
			mesh.addPrimitive(p);
		}
		await doc.transform(weld());
		if (pack) await doc.transform(draco({ quantizePosition: 16, quantizeNormal: 12 }));
		await mkdir(dirname(path), { recursive: true });
		await io.write(path, doc);
	}
	return { finish, texture, place, box, turn, cyl, save };
}

async function labelArtwork() {
	const rays = Array.from(
		{ length: 48 },
		(_, i) => `<path transform="rotate(${i * 7.5} 480 244)" d="M480 120v${i % 2 ? 12 : 24}"/>`
	).join('');
	return sharp(
		Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="800">
 <defs>
 <linearGradient id="foil"><stop stop-color="#b58a49"/><stop offset=".37" stop-color="#ffe9ac"/><stop offset=".66" stop-color="#dfbb6d"/><stop offset="1" stop-color="#ffe1a3"/></linearGradient>
 <linearGradient id="forest" x2="0" y2="1"><stop stop-color="#143c30"/><stop offset="1" stop-color="#031912"/></linearGradient>
 </defs>
 <rect width="960" height="800" fill="url(#forest)"/>
 <g fill="none" stroke="url(#foil)" stroke-width="4">
 <rect x="17" y="17" width="926" height="766"/><path d="M108 38H852Q859 94 922 104V696Q861 706 852 762H108Q98 706 38 696V104Q98 94 108 38Z"/>
 <path d="M88 240H302M658 240H872M250 614H710M455 614L480 601L505 614L480 627Z"/>
 </g>
 <g fill="none" stroke="#dfbd79" stroke-width="3">${rays}<circle cx="480" cy="244" r="88"/></g>
 <g text-anchor="middle" fill="url(#foil)" font-family="Georgia,serif">
 <text x="480" y="292" font-size="136">N</text>
 <text x="485" y="482" font-size="116" letter-spacing="9">NOCTURNE</text>
 <text x="486" y="560" font-size="38" letter-spacing="14">RESERVE</text>
 <text x="484" y="699" font-size="32" letter-spacing="9">WHISKY  ·  01</text>
 </g></svg>`)
	)
		.png()
		.toBuffer();
}

export async function makeDecanter(io, path) {
	const { finish, texture, place, turn, cyl, save } = studio();
	const gold = finish('Champagne gold', '#f8cb7d', 0.94, 0.19);
	const onyx = finish('Polished onyx', '#192622', 0.55, 0.14);
	const crystal = finish('Smoked crystal', '#b6a58c', 0.66, 0.08);
	const amber = finish('Cut amber', '#ffffff', 0.39, 0.105);
	const enamel = finish('Vitreous enamel', '#ffffff', 0.34, 0.26).setBaseColorTexture(
		texture(await labelArtwork())
	);
	// Model the colour through the thick heel, the meniscus and the two
	// rows of bevelled cuts without a screen-space transmission pass.
	const profile = [
		[0, 0.045, '#63341c'],
		[0.002, 0.049, '#ffc075'],
		[0.004, 0.05, '#672d0d'],
		[0.008, 0.05, '#d58b39'],
		[0.011, 0.049, '#ffb451'],
		[0.013, 0.0505, '#4d1908'],
		[0.016, 0.051, '#c9681c'],
		[0.022, 0.052, '#ffa025'],
		[0.039, 0.052, '#c2530f'],
		[0.045, 0.051, '#78310c'],
		[0.048, 0.051, '#91400c'],
		[0.117, 0.051, '#61200a'],
		[0.12, 0.052, '#5d2005'],
		[0.135, 0.052, '#782407'],
		[0.141, 0.051, '#8e3f0e'],
		[0.148, 0.048, '#9b480f'],
		[0.154, 0.041, '#612109'],
		[0.16, 0.024, '#572005'],
		[0.164, 0.019, '#301407'],
		[0.165, 0.018, '#ffa951'],
		[0.166, 0.018, '#835635'],
		[0.177, 0.018, '#36291f']
	];
	const radial = 128;
	const body = new LatheGeometry(
		profile.map(([y, r]) => new Vector2(r, y)),
		radial
	);
	const colors = [];
	for (let i = 0; i <= radial; i++)
		for (let j = 0; j < profile.length; j++) {
			const k = i * profile.length + j,
				[y, , hex] = profile[j],
				attr = body.attributes.position;
			const cut = (y >= 0.016 && y <= 0.045) || (y >= 0.12 && y <= 0.154);
			const factor = 1 - (cut ? [0.049, 0.009, 0, 0.009][i % 4] : 0);
			attr.setXYZ(k, attr.getX(k) * factor, y, attr.getZ(k) * factor);
			colors.push(...new Color(hex).multiplyScalar(cut ? [0.39, 1, 1.3, 1][i % 4] : 1).toArray());
		}
	body.setAttribute('color', new Float32BufferAttribute(colors, 3));
	body.computeVertexNormals();
	place(amber, body);
	cyl(crystal, 0.045, 0.001, 0.0005);
	turn(crystal, [
		[0.002, 0.049],
		[0.003, 0.0502],
		[0.005, 0.0504],
		[0.007, 0.0502],
		[0.008, 0.05]
	]);
	for (const [y, r] of [
		[0.013, 0.0505],
		[0.047, 0.051],
		[0.118, 0.0517],
		[0.166, 0.018],
		[0.176, 0.018]
	])
		turn(gold, [
			[y - 0.0008, r - 0.0005],
			[y - 0.0005, r + 0.00035],
			[y + 0.0005, r + 0.00035],
			[y + 0.0008, r]
		]);
	const panel = new CylinderGeometry(0.05127, 0.05127, 0.065, 64, 1, true, -0.78, 1.56);
	// glTF textures have top-left origin.
	const uv = panel.attributes.uv;
	for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
	place(enamel, panel, 0, 0.082);
	turn(gold, [
		[0.174, 0.018],
		[0.175, 0.021],
		[0.176, 0.022],
		[0.178, 0.022],
		[0.179, 0.02],
		[0.19, 0.02],
		[0.191, 0.021],
		[0.192, 0.02],
		[0.193, 0.014]
	]);
	for (let i = 0; i < 80; i++)
		cyl(
			gold,
			0.00058,
			0.011,
			0.1845,
			0.02 * Math.cos((tau * i) / 80),
			0.02 * Math.sin((tau * i) / 80),
			6
		);
	turn(
		onyx,
		[
			[0.19, 0.015],
			[0.193, 0.018],
			[0.195, 0.024],
			[0.197, 0.025],
			[0.214, 0.025],
			[0.217, 0.022],
			[0.217, 0.0001]
		],
		32
	);
	cyl(gold, 0.0252, 0.0014, 0.2);
	cyl(gold, 0.017, 0.00065, 0.2171);
	cyl(onyx, 0.015, 0.0007, 0.2172);
	await save(io, path);
}

// A continuous landscape across the 21:9 panel. The display is emissive,
// so its contrast is independent of the viewing angle and room highlights.
async function wallpaper() {
	const colors = ['#db9272', '#af6c5a', '#86585a', '#554856', '#28394b', '#102a38'];
	const hills = colors
		.map((color, i) => {
			let d = 'M0 448';
			for (let x = 0; x <= 1024; x += 2) {
				const y =
					188 +
					31 * i +
					Math.sin(x * 0.009 + i) * 31 +
					Math.cos(x * 0.023 + i * 5) * 13 +
					Math.sin(x * 0.043 + i * 2) * 4 +
					Math.cos(x * 0.16) * 1.5 +
					Math.sin(x * 0.39) * 1.2;
				d += ' L' + x + ' ' + y.toFixed(2);
			}
			return '<path fill="' + color + '" d="' + d + 'L1024 448Z"/>';
		})
		.join('');
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="448">
 <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#324766"/><stop offset=".27" stop-color="#d29583"/><stop offset=".48" stop-color="#ffd496"/></linearGradient></defs>
 <rect width="1024" height="448" fill="url(#sky)"/>
 <circle cx="702" cy="142" r="44" fill="#fff3cf"/>${hills}</svg>`;
	return sharp(Buffer.from(svg)).png({ palette: true }).toBuffer();
}
async function desktop(io, path) {
	const { finish, texture, place, box, cyl, save } = studio();
	const frame = finish('Graphite', '#27292b', 0.62, 0.34),
		brushed = finish('Brushed alloy', '#646769', 0.82, 0.33);
	const rim = finish('Satin bezel', '#111315', 0.21, 0.38);
	const brass = finish('Brass', '#dfac6a', 0.82, 0.27);
	const glow = finish('Warm diffuser', '#fff2c9', 0, 0.6).setEmissiveFactor([1, 0.72, 0.35]);
	const screen = finish('Dusk', '#0a0a0a', 0.08, 0.44)
		.setEmissiveTexture(texture(await wallpaper()))
		.setEmissiveFactor([0.95, 0.95, 0.95]);
	const center = 0.052,
		back = -0.248,
		top = 0.428;
	// Stand, vertical tilt hinge, rear housing and slim curved panel.
	box(frame, [0.33, 0.012, 0.218], [center, 0.006, back + 0.006], 0.005);
	box(brushed, [0.317, 0.003, 0.204], [center, 0.013, back + 0.006], 0.001);
	box(frame, [0.061, 0.271, 0.042], [center, 0.146, back - 0.067], 0.008);
	box(frame, [0.28, 0.19, 0.075], [center, 0.248, back - 0.047], 0.022);
	function curve(geo) {
		const pos = geo.attributes.position;
		for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) + 0.29 * pos.getX(i) ** 2);
		geo.computeVertexNormals();
		return geo;
	}
	place(
		frame,
		curve(new BoxGeometry(0.817, 0.35, 0.027, 48, 1, 1)),
		center,
		top - 0.175,
		back - 0.0135
	);
	place(rim, curve(new BoxGeometry(0.816, 0.349, 0.002, 48, 1, 1)), center, top - 0.175, back);
	const panel = curve(new PlaneGeometry(0.802, 0.332, 48, 1));
	const uv = panel.attributes.uv;
	for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
	place(screen, panel, center, top - 0.173, back + 0.0015);
	box(glow, [0.009, 0.001, 0.001], [center + 0.38, top - 0.345, back + 0.044]);
	// Rubber-lined saddle for the Brio, hooked over the front edge.
	box(rim, [0.046, 0.009, 0.04], [center, top + 0.004, back - 0.013], 0.002);
	box(rim, [0.046, 0.008, 0.005], [center, top - 0.003, back + 0.003], 0.001);
	box(frame, [0.046, 0.042, 0.006], [center, top - 0.013, back - 0.031], 0.002);
	cyl(frame, 0.014, 0.003, top + 0.008, center, back - 0.004);
	// A low reading lamp with a spun metal shade and warm inner diffuser.
	const x = 0.623,
		z = -0.174;
	cyl(frame, 0.086, 0.012, 0.006, x, z);
	cyl(brass, 0.078, 0.003, 0.013, x, z);
	cyl(brass, 0.009, 0.277, 0.15, x, z);
	cyl(frame, 0.016, 0.045, 0.276, x, z);
	const shade = finish('Lacquered shade', '#254139', 0.35, 0.32);
	place(shade, new SphereGeometry(0.119, 48, 20, 0, tau, 0, Math.PI * 0.49), x, 0.256, z);
	cyl(brass, 0.12, 0.005, 0.258, x, z);
	cyl(glow, 0.116, 0.004, 0.254, x, z);
	cyl(brass, 0.013, 0.012, 0.375, x, z);
	await save(io, path, true);
}

async function legs(io, path) {
	const { finish, box, save } = studio();
	const frame = finish('Graphite', '#27292b', 0.62, 0.34);
	// Two recessed steel sleds fix the tabletop height at 74 cm.
	for (const x of [-0.69, 0.69]) {
		for (const z of [-0.315, 0.315]) box(frame, [0.048, 0.685, 0.04], [x, -0.37, z], 0.003);
		for (const y of [-0.048, -0.72]) box(frame, [0.048, 0.04, 0.67], [x, y, 0], 0.003);
	}
	box(frame, [1.34, 0.046, 0.036], [0, -0.076, -0.315], 0.003);
	await save(io, path, true);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const io = await createIO();
	const root = new URL('../../apps/website/static/assets/showcase/hero/', import.meta.url);
	await desktop(io, fileURLToPath(new URL('home-office.glb', root)));
	await legs(io, fileURLToPath(new URL('desk-frame.glb', root)));
}
