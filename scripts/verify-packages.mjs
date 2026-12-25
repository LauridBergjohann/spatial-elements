import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, realpathSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { waitForRegistryVersion } from './registry-visibility.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const directory = join(root, '.artifacts', 'packages');mkdirSync(directory, {recursive:true});
const npmCli = process.env.npm_execpath;assert(npmCli, 'Use npm run verify:packages');
const npm = (args, cwd=root) => execFileSync(process.execPath,[npmCli,...args],{cwd,encoding:'utf8',maxBuffer:20*1024*1024});
const tarballs = {};
const published = process.argv.includes('--published');
for(const name of ['core','sveltekit']) {
 const pkgDir=join(root,'packages',name),pkg=JSON.parse(readFileSync(join(pkgDir,'package.json'),'utf8'));
 if (published) {
  await waitForRegistryVersion(pkg);
  tarballs[pkg.name]=pkg.version;
  continue;
 }
 assert.notEqual(pkg.private,true);assert.equal(pkg.publishConfig.access,'public');assert.equal(pkg.license,'MPL-2.0');
 const [packed]=JSON.parse(npm(['pack','--ignore-scripts','--json','--pack-destination',directory],pkgDir));
 const files=packed.files.map(file=>file.path);
 for(const file of files) {
  assert(!/Product[A-Z]|product[A-Z]|product-detail/.test(file),'Outdated artifact name: '+file);
  assert(/^(dist\/|package\.json$|README\.md$|LICENSE$|logo\.svg$)/.test(file),'Unexpected packed file: '+file);
  assert(!/\.(spec|test|e2e)\.|generated\/|\.(glb|hdr|png)$/.test(file),'Fixture in runtime package: '+file);
 }
 for(const required of ['dist/index.js','dist/index.d.ts','LICENSE','README.md','logo.svg'])assert(files.includes(required),'Missing '+required);
 assert.equal(readFileSync(join(pkgDir,'logo.svg'),'utf8'),readFileSync(join(root,'apps/website/static/spatial-elements-logo.svg'),'utf8'));
 assert.equal(readFileSync(join(pkgDir,'LICENSE'),'utf8'),readFileSync(join(root,'LICENSE'),'utf8'));
 for(const value of Object.values(pkg.exports['.']))assert(files.includes(value.slice(2)),'Missing exported file '+value);
 tarballs[pkg.name]='file:'+join(directory,packed.filename).replaceAll('\\','/');console.log(pkg.name+': '+files.length+' allowlisted files');
}
// Outside the repository: no parent node_modules or workspace aliases can mask a missing dependency.
const consumer=mkdtempSync(join(tmpdir(),'spatial-elements-consumer-'));
cpSync(join(root,'apps/demo/src'),join(consumer,'src'),{recursive:true});
cpSync(join(root,'apps/demo/static'),join(consumer,'static'),{recursive:true});
cpSync(join(root,'fixtures/demo-assets'),join(consumer,'static/assets/demo'),{recursive:true});
for(const file of ['vite.config.ts','tsconfig.json'])cpSync(join(root,'apps/demo',file),join(consumer,file));
const workspace=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
const dependencies={...tarballs};
dependencies['@lucide/svelte']=JSON.parse(readFileSync(join(root,'apps/tests/package.json'),'utf8')).devDependencies['@lucide/svelte'];
for(const name of ['@sveltejs/kit','@sveltejs/package','@sveltejs/vite-plugin-svelte','@sveltejs/adapter-auto','svelte','svelte-check','vite','typescript','@types/three','@types/node'])dependencies[name]=workspace.devDependencies[name];
writeFileSync(join(consumer,'package.json'),JSON.stringify({name:'spatial-elements-consumer-check',private:true,type:'module',imports: { '#lib': './src/lib/index.ts', '#lib/*': './src/lib/*' },scripts:{check:'svelte-kit sync && svelte-check --tsconfig ./tsconfig.json',build:'vite build'},dependencies},null,2));
console.log('Installing independent consumer: '+consumer);
console.log(npm(['install','--no-audit','--no-fund'],consumer));
assert(!dependencies.three, 'Consumer must exercise automatic peer installation');
assert(JSON.parse(readFileSync(join(consumer,'node_modules/three/package.json'),'utf8')).version.startsWith('0.187.'), 'Compatible Three.js peer was not installed');
for(const name of ['core','sveltekit'])assert(realpathSync(join(consumer,'node_modules/@spatial-elements',name)).startsWith(resolve(consumer)),'Workspace link escaped isolation');
// An incompatible adapter pin can silently install a second copy of the
// runtime. Resolve Core independently from both sides of the public API.
const fromApp = createRequire(join(consumer, 'package.json'));
const fromAdapter = createRequire(fromApp.resolve('@spatial-elements/sveltekit'));
assert.equal(fromAdapter.resolve('@spatial-elements/core'), fromApp.resolve('@spatial-elements/core'),
  'The application and SvelteKit adapter must share one Core installation');
for (const name of ['core', 'sveltekit']) {
  const installed = JSON.parse(readFileSync(join(consumer, 'node_modules/@spatial-elements', name, 'package.json'), 'utf8'));
  const expected = JSON.parse(readFileSync(join(root, 'packages', name, 'package.json'), 'utf8'));
  assert.equal(installed.version, expected.version, 'Unexpected installed version of ' + installed.name);
}
writeFileSync(join(consumer,'check.mjs'),"import { StageExperience, SpatialElementAssetManager } from '@spatial-elements/core';\nif(typeof StageExperience !== 'function' || typeof SpatialElementAssetManager !== 'function') throw Error('Missing runtime exports');\nconsole.log('Core imports without a DOM/GPU');\n");
console.log(execFileSync(process.execPath,['check.mjs'],{cwd:consumer,encoding:'utf8'}));
for(const script of ['check','build']) {
 try {const output=npm(['run',script],consumer);writeFileSync(join(directory,'consumer-'+script+'.log'),output);console.log('Packed consumer '+script+' passed');}
 catch(error){console.error(error.stdout?.toString());throw error;}
}
writeFileSync(join(directory,published?'published-consumer.json':'consumer.json'),JSON.stringify({path:consumer,published,versions:tarballs,verifiedAt:new Date().toISOString()},null,2));
console.log('Verified tarball installation, declarations, Svelte SSR and production build');
