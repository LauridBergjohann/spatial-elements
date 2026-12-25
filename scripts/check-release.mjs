import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import semver from 'semver';
import { releaseTag } from './release-lib.mjs';

const file = path => new URL('../' + path, import.meta.url);
const read = path => JSON.parse(readFileSync(file(path), 'utf8'));
const pre = existsSync(file('.changeset/pre.json')) ? read('.changeset/pre.json') : undefined;
const pending = readdirSync(file('.changeset/')).filter(name =>
  name.endsWith('.md') && name !== 'README.md' && !pre?.changesets?.includes(name.slice(0, -3)));
assert.equal(pending.length, 0, 'Run npm run release:version and commit the result in this PR: ' + pending.join(', '));

const lock = read('package-lock.json').packages;
const core = read('packages/core/package.json');
const adapter = read('packages/sveltekit/package.json');
const range = adapter.dependencies[core.name];
assert.equal(lock['packages/sveltekit'].dependencies[core.name], range, 'Stale Core range in lockfile');
assert.match(range, /^\^\d+\.\d+\.\d+(?:-beta\.\d+)?$/, 'Use a caret range with an explicit minimum Core version');
assert(semver.satisfies(core.version, range), 'SvelteKit requires Core ' + range + ', workspace has ' + core.version);

assert.equal(read('package.json').private, true);
for (const directory of ['apps/demo', 'apps/tests', 'apps/website']) {
  const app = read(directory + '/package.json');
  assert.equal(app.private, true);
  for (const { name, version } of [core, adapter]) {
    assert.equal(app.dependencies[name], version, directory + ' has a stale ' + name + ' pin');
    assert.equal(lock[directory].dependencies[name], version, directory + ' has a stale lockfile pin for ' + name);
  }
}
for (const pkg of [core, adapter]) {
  const directory = pkg.repository.directory;
  const tag = releaseTag(pkg.version);
  assert.equal(lock[directory]?.version, pkg.version, 'Stale package-lock version for ' + pkg.name);
  assert.notEqual(pkg.private, true);
  assert.equal(pkg.publishConfig.access, 'public');
  assert.equal(pkg.publishConfig.tag, tag);
  assert(readFileSync(file(directory + '/CHANGELOG.md'), 'utf8').split(/\r?\n/).includes('## ' + pkg.version));
  assert.equal(pkg.publishConfig.registry, 'https://registry.npmjs.org/');
  assert.equal(pkg.license, 'MPL-2.0');
  for (const version of Object.values(pkg.dependencies ?? {}))
    assert(!/^(file:|link:|workspace:)/.test(version), 'Local dependency in published package');
  console.log('Release metadata verified: ' + pkg.name + '@' + pkg.version + ' (' + tag + ')');
}
