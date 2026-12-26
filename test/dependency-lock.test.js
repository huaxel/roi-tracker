'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const manifest = require('../package.json');
const lock = require('../package-lock.json');

test('production dependencies are locked and not dev-only', () => {
  assert.deepEqual(lock.packages[''].dependencies, manifest.dependencies);
  for (const name of Object.keys(manifest.dependencies)) {
    const entry = lock.packages[`node_modules/${name}`];
    assert.ok(entry, `Missing locked production dependency: ${name}`);
    assert.notEqual(entry.dev, true, `Production dependency marked dev-only: ${name}`);
  }
});

test('Tokscale wrapper and optional native platform packages use their exact locked versions', () => {
  const wrapper = lock.packages['node_modules/tokscale'];
  const cli = lock.packages['node_modules/@tokscale/cli'];
  assert.ok(wrapper && cli);
  assert.equal(wrapper.dependencies['@tokscale/cli'], cli.version);
  for (const [name, version] of Object.entries(cli.optionalDependencies)) {
    const platform = lock.packages[`node_modules/${name}`];
    assert.ok(platform, `Missing optional Tokscale platform: ${name}`);
    assert.equal(platform.version, version);
    assert.equal(platform.optional, true);
    assert.ok(platform.integrity, `Missing integrity for Tokscale platform: ${name}`);
  }
});
