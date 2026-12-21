// Render the responsive tour with the same seven native browser captures
// used for layout review. No external server or remote assets are needed.
import fs from 'node:fs';
import { chromium } from 'playwright';
import { screens } from './tours.mjs';

const tmp = '.artifacts/features-11',
	dir = tmp + '/desk';
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: process.env.FEATURE_BROWSER || 'chrome' });
try {
	const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
	const files = {
		'/three.module.js': 'node_modules/three/build/three.module.js',
		'/three.core.js': 'node_modules/three/build/three.core.js',
		'/rounded.js': 'node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js',
		'/grain.webp': 'apps/website/static/assets/showcase/hero/oak_veneer_03-diff.webp',
		...Object.fromEntries(
			screens.map(([key]) => ['/' + key + '.webp', tmp + '/device-' + key + '.webp'])
		)
	};
	await page.route('http://desk.test/**', (route) => {
		const path = new URL(route.request().url()).pathname;
		if (path === '/')
			return route.fulfill({
				contentType: 'text/html',
				body: '<script type="importmap">{"imports":{"three":"/three.module.js"}}</script><body style="margin:0"></body>'
			});
		return files[path] ? route.fulfill({ path: files[path] }) : route.abort();
	});
	await page.goto('http://desk.test/');
	await page.evaluate(async (screens) => {
		const T = await import('three'),
			{ RoundedBoxGeometry } = await import('/rounded.js');
		const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
		renderer.setSize(1600, 900);
		renderer.shadowMap.enabled = true;
		renderer.shadowMap.type = T.PCFShadowMap;
		const canvas = document.createElement('canvas');
		canvas.width = 1600;
		canvas.height = 900;
		document.body.appendChild(canvas);
		const ctx = canvas.getContext('2d');
		const scene = new T.Scene(),
			camera = new T.OrthographicCamera(-6.5, 6.5, 3.65625, -3.65625, 0.1, 65);
		const angle = 0.42;
		camera.position.set(0, 2 + Math.sin(angle) * 24, Math.cos(angle) * 24);
		camera.rotation.x = -angle;
		const loader = new T.TextureLoader();
		async function image(path) {
			const map = await loader.loadAsync(path);
			map.colorSpace = T.SRGBColorSpace;
			map.anisotropy = 8;
			return map;
		}
		const main = new T.DirectionalLight(0xfff8ec, 2.1);
		main.position.set(-5, 9, 2);
		main.castShadow = true;
		Object.assign(main.shadow.camera, {
			left: -10,
			right: 10,
			top: 9,
			bottom: -9,
			near: 0.1,
			far: 28
		});
		main.shadow.mapSize.set(2048, 2048);
		main.shadow.normalBias = 0.008;
		main.shadow.radius = 5;
		scene.add(main, new T.HemisphereLight(0xf0faff, 0xffead5, 1.8));
		const paint = (color, metalness = 0.1) =>
			new T.MeshStandardMaterial({ color, metalness, roughness: 0.36 });
		const black = paint(0x121b23),
			silver = paint(0xbbc5c8, 0.35),
			edge = paint(0x53626b, 0.25);
		function box(group, w, h, d, r, m, x, y, z) {
			const obj = new T.Mesh(
				r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
				m
			);
			obj.position.set(x, y, z);
			obj.castShadow = true;
			obj.receiveShadow = true;
			group.add(obj);
			return obj;
		}
		const wood = await image('/grain.webp');
		const table = box(
			scene,
			22,
			0.24,
			10.6,
			0.08,
			new T.MeshStandardMaterial({ map: wood, roughness: 0.56 }),
			0,
			-0.12,
			0.15
		);
		table.castShadow = false;
		const wall = document.createElement('canvas');
		wall.width = 1024;
		wall.height = 512;
		const wc = wall.getContext('2d');
		const wash = wc.createLinearGradient(180, 100, 820, 320);
		wash.addColorStop(0, '#e1efed');
		wash.addColorStop(1, '#78929b');
		wc.fillStyle = wash;
		wc.fillRect(0, 0, 1024, 512);
		wc.filter = 'blur(12px)';
		wc.fillStyle = 'rgba(255,255,255,.32)';
		wc.transform(1, 0, -0.55, 1, 80, 0);
		for (let i = 0; i < 4; i++) wc.fillRect(230 + i * 109, 0, 88, 512);
		const backdrop = new T.CanvasTexture(wall);
		backdrop.colorSpace = T.SRGBColorSpace;
		box(scene, 26, 18, 0.2, 0, new T.MeshBasicMaterial({ map: backdrop }), 0, 3, -5.4);
		const shadow = document.createElement('canvas');
		shadow.width = shadow.height = 256;
		const sc = shadow.getContext('2d'),
			g = sc.createRadialGradient(128, 128, 0, 128, 128, 128);
		g.addColorStop(0, 'rgba(0,0,0,.58)');
		g.addColorStop(0.6, 'rgba(0,0,0,.22)');
		g.addColorStop(1, 'rgba(0,0,0,0)');
		sc.fillStyle = g;
		sc.fillRect(0, 0, 256, 256);
		const shade = new T.CanvasTexture(shadow);
		const settings = [
			// display width, x, z, yaw
			[0.68, 0.95, 0.94, -0.09],
			[1.39, 2.39, 0.6, -0.13],
			[2.16, 4.55, 0.57, -0.22],
			[2.62, -4.54, 0.45, 0.19],
			[3.06, -1.29, 0.49, 0.07],
			[4.67, -3.03, -2.61, 0.12],
			[5.87, 2.64, -2.61, -0.1]
		];
		const devices = [];
		const smooth = (t) => {
			t = Math.min(1, Math.max(0, t));
			return t * t * (3 - 2 * t);
		};
		for (const [i, [key, label, pw, ph]] of screens.entries()) {
			const [w, x, z, yaw] = settings[i],
				h = (w * ph) / pw;
			const portable = i < 3,
				laptop = i === 3 || i === 4;
			const unit = new T.Group();
			scene.add(unit);
			const pad = portable ? 0.055 : 0.067;
			box(unit, w + pad * 2, h + pad * 2, 0.115, 0.055, silver, 0, 0, -0.026);
			box(unit, w + pad * 1.72, h + pad * 1.72, 0.076, 0.036, black, 0, 0, 0.013);
			const panel = new T.Mesh(
				new T.PlaneGeometry(w, h),
				new T.MeshBasicMaterial({ map: await image('/' + key + '.webp') })
			);
			panel.position.z = 0.052;
			unit.add(panel);
			const base = new T.Group();
			unit.add(base);
			base.position.y = -h / 2 - pad;
			const tilt = portable ? -0.26 : laptop ? -0.14 : 0;
			base.rotation.x = -tilt;
			if (laptop) {
				const depth = w * 0.56;
				box(base, w + 0.12, 0.083, depth, 0.036, silver, 0, -0.04, depth / 2);
				box(base, w * 0.37, 0.012, depth * 0.31, 0.005, edge, 0, 0.002, depth * 0.794);
				box(base, w * 0.36, 0.012, depth * 0.3, 0.005, silver, 0, 0.006, depth * 0.794);
				for (let row = 0; row < 5; row++)
					for (let col = 0; col < 14; col++) {
						box(
							base,
							w * 0.06,
							0.023,
							depth * 0.087,
							0,
							black,
							(col - 6.5) * w * 0.067,
							0.011,
							depth * (0.095 + row * 0.106)
						);
					}
			} else if (!portable) {
				box(base, 0.43, 1.67, 0.17, 0.04, silver, 0, -0.42, -0.19);
				box(base, 1.55, 0.09, 0.85, 0.042, silver, 0, -1.23, -0.14);
			} else {
				box(base, w * 0.53, 0.04, 0.47, 0.02, edge, 0, -0.018, -0.13);
			}
			const end = new T.Vector3(
				x,
				(h / 2 + pad) * Math.cos(tilt) + (portable ? 0.045 : laptop ? 0.09 : 1.28),
				z
			);
			const scale = Math.min(8.42 / (w + 0.16), (i >= 5 ? 4.12 : 5.24) / (h + 0.16));
			const contact = new T.Mesh(
				new T.PlaneGeometry(laptop ? w * 1.65 : portable ? w * 1.65 : 3.1, laptop ? 3.4 : 1.55),
				new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false })
			);
			contact.position.set(x, 0.004, z + (laptop ? 0.76 : 0));
			contact.rotation.x = -Math.PI / 2;
			scene.add(contact);
			devices.push({ unit, contact, label, key, scale, end, yaw, tilt });
		}
		window.draw = (n) => {
			const index = Math.min(6, Math.floor(n / 74));
			for (const [i, { unit, contact, end, yaw, tilt, scale }] of devices.entries()) {
				const age = n - 74 * i;
				contact.material.opacity = smooth((age - 62) / 11);
				unit.visible = age >= 0;
				if (!unit.visible) continue;
				const enter = smooth(age / 16),
					land = smooth((age - 45) / 28);
				const side = i % 2 === 0 ? -1 : 1;
				const near = new T.Vector3(
					side * 11 * (1 - enter) + (i === 1 ? -2.3 : 0),
					i >= 5 ? 0.57 : i >= 3 ? 0.45 : 0.06,
					10
				).applyQuaternion(camera.quaternion);
				near.y += 2;
				unit.position.copy(near).lerp(end, land);
				unit.position.y += Math.sin(Math.PI * land) * (i >= 5 ? 1.26 : 0.64);
				unit.rotation.set(
					(-angle + (i === 3 || i === 4 ? 0.18 : 0) + 0.12 * (1 - enter)) * (1 - land) +
						tilt * land,
					side * (0.48 * (1 - enter) + 0.025) * (1 - land) + yaw * land,
					0.06 * side * (1 - enter),
					'YXZ'
				);
				unit.scale.setScalar(1 + (scale - 1) * (1 - land));
			}
			renderer.render(scene, camera);
			ctx.drawImage(renderer.domElement, 0, 0);
			const age = n - 74 * index;
			const { key, label } = devices[index];
			if (n >= 518) return canvas.toDataURL('image/jpeg', 0.965).split(',')[1];
			ctx.globalAlpha = smooth(age / 9) * (1 - smooth((age - 48) / 19));
			ctx.font = '600 29px Arial';
			const text = key.toUpperCase() + '   /   ' + label;
			const w = Math.ceil(ctx.measureText(text).width) + 54;
			ctx.fillStyle = '#10232ef2';
			ctx.beginPath();
			ctx.roundRect(43, 38, w, 62, 15);
			ctx.fill();
			ctx.fillStyle = '#fff';
			ctx.fillText(text, 70, 79);
			ctx.globalAlpha = 1;
			return canvas.toDataURL('image/jpeg', 0.965).split(',')[1];
		};
	}, screens);
	const preview = process.argv.includes('--preview');
	const frames = preview
		? [24, 104, 171, 249, 324, 398, 474, 560]
		: Array.from({ length: 576 }, (_, n) => n);
	for (const n of frames) {
		const jpeg = await page.evaluate((n) => window.draw(n), n);
		fs.writeFileSync(dir + '/' + String(n).padStart(4, '0') + '.jpg', Buffer.from(jpeg, 'base64'));
		if (preview || n % 74 === 0) console.log(n);
	}
	if (!preview) fs.writeFileSync(dir + '/take.json', JSON.stringify({ frames: frames.length }));
} finally {
	await browser.close();
}
