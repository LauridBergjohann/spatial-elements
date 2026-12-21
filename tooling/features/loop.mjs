import sharp from 'sharp';
import fs from 'node:fs';
import assert from 'node:assert/strict';

// Skip the entry damping, not the return gesture. These takes start with
// a stationary pointer while the scene settles under it.
const settle = {
	hover: 16,
	'room-flight': 16,
	scenes: 16,
	scan: 16,
	'compact-header': 16,
	'guided-features': 13,
	cards: 12
};

// A walkthrough can end in a different step, scroll position or selection.
// Dissolve back during the final hold. For cyclic gestures keep the motion.
const returnFrames = {
	'rail-switch': 10,
	'watch-map': 12,
	docking: 8,
	properties: 15,
	'linked-inventory': 17,
	'part-outlines': 16,
	'build-return': 24,
	'guided-build': 18,
	fullscreen: 20,
	'compact-header': 14,
	scenes: 12,
	scan: 12,
	cards: 10,
	'guided-features': 10
};

// The recorder marks each change of page or zoom level in both directions.
// Render the marker into the movie so it also travels to native fullscreen.
async function journeyLabels(dir, cuts) {
	const labels = [
		'Showcase overview',
		'Workbench category',
		'Product details',
		'Component close-up'
	];
	const inputs = [],
		filters = [];
	const levels = [0, 1, 2, 3, 2, 1, 0];
	assert.equal(cuts.length, levels.length - 1);
	for (const [i, label] of labels.entries()) {
		const file = dir + '/level-' + i + '.png';
		await sharp(
			Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="618" height="100">
   <rect x="1" y="1" width="616" height="98" rx="26" fill="#0b1c25" fill-opacity="0.94" stroke="#ffffff" stroke-opacity=".4" stroke-width="2"/>
   <g font-family="Arial" font-weight="bold" font-size="41" fill="white">
    <text x="70" y="64" text-anchor="middle" fill="#7af3ce">${i + 1}/4</text>
    <path d="M136 25V75" stroke="#ffffff" stroke-opacity=".42" stroke-width="2"/>
    <text x="164" y="64">${label}</text>
   </g>
  </svg>`)
		)
			.png()
			.toFile(file);
		inputs.push('-framerate', '30', '-i', file);
		const ranges = levels.flatMap((level, j) =>
			level === i ? [`between(n,${cuts[j - 1] ?? 0},${(cuts[j] ?? 1e6) - 1})`] : []
		);
		filters.push(
			`[v${i}][${i + 1}:v]overlay=(W-w)/2:H-h-46:enable='${ranges.join('+')}'[v${i + 1}]`
		);
	}
	return { inputs, filter: filters.join(';') };
}
export async function encodeLoop(run, dir, id, n, cuts = []) {
	const first = settle[id] ?? 0;
	const length = n - first;
	const fade = returnFrames[id] ?? 0;
	const count = length + fade;
	const base = `[0:v]trim=end_frame=${length},format=yuv420p`;
	const labels = id === 'journey' ? await journeyLabels(dir, cuts) : null;
	const filter = fade
		? [
				base + ',split[clip][head]',
				`[clip]tpad=stop_mode=clone:stop=${fade}[held]`,
				`[head]trim=end_frame=1,loop=loop=${count}:size=1:start=0,setpts=N/(30*TB),format=yuva420p,fade=in:${length - 1}:${fade}:alpha=1[return]`,
				'[held][return]overlay=shortest=1'
			].join(';')
		: labels
			? base + '[v0];' + labels.filter + ';[v4]null'
			: base;
	const args = ['-loglevel', 'error', '-y'];
	run('ffmpeg', [
		...args,
		'-framerate',
		'30',
		'-start_number',
		String(first),
		'-i',
		dir + '/%04d.jpg',
		...(labels?.inputs ?? []),
		'-filter_complex',
		filter,
		'-frames:v',
		String(count),
		'-an',
		'-vcodec',
		'libx264',
		'-threads',
		'4',
		'-preset',
		'fast',
		'-crf',
		id === 'journey' ? '23' : '20',
		'-pix_fmt',
		'yuv420p',
		dir + '/body.mp4'
	]);
	return closeLoop(run, dir, id, count);
}

export function closeLoop(run, dir, id, count, fps = 30) {
	const args = ['-loglevel', 'error', '-y'];
	// Reuse the opening keyframe verbatim. Encoding it a second time as
	// an inter frame would give a slightly different image at the seam.
	run('ffmpeg', [
		...args,
		'-i',
		dir + '/body.mp4',
		'-frames:v',
		'1',
		'-c',
		'copy',
		dir + '/head.mp4'
	]);
	fs.writeFileSync(
		dir + '/loop.txt',
		`file body.mp4\nduration ${(count / fps).toFixed(6)}\nfile head.mp4\n`
	);
	run('ffmpeg', [
		...args,
		'-f',
		'concat',
		'-i',
		dir + '/loop.txt',
		'-c',
		'copy',
		'-movflags',
		'+faststart',
		dir + '/take.mp4'
	]);
	const hashes = run('ffmpeg', [
		...args,
		'-i',
		dir + '/take.mp4',
		'-vf',
		`select='eq(n,0)+eq(n,${count})'`,
		'-vsync',
		'0',
		'-f',
		'framemd5',
		'-'
	])
		.trim()
		.split('\n')
		.filter((line) => !line.startsWith('#'))
		.map((line) => line.split(',').pop().trim());
	assert.equal(hashes.length, 2, id);
	assert.equal(hashes[0], hashes[1], id);
	return count + 1;
}
