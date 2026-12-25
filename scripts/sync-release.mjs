import { readFileSync, writeFileSync } from 'node:fs';
import { releaseTag } from './release-lib.mjs';

const read = path => readFileSync(path, 'utf8');
const manifest = path => JSON.parse(read(path));
const save = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + '\n');

const appPaths = ['apps/demo/package.json', 'apps/tests/package.json', 'apps/website/package.json'];
const apps = appPaths.map(manifest);
const versions = new Map();
for (const name of ['core', 'sveltekit']) {
  const path = 'packages/' + name + '/package.json';
  const pkg = manifest(path);
  const tag = releaseTag(pkg.version);
  if (pkg.publishConfig.tag !== tag) {
    pkg.publishConfig.tag = tag;
    save(path, pkg);
  }
  // Changesets owns the published Core range. Only the private apps pin
  // both exact workspace versions so local builds test the intended pair.
  versions.set(pkg.name, pkg.version);
  for (const app of apps) app.dependencies[pkg.name] = pkg.version;
}
appPaths.forEach((path, index) => save(path, apps[index]));

// Keep copyable commands and the starter archive on the actual adapter
// version, including when a Core-only release leaves the adapter unchanged.
for (const path of [
  'README.md', 'packages/core/README.md', 'packages/sveltekit/README.md',
  'apps/website/src/lib/GettingStarted.svelte',
  'apps/website/src/routes/docs/foundations/first-experience/+page.svelte',
  'apps/website/src/routes/docs/getting-started/diy/+page.svelte'
]) {
  const before = read(path);
  const after = before.replace(/(@spatial-elements\/(?:core|sveltekit))@\d+\.\d+\.\d+(?:-beta\.\d+)?/g,
    (_, name) => name + '@' + versions.get(name));
  if (before !== after) writeFileSync(path, after);
}
