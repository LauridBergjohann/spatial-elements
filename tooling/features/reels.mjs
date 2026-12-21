// Run from the repository root after capture.mjs --overview.
// The chapter timeline is also the single source of truth for website seeks.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
import { closeLoop } from './loop.mjs';

const tmp = '.artifacts/features-11',
	out = 'apps/website/static/assets/features';
const fps = 24,
	intro = 2 * fps;
const reels = {
	foundations: [
		['Continuous 3D scenes', 'journey', 26],
		['Responsive layouts', 'devices', 26],
		['Light and dark mode', 'lighting', 16],
		['Multiple inputs', 'inputs', 21],
		['Attention to detail', 'materials', 16]
	],
	'content-pages': [
		['Spatial Hero', 'hall', 21],
		['Product discovery', 'discovery', 16],
		['Spatial Carousel', 'carousel', 26],
		['Product cards', 'products', 26],
		['Scene cards', 'scenes', 26]
	],
	'detail-pages': [
		['Product overview', 'overview', 16],
		['Zoom and minimap', 'minimap', 11],
		['Guided features', 'guided', 16],
		['Interactive assembly', 'assembly', 16],
		['Inspection', 'inspection', 16]
	]
};
function duration(list) {
	return list.reduce((sum, [, , seconds]) => sum + seconds, 0);
}
const cues = Object.fromEntries(
	Object.entries(reels).map(([id, list]) => [
		id,
		list.map(([label], i) => ({ label, start: duration(list.slice(0, i)) }))
	])
);
fs.writeFileSync(
	'apps/website/src/lib/features/reels.json',
	JSON.stringify(cues, null, '\t') + '\n'
);
function run(name, args) {
	const exe =
		'.artifacts/features-03/node_modules/@' + name + '-installer/win32-x64/' + name + '.exe';
	const result = spawnSync(fs.existsSync(exe) ? exe : name, args, { encoding: 'utf8' });
	assert.equal(result.status, 0, result.stderr || String(result.error));
	return result.stdout;
}
const encode =
	process.env.FEATURE_NVENC === '1'
		? ['-c:v', 'h264_nvenc', '-preset', 'hq', '-cq', '21', '-b:v', '0']
		: ['-c:v', 'libx264', '-preset', 'veryfast', '-threads', '4', '-crf', '21'];
const take = (name) => JSON.parse(fs.readFileSync(tmp + '/' + name + '/take.json'));
const svg = (inside) =>
	Buffer.from(
		'<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" font-family="Arial">' +
			inside +
			'</svg>'
	);
const dark = '10232e';
async function title(dir, id, i, label) {
	const group = id.replaceAll('-', ' ').toUpperCase();
	const screen = svg(`
  <rect width="1600" height="900" fill="#${dark}"/>
  <g text-anchor="middle" font-weight="bold">
   <text x="800" y="376" fill="#73e0c3" font-size="32" letter-spacing="5">${group}   /   0${i + 1}</text>
   <text x="800" y="488" fill="white" font-size="86" letter-spacing="-2">${label}</text>
  </g>
  ${Array.from({ length: 5 }, (_, k) => '<rect x="' + (644 + k * 65) + '" y="559" width="52" height="6" rx="3" fill="' + (k === i ? '#73e0c3' : '#39525c') + '"/>').join('')}`);
	await sharp(screen)
		.png()
		.toFile(dir + '/title.png');
}

async function controls(film, body) {
	const items = [
		['gestures', 'Touchscreen'],
		['trackpad', 'Trackpad'],
		['wheel', 'Mouse + keyboard'],
		['controller', 'SpaceMouse']
	];
	// Bake one timeline so that only one gesture moves at any time. Each
	// completed tile becomes the background for the next demonstration.
	const dir = tmp + '/quadrants';
	fs.mkdirSync(dir, { recursive: true });
	let board = await sharp(svg('<rect width="1600" height="900" fill="#' + dark + '"/>'))
		.removeAlpha()
		.png()
		.toBuffer();
	const span = body / items.length;
	for (const [i, [key, label]] of items.entries()) {
		const { frames: count } = take(key);
		const left = 32 + (i % 2) * 800,
			top = Math.floor(i / 2) * 450;
		const caption = Buffer.from(
			`<svg xmlns="http://www.w3.org/2000/svg" width="736" height="36"><text x="0" y="30" fill="white" font-family="Arial" font-weight="bold" font-size="26">${label}</text></svg>`
		);
		const background = await sharp(board)
			.composite([{ input: caption, left, top }])
			.removeAlpha()
			.png()
			.toBuffer();
		const file = (n) => tmp + '/' + key + '/' + String(n).padStart(4, '0') + '.jpg';
		const meta = await sharp(file(0)).metadata();
		assert.equal(meta.width * 9, meta.height * 16);
		for (let n = 0; n < span; n++) {
			const source = Math.round((n * (count - 1)) / (span - 1));
			const tile = sharp(file(source)).resize(736, 414);
			const patch =
				n < 12
					? await tile
							.ensureAlpha(n / 12)
							.png()
							.toBuffer()
					: await tile.raw().toBuffer();
			const layer = { input: patch, left, top: top + 36 };
			if (n >= 12) layer.raw = { width: 736, height: 414, channels: 3 };
			const composite = sharp(background).composite([layer]);
			if (n === span - 1) board = await composite.clone().png().toBuffer();
			await composite
				.jpeg({ quality: 96, chromaSubsampling: '4:4:4' })
				.toFile(dir + '/' + String(i * span + n).padStart(4, '0') + '.jpg');
		}
	}
	fs.writeFileSync(dir + '/take.json', JSON.stringify({ frames: body }));
	return film('quadrants', body);
}

// The glass edge sits towards the right. Slow down as the divider
// travels across it and keep both camera passes on the same frame.
async function wipe(film, body) {
	const dir = tmp + '/wipe';
	fs.mkdirSync(dir, { recursive: true });
	const source = async (key, n) =>
		sharp(tmp + '/' + key + '/' + n + '.jpg')
			.raw()
			.toBuffer();
	const width = 1600,
		height = 900;
	for (let i = 0; i < body; i++) {
		const n = String(i).padStart(4, '0');
		const p = Math.min(1, Math.max(0, (i - 52) / (body - 104)));
		const x = Math.round(width * (1 - (1 - p) ** 1.85));
		const result = await source(x === width ? 'glass' : 'frosted', n);
		const items = [];
		if (x > 0 && x < width) {
			const glass = await source('glass', n);
			for (let y = 0; y < height; y++) {
				const offset = y * width * 3;
				glass.copy(result, offset, offset, offset + x * 3);
			}
			items.push(
				'<rect x="' +
					(x - 5) +
					'" width="10" height="900" fill="#122826" opacity=".55"/><rect x="' +
					(x - 2) +
					'" width="5" height="900" fill="#8affda"/>'
			);
		}
		for (const [label, cx, alpha] of [
			['Glass', 300, (x - 405) / 130],
			['Frosted', 1350, (1245 - x) / 130]
		]) {
			if (alpha > 0)
				items.push(
					`<g opacity="${Math.min(1, alpha)}"><rect x="${cx - 105}" y="685" width="210" height="74" rx="18" fill="#0c2027" stroke="#88ddc3" stroke-width="2"/><text x="${cx}" y="735" fill="white" text-anchor="middle" font-size="38" font-weight="bold">${label}</text></g>`
				);
		}
		await sharp(result, { raw: { width, height, channels: 3 } })
			.composite([{ input: svg(items.join('')) }])
			.jpeg({ quality: 97, chromaSubsampling: '4:4:4' })
			.toFile(dir + '/' + n + '.jpg');
	}
	fs.writeFileSync(dir + '/take.json', JSON.stringify({ frames: body }));
	return film('wipe', body);
}

// Each chapter is an independent edit. Keep the screen geometry intact and
// adjust only time. A short hold precedes and follows each interaction.
async function chapter(id, i, label, name, seconds) {
	const frames = seconds * fps,
		body = frames - intro;
	const dir = tmp + '/edit-' + name;
	fs.mkdirSync(dir, { recursive: true });
	console.log('Editing', name);
	await title(dir, id, i, label);
	const inputs = [],
		filters = [];
	let index = 0;
	function input(file, still = false) {
		inputs.push('-threads', '2', '-framerate', String(fps));
		if (still) inputs.push('-loop', '1');
		inputs.push('-i', file);
		return '[' + index++ + ':v]';
	}
	async function film(key, length) {
		const { frames: count } = take(key);
		const meta = await sharp(tmp + '/' + key + '/0000.jpg').metadata();
		assert.equal(meta.width * 9, meta.height * 16, key + ' must be captured in 16:9');
		return (
			input(tmp + '/' + key + '/%04d.jpg') +
			'trim=end_frame=' +
			count +
			',settb=1/24000,setpts=' +
			// Retain the scroll timing after the first 376 frames of orbit and hover.
			(key === 'hall'
				? `'1000*(N-min(N,376)*(1-(${length}-${count}+376)/376))'`
				: 'N*1000*' + length + '/' + count) +
			',fps=24,scale=1600:900:flags=lanczos,setsar=1,format=yuv420p,tpad=stop_mode=clone:stop=3,trim=end_frame=' +
			length
		);
	}
	let visual;
	if (name === 'lighting') {
		const first = take('light'),
			second = take('dark');
		for (let n = 216; n < 288; n++)
			assert.deepEqual(first.poses[n], second.poses[n], 'Camera mismatch at ' + n);
		filters.push(
			(await film('light', 192)) + ',tpad=stop_mode=clone:stop=144[base]',
			(await film('dark', 192)) + ',format=yuva420p,fade=in:0:48:alpha=1,setpts=PTS+144[after]'
		);
		visual = '[base][after]overlay=shortest=1';
	} else if (name === 'materials') {
		const first = take('frosted'),
			second = take('glass');
		assert.equal(first.frames, body);
		assert.equal(second.frames, body);
		assert.deepEqual(first.poses, second.poses);
		visual = await wipe(film, body);
	} else if (name === 'devices') {
		assert.equal(take('desk').frames, body);
		visual = await film('desk', body);
	} else if (name === 'inputs') {
		visual = await controls(film, body);
	} else {
		const count = take(name).frames;
		const length = Math.min(body, Math.max(count, 512));
		const pad = body - length;
		visual =
			(await film(name, length)) +
			',tpad=start_mode=clone:start=' +
			Math.floor(pad / 2) +
			':stop_mode=clone:stop=' +
			Math.ceil(pad / 2);
	}
	const heading = input(dir + '/title.png', true);
	filters.push(
		visual + ',format=yuv420p,setsar=1,tpad=start_mode=clone:start=' + intro + '[footage]',
		heading +
			'trim=end_frame=64,format=yuva420p,fade=in:0:9:color=0x' +
			dark +
			',fade=out:44:18:alpha=1[heading]',
		'[footage][heading]overlay=eof_action=pass,fade=out:' +
			(frames - 19) +
			':18:color=0x' +
			dark +
			',format=yuv420p'
	);
	run('ffmpeg', [
		'-v',
		'error',
		'-y',
		'-filter_complex_threads',
		'2',
		...inputs,
		'-filter_complex',
		filters.join(';'),
		'-frames:v',
		String(frames),
		'-an',
		...encode,
		'-bf',
		'0',
		'-g',
		'48',
		'-video_track_timescale',
		'24000',
		dir + '/clip.mp4'
	]);
	verifyLength(name, seconds);
	console.log('Ready', name, fs.statSync(dir + '/clip.mp4').size);
}

function verifyLength(name, seconds) {
	const encodedFrames = Number(
		run('ffprobe', [
			'-v',
			'error',
			'-show_entries',
			'stream=nb_frames',
			'-of',
			'csv=p=0',
			tmp + '/edit-' + name + '/clip.mp4'
		]).trim()
	);
	assert.equal(encodedFrames, seconds * fps, 'Rebuild ' + name + ' before assembling this tour');
}

async function assemble(id, list) {
	// Individual edits may come from separate recording sessions.
	for (const [, name, seconds] of list) verifyLength(name, seconds);
	const dir = tmp + '/reel-' + id;
	fs.mkdirSync(dir, { recursive: true });
	const parts = list.map(([, name]) => 'file ../edit-' + name + '/clip.mp4').join('\n');
	fs.writeFileSync(dir + '/list.txt', parts);
	run('ffmpeg', [
		'-v',
		'error',
		'-y',
		'-f',
		'concat',
		'-safe',
		'0',
		'-i',
		dir + '/list.txt',
		'-c',
		'copy',
		'-frames:v',
		String(duration(list) * fps - 1),
		dir + '/body.mp4'
	]);
	closeLoop(run, dir, id, duration(list) * fps - 1, fps);
	const dest = out + '/reel-' + id;
	run('ffmpeg', [
		'-v',
		'error',
		'-y',
		'-ss',
		'5',
		'-i',
		dir + '/take.mp4',
		'-frames:v',
		'1',
		dir + '/poster.png'
	]);
	await sharp(dir + '/poster.png')
		.webp({ quality: 91 })
		.toFile(dest + '.webp');
	fs.copyFileSync(dir + '/take.mp4', dest + '.mp4');
	console.log('Published locally', id, fs.statSync(dest + '.mp4').size);
}
const only = process.argv.slice(2);
for (const [id, list] of Object.entries(reels)) {
	for (const [i, [label, name, seconds]] of list.entries()) {
		if (!only.length || only.includes(name)) await chapter(id, i, label, name, seconds);
	}
	if (!only.length || only.includes(id)) await assemble(id, list);
}
