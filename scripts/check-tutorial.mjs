// Exercise the published recipe outside the monorepo. The candidate run uses
// the two exact tarballs produced by verify:packages before npm publication.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, mkdirSync, writeFileSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { examplesFrom } from './documentation-examples.mjs';

const root = resolve(import.meta.dirname, '..');
const site = join(root, 'apps/website');
const file = join(site, 'src/routes/docs/getting-started/diy/+page.svelte');
const snippets = examplesFrom(readFileSync(file, 'utf8'), file);
const [create, cd, install] = snippets[0].code.split('\n');
assert.match(create, /^npx sv create my-gallery /);
assert.equal(cd, 'cd my-gallery');
assert.match(install, /^npm install @spatial-elements\/sveltekit@/);
const npmCli = process.env.npm_execpath;
assert(npmCli, 'Run via npm run check:tutorial');
const parent = mkdtempSync(join(tmpdir(), 'spatial-tutorial-'));
const project = join(parent, 'my-gallery');
const npm = (cwd, ...args) =>
	execFileSync(process.execPath, [npmCli, ...args], {
		cwd,
		stdio: 'inherit',
		env: { ...process.env, npm_config_yes: 'true' }
	});
console.log('Tutorial project', project);
npm(parent, 'exec', '--', ...create.split(' ').slice(1));
const deps = install.split(' ').slice(2);
if (process.argv.includes('--candidate')) {
	const { versions, published } = JSON.parse(
		readFileSync(join(root, '.artifacts/packages/consumer.json'), 'utf8')
	);
	assert.equal(published, false);
	const tarballs = ['sveltekit', 'core'].map((pkg) => {
		const tarball = versions['@spatial-elements/' + pkg];
		assert.match(tarball, /^file:.*\.tgz$/);
		return tarball;
	});
	deps.splice(0, 1, ...tarballs);
}
npm(project, 'install', ...deps);
assert(
	realpathSync(join(project, 'node_modules/@spatial-elements/sveltekit')).startsWith(
		realpathSync(project) + sep
	)
);
const assets = ['studio.hdr', 'torus-knot-low.glb', 'torus-knot-high.glb', 'torus-knot.svg'];
for (const name of assets) {
	writeFileSync(
		join(project, 'static', name),
		readFileSync(join(root, 'fixtures/demo-assets', name))
	);
}
for (const { filename, code } of snippets) {
	if (!filename) continue;
	const target = resolve(project, filename);
	assert(target.startsWith(join(project, 'src') + sep));
	mkdirSync(join(target, '..'), { recursive: true });
	writeFileSync(target, code + '\n');
}
npm(project, 'run', 'check');
npm(project, 'run', 'build');
// Load the local preview with the project's own Vite and SvelteKit versions.
writeFileSync(
	join(project, 'verify.mjs'),
	`import {preview} from 'vite';
import assert from 'node:assert/strict';
const server=await preview({preview:{host:'127.0.0.1',port:0}});
try {
 const base=server.resolvedUrls.local[0];
 const get=async path=>{
   const response=await fetch(new URL(path,base));
   assert.equal(response.status,200,path);
   return response;
 };
 const gallery=await (await get('/')).text();
 const card=[...gallery.matchAll(/<a [^>]*href="([^"]+)"/g)].map(m=>new URL(m[1],base)).find(url=>url.href===new URL('/knot',base).href);
 assert(card && gallery.includes('Torus knot'),'Missing card link');
 const page=await (await get(card)).text();
 assert(page.includes('Follow the curve') && page.includes('href="/"'),'Missing detail content');
 for(const file of ${JSON.stringify(assets)}){
   const response=await get(file);
   assert(!response.headers.get('content-type')?.includes('text/html'),file);
   assert((await response.arrayBuffer()).byteLength>0,file);
 }
}finally{await server.close()}
`
);
execFileSync(process.execPath, ['verify.mjs'], { cwd: project, stdio: 'inherit' });
rmSync(parent, { recursive: true });
console.log(
	'Tutorial passed in a fresh SvelteKit project. Both routes and all four assets responded.'
);
