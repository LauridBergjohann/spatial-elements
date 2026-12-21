import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { zipSync, unzipSync, strToU8 } from 'fflate';
import { examplesFrom } from './documentation-examples.mjs';

const site = resolve(import.meta.dirname, '../apps/website');
const file = join(site, 'src/routes/docs/getting-started/diy/+page.svelte');
const archive = join(site, 'static/documentation/gallery.zip');
const examples = examplesFrom(readFileSync(file, 'utf8'), file);
const files = {
	'GALLERY.md': strToU8(`# Form studies

Use Node.js 24 and npm. In an empty parent folder, run

\`\`\`sh
${examples[0].code}
\`\`\`

Merge the src and static folders into the new my-gallery project.
Replace the starter routes, then run npm run dev. Open /knot first.
At /, follow the Torus knot card back to the same detail page.

Source and licensing: https://github.com/LauridBergjohann/spatial-elements
`)
};
for (const item of examples) {
	if (item.filename) files[item.filename] = strToU8(item.code + '\n');
}
for (const name of ['studio.hdr', 'torus-knot-low.glb', 'torus-knot-high.glb', 'torus-knot.svg']) {
	// The website copy is only populated by the app build, after the first CI check.
	const bytes = readFileSync(resolve(import.meta.dirname, '../fixtures/demo-assets', name));
	files['static/' + name] = name.endsWith('.svg')
		? strToU8(bytes.toString().replaceAll('\r\n', '\n'))
		: bytes;
}
if (process.argv.includes('--write')) {
	writeFileSync(archive, zipSync(files, { mtime: new Date(2026, 0, 1) }));
} else {
	const saved = unzipSync(readFileSync(archive));
	if (
		Object.keys(saved).length !== Object.keys(files).length ||
		Object.entries(files).some(
			([name, bytes]) => !saved[name] || !Buffer.from(bytes).equals(saved[name])
		)
	) {
		throw Error('Tutorial download is stale. Run node scripts/tutorial.mjs --write');
	}
}
