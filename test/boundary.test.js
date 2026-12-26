'use strict';

/**
 * The package boundary, from the inside: nothing here may reach the checkout
 * around it. AgentQ depends on this package, never the reverse.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const { builtinModules } = require('node:module');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.join(__dirname, '..');
const manifest = require('../package.json');
const DIRS = ['src', 'bin', 'scripts', 'test', 'testdata', 'gscripts'];
const SPECIFIER = /(?:\brequire(?:\.resolve)?\(\s*|\bimport\(\s*|\bfrom\s+)(['"])([^'"\n]+)\1/g;

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return /\.[cm]?js$/.test(entry.name) ? [full] : [];
  });
}

const imports = DIRS.flatMap((dir) => walk(path.join(ROOT, dir))).flatMap((file) =>
  fs.readFileSync(file, 'utf8').split('\n')
    .filter((line) => !/^\s*(\/\/|\*)/.test(line))
    .flatMap((line) => [...line.matchAll(SPECIFIER)].map((match) => ({ file, specifier: match[2] }))));

test('relative imports stay inside the package', () => {
  const relative = imports.filter(({ specifier }) => specifier.startsWith('.'));
  assert.ok(relative.length > 50, `expected to see the package's imports, saw ${relative.length}`);
  const escapes = relative
    .filter(({ file, specifier }) => path.relative(ROOT, path.resolve(path.dirname(file), specifier)).startsWith('..'))
    .map(({ file, specifier }) => `${path.relative(ROOT, file)} -> ${specifier}`);
  assert.deepEqual(escapes, []);
});

test('bare imports are built-ins or declared dependencies', () => {
  const undeclared = imports
    .filter(({ specifier }) => !specifier.startsWith('.') && !specifier.startsWith('node:') && !builtinModules.includes(specifier))
    .filter(({ specifier }) => {
      const name = specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/');
      return !Object.hasOwn(manifest.dependencies, name);
    })
    .map(({ file, specifier }) => `${path.relative(ROOT, file)} -> ${specifier}`);
  assert.deepEqual(undeclared, []);
});

test('every export and bin names a file', () => {
  for (const target of [...Object.values(manifest.exports), ...Object.values(manifest.bin)]) {
    assert.ok(fs.existsSync(path.join(ROOT, target)), `missing: ${target}`);
  }
});
