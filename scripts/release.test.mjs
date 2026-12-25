import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { missingPackages, releaseTag } from './release-lib.mjs';
import { waitForRegistryVersion } from './registry-visibility.mjs';
const packages = [{ name: '@spatial-elements/core', version: '0.1.0-beta.2' }, { name: '@spatial-elements/sveltekit', version: '0.1.0-beta.2' }];

function registryClock(fetchVersion) {
  let time = 0;
  const messages = [];
  return { fetchVersion: (...args) => fetchVersion(time, ...args), now: () => time,
    sleep: async ms => { time += ms; }, log: message => messages.push(message), messages };
}

test('registry verification tolerates visibility delayed beyond five minutes', async () => {
  const clock = registryClock(async (time, url) => {
    assert.equal(url, 'https://registry.npmjs.org/%40spatial-elements%2Fcore/0.1.0-beta.2');
    return time < 375000 ? { status: 404 } : { ok: true, json: async () => ({ version: packages[0].version }) };
  });
  await waitForRegistryVersion(packages[0], clock);
  assert.equal(clock.now(), 375000);
  assert.match(clock.messages[0], /Waiting for registry/);
  assert.match(clock.messages.at(-1), /Registry available/);
});

test('registry verification stops after fifteen minutes with retry guidance', async () => {
  const clock = registryClock(async () => ({ status: 404 }));
  await assert.rejects(waitForRegistryVersion(packages[0], clock), /timed out after 900s.*rerun Release/);
  assert.equal(clock.now(), 900000);
});

test('temporary registry and network failures retry without hiding invalid metadata or authorization errors', async () => {
  const results = [new TypeError('offline'), new DOMException('timeout', 'TimeoutError'),
    ...[429, 500, 502, 503, 504].map(status => ({ status })),
    { ok: true, json: async () => ({ version: packages[0].version }) }];
  await waitForRegistryVersion(packages[0], registryClock(async () => {
    const result = results.shift();
    if (result instanceof Error) throw result;
    return result;
  }));
  for (const status of [400, 401, 403]) {
    const clock = registryClock(async () => ({ status }));
    await assert.rejects(waitForRegistryVersion(packages[0], clock), /Registry verification failed/);
    assert.equal(clock.now(), 0);
  }
  await assert.rejects(waitForRegistryVersion(packages[0], registryClock(async () =>
    ({ ok: true, json: async () => ({ version: 'wrong' }) }))), /Unexpected registry version/);
});
test('beta defaults to beta; stable versions target latest', () => {
  assert.equal(releaseTag('0.1.0-beta.0'), 'beta');
  assert.equal(releaseTag('1.2.3'), 'latest');
  for (const v of ['1.0.0-rc.1', '01.0.0', '1.0.0;exit', 'beta']) assert.throws(() => releaseTag(v));
});

test('reviewed beta promotion targets latest without affecting subsequent betas', () => {
  assert.equal(releaseTag('1.0.0-beta.3'), 'latest');
  assert.equal(releaseTag('1.0.0-beta.4'), 'latest');
  assert.equal(releaseTag('1.0.0-beta.5'), 'latest');
  assert.equal(releaseTag('1.0.0-beta.6'), 'latest');
  assert.equal(releaseTag('1.0.0-beta.7'), 'latest');
  assert.equal(releaseTag('1.0.0-beta.8'), 'latest');
  assert.equal(releaseTag('1.0.0-beta.9'), 'beta');
});
test('new packages preserve dependency-first upload order', async () => {
  assert.deepEqual(await missingPackages(packages, async () => ({status:404})), packages);
});
test('documentation merges with published versions are no-ops', async () => {
  assert.deepEqual(await missingPackages(packages, async () => ({status:200,body:{versions:{'0.1.0-beta.2':{}}}})), []);
});
test('retry after core succeeded publishes only the adapter', async () => {
  assert.deepEqual(await missingPackages(packages, async name => ({status:200,body:{versions:name.endsWith('/core')?{'0.1.0-beta.2':{}}:{}}})), [packages[1]]);
});
test('network, authorization and invalid responses cannot be treated as missing versions', async () => {
  for (const status of [401,403,429,500]) await assert.rejects(missingPackages(packages, async () => ({status})));
  await assert.rejects(missingPackages(packages, async () => ({status:200,body:{}})));
  await assert.rejects(missingPackages(packages, async () => { throw Error('offline'); }));
});

test('registry retries compare each package to its own release', async () => {
  const versions = [{ name: packages[0].name, version: '1.4.0' }, { name: packages[1].name, version: '1.2.1' }];
  for (const published of versions) {
    const pending = await missingPackages(versions, async () => ({
      status: 200, body: { versions: { [published.version]: {} } }
    }));
    assert.deepEqual(pending, versions.filter(pkg => pkg !== published));
  }
});

// Run the locked CLI on real workspace metadata in isolation. Starting with
// unequal versions catches scripts that silently copy Core's version.
const root = resolve(import.meta.dirname, '..');
const core = '@spatial-elements/core';
const adapter = '@spatial-elements/sveltekit';
for (const [label, notes, expectedCore, expectedAdapter, range] of [
  ['website only', {}, '1.4.0', '1.2.0', '^1.3.0'],
  ['adapter only', { [adapter]: 'minor' }, '1.4.0', '1.3.0', '^1.3.0'],
  ['compatible Core only', { [core]: 'minor' }, '1.5.0', '1.2.0', '^1.3.0'],
  ['joint release', { [core]: 'minor', [adapter]: 'patch' }, '1.5.0', '1.2.1', '^1.5.0'],
  ['incompatible Core requires a new adapter range', { [core]: 'major' }, '2.0.0', '1.2.1', '^2.0.0']
]) {
  test('release versioning: ' + label, t => {
    const cwd = mkdtempSync(join(tmpdir(), 'spatial-versions-'));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    const put = (path, content) => {
      mkdirSync(dirname(join(cwd, path)), { recursive: true });
      writeFileSync(join(cwd, path), typeof content === 'string' ? content : JSON.stringify(content));
    };
    const get = path => JSON.parse(readFileSync(join(cwd, path), 'utf8'));
    const config = JSON.parse(readFileSync(join(root, '.changeset/config.json'), 'utf8'));
    put('.changeset/config.json', { ...config, changelog: false });
    put('package-lock.json', { lockfileVersion: 3 });
    put('package.json', { private: true, name: 'release-fixture', workspaces: ['apps/*', 'packages/*'] });
    const publishConfig = { tag: 'latest' };
    put('packages/core/package.json', { name: core, version: '1.4.0', publishConfig });
    put('packages/sveltekit/package.json', { name: adapter, version: '1.2.0', publishConfig,
      dependencies: { [core]: '^1.3.0' } });
    const apps = ['demo', 'tests', 'website'];
    for (const name of apps) put('apps/' + name + '/package.json', {
      name, private: true, dependencies: { [core]: '1.4.0', [adapter]: '1.2.0' }
    });
    for (const path of ['README.md', 'packages/core/README.md', 'packages/sveltekit/README.md',
      'apps/website/src/lib/GettingStarted.svelte',
      'apps/website/src/routes/docs/foundations/first-experience/+page.svelte',
      'apps/website/src/routes/docs/getting-started/diy/+page.svelte']) {
      put(path, readFileSync(join(root, path), 'utf8'));
    }
    const changes = Object.entries(notes).map(([name, type]) => '"' + name + '": ' + type);
    put('.changeset/update.md', ['---', ...changes, '---', '', changes.length ? 'Update the scene.' : '', ''].join('\n'));
    const node = (...args) => execFileSync(process.execPath, args, { cwd, encoding: 'utf8' });
    node(join(root, 'node_modules/@changesets/cli/bin.js'), 'version');
    node(join(root, 'scripts/sync-release.mjs'));
    assert.equal(get('packages/core/package.json').version, expectedCore);
    const svelte = get('packages/sveltekit/package.json');
    assert.equal(svelte.version, expectedAdapter);
    assert.equal(svelte.dependencies[core], range);
    for (const app of apps) {
      const manifest = get('apps/' + app + '/package.json');
      assert.equal(manifest.version, undefined);
      assert.deepEqual(manifest.dependencies, { [core]: expectedCore, [adapter]: expectedAdapter });
    }
    const readme = readFileSync(join(cwd, 'README.md'), 'utf8');
    assert(readme.includes(core + '@' + expectedCore));
    assert(readme.includes(adapter + '@' + expectedAdapter));
  });
}
