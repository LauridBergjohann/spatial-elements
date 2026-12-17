// Original, metre-scale room sets. Run with node tooling/asset-pipeline/build-interiors.mjs.
// Bake daylight, shadow and bounce into one unlit, indexed draw per room. The
// lighting panoramas remain off camera and illuminate only the foreground.
import { MeshBVH } from 'three-mesh-bvh';
import { Document } from '@gltf-transform/core';
import { KHRMaterialsUnlit } from '@gltf-transform/extensions';
import { draco, weld } from '@gltf-transform/functions';
import { writeFile } from 'node:fs/promises';
import {
	BoxGeometry,
	BufferGeometry,
	DoubleSide,
	Float32BufferAttribute,
	Ray,
	Color,
	Euler,
	Matrix4,
	Vector3,
	Quaternion,
	PlaneGeometry,
	CylinderGeometry,
	SphereGeometry
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createIO } from './showcase-io.mjs';

const io = await createIO();
const output = new URL('../../apps/website/static/assets/showcase/hero/', import.meta.url);
const pi = Math.PI;
const saturate = (x) => Math.max(0, Math.min(1, x));
const falloff = (x, width) => Math.exp(-((x / width) ** 2));
const warm = '#ffe5ad',
	grey = '#414641';

// Integrate contact occlusion and light from the broad window openings once.
// Use a fixed spherical sequence so adjacent faces share identical samples.
function shade(points, indices, normals, colors, emission, windows) {
	const g = new BufferGeometry();
	g.setAttribute('position', new Float32BufferAttribute(points, 3));
	g.setIndex(indices.slice());
	const tree = new MeshBVH(g);
	const rays = Array.from({ length: 48 }, (_, i) => {
		const h = (i + 0.5) / 24 - 1,
			r = Math.sqrt(1 - h * h);
		return new Vector3(Math.cos(2.399963 * i) * r, h, Math.sin(2.399963 * i) * r);
	});
	const normal = new Vector3(),
		ray = new Ray();
	for (let i = 0; i < points.length; i += 3) {
		if (emission[i / 3] >= 1) continue;
		normal.fromArray(normals, i);
		ray.origin.fromArray(points, i).addScaledVector(normal, 0.005);
		let sum = 0,
			occ = 0;
		for (const dir of rays) {
			const cosine = normal.dot(dir);
			if (cosine <= 0) continue;
			sum += cosine;
			ray.direction.copy(dir);
			const hit = tree.raycastFirst(ray, DoubleSide, 0.002, 1.08);
			if (hit) occ += cosine * (1 - hit.distance / 1.08) ** 2;
		}
		let light = 0;
		for (const opening of windows) {
			ray.direction.subVectors(opening, ray.origin);
			const dist = ray.direction.length();
			ray.direction.normalize();
			const cos = normal.dot(ray.direction);
			if (cos <= 0 || tree.raycastFirst(ray, DoubleSide, 0.002, dist - 0.035)) continue;
			light += cos / (1 + 0.24 * dist * dist);
		}
		const ao = Math.max(0.2, 1 - occ / sum);
		const level = 0.76 * ao ** 1.25 + 0.29 * light;
		for (let c = 0; c < 3; c++) colors[i + c] *= level + (1 - level) * emission[i / 3];
	}
	g.dispose();
}

async function build(name, deskHeight, halfWidth, halfDepth, height) {
	if (process.argv.length > 2 && !process.argv.slice(2).includes(name)) return;
	const shop = name === 'workshop',
		lounge = name === 'living-room';
	const X = halfWidth,
		Z = halfDepth,
		H = height;
	let seed = 127;
	const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
	const normals = [],
		emission = [],
		points = [],
		colors = [],
		indices = [];
	const p = new Vector3(),
		n = new Vector3(),
		m = new Matrix4(),
		rotation = new Matrix4();
	const light = new Vector3(-0.69, 0.55, -0.39).normalize();
	// Draw in floor coordinates, the live product plane is the zero of the GLB.
	function part(g, x, y, z, paint, angles = [0, 0, 0], glow = 0) {
		const base = points.length / 3,
			pigment = new Color(paint);
		rotation.makeRotationFromEuler(new Euler(...angles));
		m.copy(rotation).setPosition(x, y, z);
		for (let i = 0; i < g.attributes.position.count; i++) {
			p.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m);
			n.fromBufferAttribute(g.attributes.normal, i).transformDirection(rotation);
			const { x: u, y: v, z: w } = p;
			const wallX = X - Math.abs(u),
				wallZ = Z - Math.abs(w);
			const side = falloff(u + X, 2.1) * (0.35 + falloff(w + 0.2, 1.9));
			const sky = falloff(w + Z, 1.8) * falloff(u + 1.38, 1.55);
			const daylight = 0.52 + 0.26 * side + 0.38 * sky + 0.14 * (1 - u / X);
			const occlusion =
				(1 - 0.41 * falloff(v, 0.36)) *
				(1 - 0.23 * falloff(H - v, 0.25)) *
				(1 - 0.29 * falloff(wallX, 0.32) * falloff(wallZ, 0.32));
			const bounce = 0.79 + 0.35 * Math.max(0, n.dot(light)) + 0.17 * n.y;
			let intensity = daylight * occlusion * bounce;
			// Soft pools below the wall lights and the warm shelf lighting.
			const pool = falloff(w + Z, 0.66) * falloff(u - (X - 0.83), 0.73) * falloff(v - 1.42, 0.97);
			if (v < 0.025 && n.y > 0.8) {
				const under = falloff(u, 1.17) * falloff(w, 0.73);
				const raking = falloff(u + 1.6 - w * 0.42, 1.05) * falloff(w + 1.3, 2);
				intensity =
					(0.73 + 0.72 * raking - 0.49 * under) *
					(0.5 + 0.5 * saturate(Math.min(wallX, wallZ) * 2));
			}
			const f = intensity * (1 - glow) + glow;
			normals.push(n.x, n.y, n.z);
			emission.push(glow);
			points.push(u, v - deskHeight, w);
			colors.push(
				pigment.r * (f + 0.32 * pool),
				pigment.g * (f + 0.17 * pool),
				pigment.b * (f + 0.04 * pool)
			);
		}
		if (g.index) for (const i of g.index.array) indices.push(base + i);
		else for (let i = 0; i < g.attributes.position.count; i++) indices.push(base + i);
	}
	function box(x, y, z, a, b, c, color, ang, glow) {
		part(
			new BoxGeometry(a, b, c, Math.ceil(a / 0.43), Math.ceil(b / 0.43), Math.ceil(c / 0.43)),
			x,
			y,
			z,
			color,
			ang,
			glow
		);
	}
	function round(x, y, z, a, b, c, r, color, rot) {
		part(new RoundedBoxGeometry(a, b, c, 2, r), x, y, z, color, rot);
	}
	function panel(x, y, z, a, b, paint, angles, dx = 14, dy = 12, lum = 0) {
		part(new PlaneGeometry(a, b, dx, dy), x, y, z, paint, angles, lum);
	}
	function pot(x, y, z, r, h, color, taper = 0.77) {
		part(new CylinderGeometry(r, r * taper, h, 12), x, y + h / 2, z, color);
	}
	const wall = shop ? '#adb5b7' : lounge ? '#eddbc6' : '#e0d9c8';
	const timber = shop ? '#bf9665' : lounge ? '#906243' : '#ad7953';
	const molding = shop ? '#495456' : '#ece2d1';
	const dark = shop ? '#283741' : '#3c322b';
	// Each boundary faces inward. An orbit outside the floor sees the ceiling,
	// never the outside of a solid box through the underside of the product.
	for (let sign of [-1, 1]) {
		panel(0, H / 2, sign * Z, 2 * X + 0.01, H + 0.01, wall, [0, sign === 1 ? pi : 0, 0], 30, 19);
		panel(sign * X, H / 2, 0, 2 * Z + 0.01, H + 0.01, wall, [0, (-sign * pi) / 2, 0], 30, 19);
		box(0, 0.066, sign * (Z - 0.018), 2 * X, 0.132, 0.034, molding);
		box(sign * (X - 0.018), 0.066, 0, 0.034, 0.132, 2 * Z, molding);
		box(0, H - 0.046, sign * (Z - 0.043), 2 * X, 0.09, 0.08, molding);
		box(sign * (X - 0.043), H - 0.046, 0, 0.08, 0.09, 2 * Z, molding);
	}
	panel(0, H, 0, X * 2 + 0.01, Z * 2 + 0.01, shop ? '#b8bdbd' : '#f1e8da', [pi / 2, 0, 0], 22, 20);
	panel(0, -0.004, 0, X * 2 + 0.01, Z * 2 + 0.01, shop ? '#787b7a' : '#6d4e39', [-pi / 2, 0, 0]);
	if (shop) {
		for (let k = 0; k < 8; k++)
			for (let j = 0; j < 8; j++)
				panel(
					((k - 3.5) * X) / 4,
					0,
					((j - 3.5) * Z) / 4,
					X / 4 - 0.008,
					Z / 4 - 0.008,
					k % 3 ? '#a1a1a0' : '#a2a3a3',
					[-pi / 2, 0, 0],
					6,
					6
				);
	} else {
		const woods = lounge
			? ['#c19974', '#c09a75', '#bc966f', '#b58f6b']
			: ['#c2a887', '#c7aa88', '#ba9e7c', '#b79875'];
		for (let i = 0; i < 32; i++)
			panel(
				0,
				0,
				((i + 0.5) / 16 - 1) * Z,
				2 * X,
				Z / 16 - 0.003,
				woods[Math.floor(rand() * 4)],
				[-pi / 2, 0, 0],
				36,
				2
			);
	}
	function windowBay(x, y, width, h, count, bars, trim) {
		const z = -Z;
		box(x, y, z + 0.04, width + 0.2, h + 0.2, 0.08, trim);
		// Daylight behind the mullions. A pale, softly varied sill line hints at
		// distant foliage without introducing another photographic background.
		for (let i = 0; i < count; i++) {
			const w = width / count,
				u = x - width / 2 + (i + 0.5) * w;
			box(u, y, z + 0.096, w - 0.036, h, 0.026, shop ? '#e7f2ff' : '#fff7e2', undefined, 1);
			if (!shop) {
				for (let k = 0; k < 5; k++) {
					const hh = h * (0.12 + 0.09 * rand() + 0.065 * Math.sin(i * 2.7));
					box(
						u + ((k - 2) * (w - 0.04)) / 5,
						y + (hh - h) / 2,
						z + 0.112,
						(w - 0.038) / 5,
						hh,
						0.003,
						k % 2 ? '#c3d6af' : '#dae2b9',
						undefined,
						0.87
					);
				}
			}
			box(u - w / 2, y, z + 0.14, 0.042, h + 0.018, 0.069, trim);
		}
		for (const a of bars) box(x, y + h * a, z + 0.135, width, 0.037, 0.052, trim);
		box(x, y - h / 2 - 0.055, z + 0.158, width + 0.28, 0.068, 0.34, molding);
	}
	function drapes(x, w) {
		box(x, H - 0.116, -Z + 0.27, w + 0.72, 0.027, 0.027, dark);
		for (const side of [-1, 1])
			for (let j = 0; j < 11; j++) {
				const tint = j % 2 ? '#f7ecd9' : '#c8b79e';
				const u = x + side * (w * 0.5 - 0.24 + j * 0.057);
				box(
					u,
					H * 0.48,
					-Z + 0.3 + (j % 2) * 0.048,
					0.058,
					H - 0.22,
					0.056,
					tint,
					[0, 0, (j - 5) * 0.003],
					0.23
				);
			}
	}
	function print(x, y, z, w, h, color, reverse = false) {
		const sign = reverse ? -1 : 1;
		box(x, y, z, w, h, 0.043, dark);
		box(x, y, z + sign * 0.026, w - 0.04, h - 0.04, 0.012, '#f8edd6');
		box(x, y, z + sign * 0.035, w * 0.74, h * 0.76, 0.009, color);
		part(
			new CylinderGeometry(w * 0.21, w * 0.21, 0.014, 28),
			x - w * 0.085,
			y + h * 0.09,
			z + sign * 0.045,
			'#e1ac70',
			[pi / 2, 0, 0]
		);
		box(x, y - h * 0.19, z + sign * 0.058, w * 0.74, h * 0.2, 0.012, '#485245');
	}
	function leaves(x, y, z, s) {
		pot(x, y, z, 0.2 * s, 0.37 * s, '#ab856b');
		pot(x, y + 0.34 * s, z, 0.198 * s, 0.031 * s, '#352f27');
		for (let j = 0; j < 17; j++) {
			const a = j * 2.4,
				r = s * (0.11 + 0.18 * rand()),
				l = (0.38 + 0.35 * rand()) * s;
			const xx = x + r * Math.sin(a),
				zz = z + r * Math.cos(a);
			const v = y + 0.36 * s + l;
			const stem = new Vector3(xx - x, l, zz - z);
			const leaf = new SphereGeometry(1, 8, 6).scale(0.115 * s, 0.32 * s, 0.036 * s);
			const ang = [0.56 + rand() * 0.63, a, 0, 'YXZ'];
			part(leaf, xx, v, zz, ['#375a3c', '#678254', '#476b43', '#758950'][j % 4], ang);
			const stick = new CylinderGeometry(0.006 * s, 0.009 * s, stem.length(), 5);
			stick.applyQuaternion(
				new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), stem.normalize())
			);
			part(stick, (xx + x) / 2, (v + y + 0.36 * s) / 2, (zz + z) / 2, '#496344');
		}
	}
	function books(x, y, z, n) {
		for (let i = 0; i < n; i++) {
			const h = 0.2 + rand() * 0.11;
			box(
				x + i * 0.046,
				y + h * 0.5,
				z,
				0.042,
				h,
				0.17,
				['#e2cbab', '#394947', '#7f5041', '#c4ae8c', '#dbdcd1'][i % 5]
			);
		}
	}
	function cupboard(x, z, width, h, d) {
		box(x, h / 2, z, width, h, d, shop ? '#38464c' : '#654637');
		for (let i = 0; i < 3; i++) {
			const xx = x + (width * (i - 1)) / 3;
			box(
				xx,
				h / 2 + 0.033,
				z + d / 2,
				width / 3 - 0.01,
				h - 0.078,
				0.037,
				shop ? '#567073' : timber
			);
			box(xx, h - 0.12, z + d / 2 + 0.03, 0.18, 0.015, 0.023, dark);
		}
		box(x, h + 0.022, z, width + 0.04, 0.044, d + 0.048, shop ? timber : '#b18a69');
	}

	if (shop) {
		windowBay(-1.32, 2.13, 3.8, 1.63, 6, [0], '#414e51');
		for (const x of [-2.6, 0, 2.6]) {
			box(x, H - 0.15, 0, 0.115, 0.26, 2 * Z, '#5e6a71');
			for (const z of [-1.5, 1.5]) {
				box(x, H - 0.34, z, 0.22, 0.11, 1.8, '#576267');
				box(x, H - 0.4, z, 0.18, 0.018, 1.73, '#f3fbff', undefined, 1);
			}
		}
		cupboard(-1.51, -Z + 0.38, 3.4, 0.91, 0.72);
		for (const x of [1.32, 2.14]) {
			box(x, 1.12, -Z + 0.34, 0.81, 2.24, 0.655, '#435455');
			box(x, 1.14, -Z + 0.68, 0.77, 2.1, 0.035, '#5d6c6d');
			box(x - 0.21, 1.2, -Z + 0.71, 0.03, 0.35, 0.035, '#c7caca');
		}
		// Roller door, painted guides and narrow glazing along its upper edge.
		for (let i = 0; i < 11; i++) {
			box(-0.6, 0.14 + i * 0.28, Z - 0.053, 4.4, 0.268, 0.092, '#9b9f9e');
			if (i === 7)
				for (let k = 0; k < 5; k++)
					box(-2.2 + k * 0.8, 2.1, Z - 0.114, 0.64, 0.178, 0.018, '#dbe6e7', undefined, 1);
		}
		for (const x of [-2.83, 1.63]) box(x, 1.59, Z - 0.08, 0.09, 3.18, 0.16, dark);
		for (const side of [-1, 1]) {
			const x = side * (X - 0.37);
			box(x, 0.44, -0.64, 0.704, 0.88, 3.7, dark);
			box(x, 0.912, -0.64, 0.752, 0.064, 3.77, timber);
			for (let i = 0; i < 5; i++) {
				box(
					x - side * 0.366,
					0.47,
					-2.1 + i * 0.73,
					0.04,
					0.78,
					0.712,
					side === 1 ? '#70433a' : '#44545b'
				);
				box(x - side * 0.39, 0.79, -2.1 + i * 0.73, 0.042, 0.024, 0.33, '#b3b0a7');
			}
			box(side * (X - 0.12), 1.6, -0.64, 0.11, 1.05, 3.7, '#37444b');
			for (let j = 0; j < 12; j++) {
				const len = 0.21 + 0.023 * (j % 6);
				box(side * (X - 0.2), 1.92 - len * 0.5, -2.12 + j * 0.111, 0.026, len, 0.027, '#b7bcb8');
				box(side * (X - 0.2), 1.96, -2.12 + j * 0.111, 0.053, 0.136, 0.049, '#bb8146');
			}
			box(side * (X - 0.25), 2.31, -0.64, 0.5, 0.36, 3.7, '#495657');
			box(side * (X - 0.439), 2.112, -0.64, 0.049, 0.021, 3.5, warm, undefined, 1);
		}
		// The drawer trolley stands against the wall, away from the worktop.
		box(2.27, 0.49, -1.62, 1.05, 0.82, 0.59, '#633e33');
		for (let i = 0; i < 6; i++) {
			box(2.27, 0.22 + 0.113 * i, -1.315, 1, 0.102, 0.03, '#a24e3d');
			box(2.27, 0.25 + 0.113 * i, -1.288, 0.88, 0.013, 0.024, '#bfc4c1');
		}
		box(2.27, 0.93, -1.62, 1.11, 0.062, 0.64, timber);
		for (const x of [1.88, 2.66]) pot(x, 0, -1.46, 0.065, 0.132, dark, 1);
	} else {
		const w = lounge ? 2.45 : 2.05,
			win = lounge ? -1.42 : -1.19;
		windowBay(win, 1.43, w, 2.27, 3, [0.22], lounge ? '#ede7d4' : '#665c51');
		drapes(win, w);
		leaves(lounge ? -1.26 : -1.47, 0.02, -Z + 0.74, lounge ? 1.38 : 1.24);
		// Side window with a deep reveal facing the key light.
		box(-X + 0.08, 1.56, 0.54, 0.16, 1.91, 2.32, molding);
		box(-X + 0.17, 1.56, 0.54, 0.034, 1.76, 2.21, '#fffae7', undefined, 1);
		for (let i = -1; i <= 1; i++)
			box(-X + 0.229, 1.56, 0.54 + 0.549 * i, 0.075, 1.8, 0.046, timber);
		box(-X + 0.185, 0.626, 0.54, 0.36, 0.076, 2.42, timber);
		for (let i = 0; i < 2; i++)
			print(i * 0.91 - 1.6, 1.56, Z - 0.078, 0.75, 1.05, i ? '#cfa587' : '#789089', true);
		cupboard(-1.1, Z - 0.335, 2.28, 0.72, 0.56);
		leaves(-1.85, 0.768, Z - 0.34, 0.48);
		for (let i = 0; i < 2; i++) {
			const x = 1.1 + i * 0.81;
			box(x, 1.16, Z - 0.05, 0.8, 2.32, 0.08, timber);
			box(x, 1.16, Z - 0.094, 0.69, 2.2, 0.03, '#956f50');
			box(x - 0.29, 1.14, Z - 0.142, 0.034, 0.32, 0.045, '#c6a05c');
		}
		for (const x of [-1.6, 1.6])
			for (const z of [-1.28, 1.28]) {
				pot(x, H - 0.066, z, 0.082, 0.048, grey, 1);
				pot(x, H - 0.073, z, 0.071, 0.011, warm, 1);
			}
		if (lounge) {
			// Upholstered sofa, low arms, piped seat cushions and a textured wool rug.
			box(0.42, 0.014, -1.18, 3.8, 0.022, 2.88, '#b59872');
			for (let i = 0; i < 3; i++)
				box(
					0.42,
					0.027 + i * 0.001,
					-1.18,
					3.62 - 0.09 * i,
					0.002,
					2.71 - 0.09 * i,
					i % 2 ? '#b8996c' : '#d1ba98'
				);
			round(0.77, 0.277, -Z + 0.89, 2.85, 0.35, 1.05, 0.102, '#866149');
			round(0.77, 0.701, -Z + 0.48, 2.86, 0.75, 0.274, 0.115, '#b28b6b', [-0.118, 0, 0]);
			for (const side of [-1, 1]) {
				round(0.77 + side * 1.356, 0.55, -Z + 0.88, 0.226, 0.59, 1.04, 0.086, '#93795f');
				round(0.77 + side * 0.619, 0.478, -Z + 1.013, 1.224, 0.194, 0.82, 0.085, '#bda98f');
				round(
					0.77 + side * 0.619,
					0.819,
					-Z + 0.69,
					1.225,
					0.6,
					0.266,
					0.11,
					'#c2aa8d',
					[-0.216, 0, 0]
				);
				round(
					0.77 + side * 1.009,
					0.8,
					-Z + 1.01,
					0.56,
					0.594,
					0.232,
					0.115,
					side === 1 ? '#395d55' : '#f0d7b4',
					[-0.245, side * 0.18, side * 0.318]
				);
				for (const z of [0.54, 1.298])
					box(0.77 + side * 1.202, 0.11, -Z + z, 0.082, 0.22, 0.082, dark);
			}
			print(1.37, 1.94, -Z + 0.06, 1.4, 1.12, '#b77658');
			// A narrow console and a warm pool of light beside the sofa.
			cupboard(2.63, -Z + 0.652, 0.574, 0.5, 0.56);
			pot(2.632, 0.546, -Z + 0.653, 0.122, 0.37, timber);
			part(
				new CylinderGeometry(0.185, 0.286, 0.33, 24),
				2.632,
				1.025,
				-Z + 0.653,
				'#ffdf95',
				[],
				1
			);
			for (let i = 0; i < 5; i++) box(X - 0.23, 0.16 + 0.49 * i, -0.41, 0.462, 0.056, 3.2, timber);
			for (let j = 0; j < 3; j++)
				box(X - 0.24, 1.201, -1.99 + j * 1.57, 0.461, 2.402, 0.052, timber);
		} else {
			// Built-in oak shelves, backed by recessed plaster. Leave negative space.
			const mid = 1.642;
			cupboard(mid, -Z + 0.36, 2.083, 0.752, 0.642);
			box(mid, 1.68, -Z + 0.072, 2.05, 1.92, 0.109, '#907760');
			for (let i = 0; i < 4; i++) {
				const y = 1.244 + i * 0.443;
				box(mid, y, -Z + 0.243, 2.12, 0.044, 0.49, timber);
				// A wider, softer diffuser sits flush under the shelf. A thin
				// bright strip with a tiny gap strobes as the camera tilts.
				box(mid, y - 0.039, -Z + 0.345, 1.944, 0.034, 0.032, '#d7b783', undefined, 0.78);
			}
			for (const x of [mid - 1.027, mid + 0.15, mid + 1.027])
				box(x, 1.68, -Z + 0.232, 0.053, 1.911, 0.47, timber);
			books(0.755, 1.266, -Z + 0.33, 6);
			books(2.101, 0.796, -Z + 0.322, 8);
			books(1.298, 1.708, -Z + 0.32, 7);
			pot(2.129, 1.71, -Z + 0.3, 0.104, 0.254, '#dbc5a1', 1.22);
			leaves(1.309, 0.8, -Z + 0.351, 0.3);
			pot(1.385, 1.269, -Z + 0.3, 0.128, 0.145, '#324443');
			box(X - 0.023, 1.42, -0.22, 0.045, 2.84, 2.69, '#594536');
			for (let i = 0; i < 32; i++)
				box(X - 0.063, 1.426, -1.494 + i * 0.082, 0.089, 2.85, 0.051, '#ae8667');
			leaves(X - 0.63, 0, 1.52, 1.124);
		}
	}
	const windows = [];
	for (const t of [-0.68, 0, 0.68])
		for (const y of [0.5, 1.46]) {
			windows.push(new Vector3(-1.28 + t, y, -Z + 0.33));
			if (!shop) windows.push(new Vector3(-X + 0.31, y, 0.54 + t));
		}
	shade(points, indices, normals, colors, emission, windows);
	const doc = new Document(),
		buf = doc.createBuffer();
	const unlit = doc.createExtension(KHRMaterialsUnlit).setRequired(true);
	const mat = doc.createMaterial(name).setExtension('KHR_materials_unlit', unlit.createUnlit());
	const attr = (data, type) => doc.createAccessor().setBuffer(buf).setType(type).setArray(data);
	const primitive = doc
		.createPrimitive()
		.setMaterial(mat)
		.setIndices(attr(new Uint32Array(indices), 'SCALAR'))
		.setAttribute('POSITION', attr(new Float32Array(points), 'VEC3'))
		.setAttribute('COLOR_0', attr(new Float32Array(colors), 'VEC3'));
	const mesh = doc.createMesh(name).addPrimitive(primitive);
	doc.createScene(name).addChild(doc.createNode(name).setMesh(mesh));
	await doc.transform(weld(), draco({ quantizePosition: 15, quantizeColor: 10 }));
	const data = await io.writeBinary(doc);
	await writeFile(new URL(name + '.glb', output), data);
	console.log(name, indices.length / 3, 'triangles', data.length, 'bytes');
}
await build('study', 0.74, 2.91, 2.84, 2.88);
await build('living-room', 0.76, 3.31, 3.13, 2.91);
await build('workshop', 0.805, 3.81, 3.664, 3.445);
