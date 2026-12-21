import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, join, sep } from 'node:path';
import { compile } from 'svelte/compiler';
import { examplesFrom } from './documentation-examples.mjs';
const root = resolve(import.meta.dirname, '..');
const walk = (dir) =>
	readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
		entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]
	);
const routes = join(root, 'apps/website/src/routes');
let count = 0;
for (const file of walk(routes).filter((file) => file.endsWith('+page.svelte'))) {
	const source = readFileSync(file, 'utf8');
	for (const example of examplesFrom(source, file)) {
		if (example.language === 'svelte') compile(example.code, { generate: false, filename: file });
		count++;
	}
}
const build = join(root, 'apps/website/build');
if (existsSync(build)) {
	let links = 0;
	const targetHtml = new Map();
	for (const file of walk(build).filter(
		(file) => file.endsWith('.html') && !file.endsWith('404.html')
	)) {
		const html = readFileSync(file, 'utf8');
		if (file.startsWith(join(build, 'docs') + sep)) {
			const ids = new Set();
			for (const [, id] of html.matchAll(/<[a-zA-Z][^>]*?\sid="([^"]+)"/g)) {
				if (ids.has(id)) throw Error(`Duplicate anchor #${id} in ${file}`);
				ids.add(id);
			}
		}
		for (const match of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
			const href = match[1].replaceAll('&amp;', '&');
			if (/^(https?:|mailto:|tel:)/.test(href)) continue;
			const url = new URL(
				href,
				'https://docs.test/' +
					file
						.slice(build.length + 1)
						.replaceAll('\\', '/')
						.replace(/index\.html$/, '')
			);
			let target = join(build, decodeURIComponent(url.pathname));
			if (url.pathname.endsWith('/')) target = join(target, 'index.html');
			else if (!existsSync(target)) target = join(target, 'index.html');
			if (!existsSync(target)) throw Error(`Broken link ${href} in ${file}`);
			if (url.hash && target.endsWith('.html')) {
				const contents = targetHtml.get(target) ?? readFileSync(target, 'utf8');
				targetHtml.set(target, contents);
				const anchor = decodeURIComponent(url.hash.slice(1));
				// Redirect documents do not contain the destination's anchors.
				if (!contents.includes('http-equiv="refresh"') &&
					!contents.includes(`id="${anchor}"`)) {
					throw Error(`Broken anchor ${href} in ${file}`);
				}
			}
			links++;
		}
	}
	console.log(`Checked ${links} built internal links.`);
}
console.log(`Checked ${count} documentation examples; Svelte snippets compile.`);
