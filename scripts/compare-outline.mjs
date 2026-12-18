import sharp from 'sharp';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const out = '.artifacts/outline-e/';
const variants = ['B', 'D', 'E'];
const label = ['B', 'D', 'E'];
const get = (name) => JSON.parse(fs.readFileSync(out + name + '.json', 'utf8'));
const raw = (path) =>
	sharp(out + path + '.png')
		.removeAlpha()
		.raw()
		.toBuffer();
const trio = (path) => variants.map((v) => path + '-' + v);

// Distance to the 50% isocontour of the common visible silhouette.
// Interpolate its horizontal and vertical crossings before counting pixel centres.
function band({ width: w, height: h }, packed) {
	const mask = (i) => packed[i * 4 + 1] / 255;
	const distance = new Float64Array(w * h).fill(Infinity);
	function mark(x, y) {
		for (let yy = Math.max(0, Math.ceil(y - 5)); yy <= Math.min(h - 1, y + 5); yy++)
			for (let xx = Math.max(0, Math.ceil(x - 5)); xx <= Math.min(w - 1, x + 5); xx++) {
				const i = xx + yy * w;
				distance[i] = Math.min(distance[i], Math.hypot(xx - x, yy - y));
			}
	}
	for (let y = 0; y < h - 1; y++)
		for (let x = 0; x < w - 1; x++) {
			const i = x + y * w,
				c = mask(i);
			for (const [dx, dy] of [
				[1, 0],
				[0, 1]
			]) {
				const b = mask(i + dx + dy * w);
				if ((c - 0.5) * (b - 0.5) >= 0) continue;
				const t = (0.5 - c) / (b - c);
				mark(x + t * dx, y + t * dy);
			}
		}
	return distance.map((d, i) => Number(d >= 1.5 && d < 3.5 && packed[i * 4 + 2] < 255));
}

async function analyse(name, detail) {
	const names = trio(name);
	const records = names.map(get);
	const { box, viewport } = records[0];
	for (const r of records) {
		assert.deepEqual(r.box, box);
		assert.deepEqual(r.viewport, viewport);
		assert.deepEqual(r.scene, records[0].scene);
		assert.equal(r.dpr, 1);
		for (const k of ['motion', 'orbit', 'hovered', 'bufferWidth', 'bufferHeight'])
			assert.deepEqual(r.stats[k], records[0].stats[k]);
	}
	const rgb = await Promise.all(names.map(raw));
	const data = names.map((k) => fs.readFileSync(out + k + '.bin'));
	const ref = band(box, data[2]);
	const count = ref.reduce((a, b) => a + b, 0);
	const diff = Buffer.alloc(rgb[0].length);
	let elsewhere = 0,
		core = 0,
		shift = 0,
		peak = 0,
		nonzero = 0;
	const diffAt = (j) => Math.max(...[0, 1, 2].map((c) => Math.abs(rgb[0][j + c] - rgb[2][j + c])));
	for (let y = 0; y < viewport.height; y++)
		for (let x = 0; x < viewport.width; x++) {
			const pos = (y * viewport.width + x) * 3;
			const outside = x < box.x || y < box.y || x >= box.x + box.width || y >= box.y + box.height;
			const d = diffAt(pos);
			if (d && outside && y < records[0].stats.bufferHeight) elsewhere++;
			if (!outside) {
				const i = ((y - box.y) * box.width + x - box.x) * 4;
				if (data.some((buf) => buf[i + 1] !== data[0][i + 1] || buf[i + 2] !== data[0][i + 2]))
					shift++;
				if (data[0][i + 2] === 255 && d) core++;
				if (d) nonzero++;
				peak = Math.max(peak, d);
			}
			for (let c = pos; c < pos + 3; c++)
				diff[c] = Math.min(255, 4 * Math.abs(rgb[0][c] - rgb[2][c]));
		}
	const measures = data.map((buf, k) => {
		let active = 0,
			weights = [],
			roi = [],
			localActive = 0;
		ref.forEach((v, i) => {
			if (!v) return;
			const w = (buf[i * 4] / 255) * 35;
			weights.push(w);
			active += buf[i * 4 + 3];
			const x = box.x + (i % box.width),
				y = box.y + Math.floor(i / box.width);
			if (
				x >= detail.left &&
				x < detail.left + detail.width &&
				y >= detail.top &&
				y < detail.top + detail.height
			) {
				roi.push(w);
				localActive += buf[i * 4 + 3];
			}
		});
		const quantile = (values) => values.sort((a, b) => a - b)[Math.ceil(0.95 * values.length) - 1];
		return {
			variant: label[k],
			active: (100 * active) / count,
			p95: quantile(weights),
			max: records[k].max,
			roiActive: (100 * localActive) / roi.length,
			roiP95: quantile(roi)
		};
	});
	const r = { name, count, core, shift, elsewhere, peak, nonzero, measures };
	console.log(
		name,
		count,
		core,
		shift,
		elsewhere,
		peak,
		nonzero,
		measures.slice(1).map((s) => [s.active, s.p95, s.roiActive, s.roiP95].map((n) => n.toFixed(1)))
	);
	assert.equal(shift, 0, 'silhouettes differ');
	assert.equal(elsewhere, 0, 'scene outside the outline crop changed');
	assert.equal(core, 0, 'opaque accent changed');
	await sharp(diff, { raw: { ...viewport, channels: 3 } })
		.extract(detail)
		.resize(detail.width * 4, detail.height * 4, { kernel: 'nearest' })
		.png()
		.toFile(out + name + '-Differenz-x4.png');
	return r;
}
const crop = (left, top, width, height) => ({ left, top, width, height });
const areas = {
	Wera: {
		title: 'Wera Zyklop Speed',
		view: crop(698, 307, 512, 254),
		detail: crop(939, 455, 128, 56)
	},
	Wera2: {
		title: 'Wera Zyklop Speed · zweite Ansicht',
		view: crop(728, 290, 512, 254),
		detail: crop(979, 431, 128, 56)
	},
	Police: {
		title: 'Police Car Maxi',
		view: crop(469, 264, 512, 472),
		detail: crop(673, 555, 128, 64)
	},
	Industrial: {
		title: 'Industrial · Open Shelving Unit',
		view: crop(135, 148, 512, 422),
		detail: crop(417, 457, 128, 64)
	}
};
const save = async (name, { title, view, detail }, theme) => {
	const pad = 26,
		gap = 16,
		w = 3 * view.width + pad * 2 + gap * 2,
		h = 4 * detail.height;
	const y1 = 122,
		y2 = y1 + view.height + 48,
		y3 = y2 + h + 48,
		H = y3 + h + 88;
	const images = [];
	const text = (x, y, t, size = 17, fill = '#d5e0e4', weight = 500) =>
		'<text x="' +
		x +
		'" y="' +
		y +
		'" font-size="' +
		size +
		'" fill="' +
		fill +
		'" font-weight="' +
		weight +
		'">' +
		t +
		'</text>';
	let labels =
		text(pad, 46, title + '   /   ' + theme, 28, 'white', 700) +
		text(w - 237, 43, 'SPATIAL ELEMENTS', 18, '#8bd9c8', 600);
	for (const [i, n] of trio(name).entries()) {
		const x = pad + i * (view.width + gap);
		labels +=
			text(x, 92, label[i], 24, 'white', 700) +
			text(
				x + 58,
				91,
				['Ohne Kontrastzone', 'Referenz  ·  14,5 %', 'Innen 30 %  ·  außen 15 %'][i],
				17
			) +
			text(x + 418, 91, '1 : 1', 15, '#a4c0c8');
		labels +=
			text(x, y2 - 15, 'Detail   /   4×', 16) + text(x, y3 - 15, 'Mischgewicht   /   4×', 16);
		images.push({
			input: await sharp(out + n + '.png')
				.extract(view)
				.png()
				.toBuffer(),
			top: y1,
			left: x
		});
		for (const [j, suffix] of ['', '-Maske'].entries()) {
			const input = await sharp(out + n + suffix + '.png')
				.extract(detail)
				.resize(view.width, h, { kernel: 'nearest' })
				.png()
				.toBuffer();
			images.push({ input, left: x, top: j ? y3 : y2 });
		}
	}
	const l = H - 47;
	labels +=
		text(pad, l + 6, 'Effektive Beimischung', 17, '#ffffff', 600) +
		text(pad + 231, l + 6, '0 %', 16) +
		text(pad + 648, l + 6, '35 %', 16) +
		text(w - 490, l + 6, 'Feste Grauskala  ·  Detail ohne Interpolation', 17);
	const shell =
		'<svg xmlns="http://www.w3.org/2000/svg" width="' +
		w +
		'" height="' +
		H +
		'"><defs><linearGradient id="l"><stop stop-color="black"/><stop offset="100%" stop-color="white"/></linearGradient></defs><rect width="100%" height="100%" fill="#13252c"/><rect x="304" y="' +
		(l - 9) +
		'" width="350" height="19" fill="url(#l)"/><g font-family="Segoe UI, sans-serif">' +
		labels +
		'</g></svg>';
	await sharp(Buffer.from(shell))
		.composite(images)
		.png()
		.toFile(out + name + '-Vergleich.png');
};
const metrics = [];
for (const [key, area] of Object.entries(areas)) {
	for (const theme of ['Light', 'Dark']) {
		const name = key + '-' + theme;
		if (!fs.existsSync(out + name + '-E.json')) continue;
		const r = await analyse(name, area.detail);
		metrics.push({ ...r, ...area });
		await save(name, area, theme);
	}
}
fs.writeFileSync(out + 'Messwerte.json', JSON.stringify(metrics, null, 2));
// Sample the contact on both sides of the same lower silhouette, using
// only the B mask to choose samples. Measure actual post-composite PNGs.
async function contact() {
	const names = trio('Wera-Light');
	const { box, viewport } = get(names[0]);
	const rgb = await Promise.all(names.map(raw));
	const data = names.map((n) => fs.readFileSync(out + n + '.bin'));
	const index = (x, y) => 4 * ((y - box.y) * box.width + x - box.x);
	const pixel = (i, x, y) =>
		rgb[i].subarray((x + y * viewport.width) * 3, (x + y * viewport.width) * 3 + 3);
	const yOf = (buf) =>
		buf.reduce((a, v, i) => {
			const c = v / 255;
			return (
				a + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
			);
		}, 0);
	const rows = [];
	const core = Buffer.from('007b5e', 'hex');
	const y0 = yOf(core);
	const sample = (x, y) => {
		const k = index(x, y);
		const values = data.map((buf, i) => {
			const color = pixel(i, x, y);
			const v = yOf(color);
			return {
				variant: label[i],
				rgb: '#' + color.toString('hex'),
				weight: (35 * buf[k]) / 255,
				ratio: (Math.max(y0, v) + 0.05) / (Math.min(y0, v) + 0.05)
			};
		});
		return { x, y, inside: data[0][k + 1] >= 128, coverage: data[0][k + 2], values };
	};
	for (let x = 1020; x <= 1045; x++) {
		let y = box.y + box.height - 1;
		while (y > box.y && data[0][index(x, y) + 1] < 128) y--;
		const a = data[0][index(x, y) + 1],
			b = data[0][index(x, y + 1) + 1];
		const boundary = y + (a - 127.5) / (a - b);
		assert(
			[y - 1, y, y + 1].some(
				(row) => data[0][index(x, row) + 2] === 255 && pixel(0, x, row).equals(core)
			)
		);
		for (let row = y - 4; row <= y + 4; row++) {
			const d = Math.abs(row - boundary);
			if (d < 1.5 || d >= 3.5) continue;
			const r = sample(x, row);
			const [red, green] = pixel(0, x, row);
			if (r.inside && green <= red + 45) continue;
			rows.push(r);
		}
	}
	const stats = [true, false].map((inside) => {
		const selected = rows.filter((r) => r.inside === inside);
		return {
			inside,
			n: selected.length,
			values: label.map((variant, i) => {
				const mean = (k) => selected.reduce((a, r) => a + r.values[i][k], 0) / selected.length;
				return {
					variant,
					weight: mean('weight'),
					ratio: mean('ratio'),
					improved: selected.filter((r) => r.values[i].ratio > r.values[0].ratio).length
				};
			})
		};
	});
	const points = [
		[1045, 502],
		[1020, 496],
		[1020, 497],
		[1020, 501],
		[1020, 502]
	].map(([x, y]) => sample(x, y));
	fs.writeFileSync(out + 'Griff.json', JSON.stringify({ stats, points, rows }, null, 2));
	console.log(JSON.stringify(stats));
}
await contact();

for (const name of ['Wera', 'Wera2']) {
	if (
		!fs.existsSync(out + name + '-Light-B-Orbit-17.png') ||
		!fs.existsSync(out + name + '-Light-E-Orbit-17.png')
	)
		continue;
	const frames = [];
	for (const [j, key] of ['B', 'E'].entries())
		for (let i = 1; i <= 17; i++) {
			const path = out + name + '-Light-' + key + '-Orbit-' + i + '.png';
			const part =
				name === 'Wera'
					? { left: 237, top: 136, width: 225, height: 86 }
					: { left: 260, top: 102, width: 225, height: 86 };
			const input = await sharp(path).extract(part).png().toBuffer();
			frames.push({ input, top: 56 + (i - 1) * 90, left: j * 234 + 52 });
		}
	const lines = Array.from(
		{ length: 17 },
		(_, i) => '<text x="12" y="' + (108 + 90 * i) + '">' + (i + 1) + '</text>'
	).join('');
	const svg =
		'<svg xmlns="http://www.w3.org/2000/svg" width="524" height="1590"><rect width="100%" height="100%" fill="#13252c"/><g fill="#e1f3f4" font-family="Segoe UI" font-size="16"><text x="52" y="34">B · ' +
		name +
		'</text><text x="286" y="34">E · ' +
		name +
		'</text>' +
		lines +
		'</g></svg>';
	await sharp(Buffer.from(svg))
		.composite(frames)
		.png()
		.toFile(out + name + '-Bewegung.png');
}
