'use strict';
/** `npm run clean` against a temp AGENTQ_HOME: only regenerable files go. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { execFileSync } = require('node:child_process');

function tmpdir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

const REPO = path.join(__dirname, '..');

/** The files `npm run clean` regenerates, in `<home>/data`. */
const GENERATED = ['roi-output.json', 'ccagg-by-model.csv', 'ccagg-by-model-path.csv', 'ccagg-daily.csv', 'roi-dashboard.html'];

/** Deleting any of these would lose data the regenerable files sit beside. */
const SENTINELS = ['orchestrator.sqlite', path.join('usage-imports', 'host.json'), 'quota.json'];

function escaped(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * A temp home holding the regenerable files next to sentinels, plus a temp
 * `HOME` for the spawned clean: even a script that ignored AGENTQ_HOME could
 * not reach the real home.
 */
function writeCleanFixture() {
  const home = tmpdir('agentq-clean-home-');
  const scratch = tmpdir('agentq-clean-scratch-');
  fs.mkdirSync(path.join(home, 'data', 'usage-imports'), { recursive: true });
  fs.mkdirSync(path.join(home, 'config'), { recursive: true });
  for (const name of GENERATED) fs.writeFileSync(path.join(home, 'data', name), `generated:${name}\n`);
  for (const name of SENTINELS) fs.writeFileSync(path.join(home, 'data', name), `sentinel:${name}\n`);
  fs.writeFileSync(path.join(home, 'config', 'roi.config.json'), 'sentinel:config/roi.config.json\n');
  return { home, scratch };
}

/**
 * Run the `clean` script from package.json the way `npm run clean` does: repo
 * cwd, and only the variables a clean needs (no parent environment).
 */
function runClean(fixture, args = []) {
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8'));
  const command = [pkg.scripts.clean, ...args].join(' ');
  const env = {
    HOME: fixture.scratch,
    PATH: process.env.PATH || '',
    TMPDIR: os.tmpdir(),
    LANG: process.env.LANG || 'C',
    AGENTQ_HOME: fixture.home,
  };
  try {
    const stdout = execFileSync('/bin/sh', ['-c', command], { encoding: 'utf8', cwd: REPO, env, timeout: 30_000 });
    return { exitCode: 0, stdout, stderr: '' };
  } catch (err) {
    return { exitCode: err.status ?? 1, stdout: err.stdout || '', stderr: err.stderr || '' };
  }
}

/** Every file a clean must leave alone, absolute. */
function sentinelPaths(home) {
  return [...SENTINELS.map((name) => path.join(home, 'data', name)), path.join(home, 'config', 'roi.config.json')];
}

test('npm run clean previews the home files and deletes nothing', () => {
  const fixture = writeCleanFixture();
  const result = runClean(fixture);
  assert.equal(result.exitCode, 0, result.stderr);
  assert.match(result.stdout, new RegExp(`home: ${escaped(fixture.home)}`));
  for (const name of GENERATED) {
    assert.match(result.stdout, new RegExp(`present\\s+data/${escaped(name)}`), `${name} should be listed`);
    assert.ok(fs.existsSync(path.join(fixture.home, 'data', name)), `${name} survives a preview`);
  }
  for (const sentinel of sentinelPaths(fixture.home)) {
    assert.ok(fs.existsSync(sentinel), `${sentinel} is not a clean target`);
  }
  assert.match(result.stdout, /preview only/);
});

test('npm run clean --yes removes the generated files and leaves every sentinel', () => {
  const fixture = writeCleanFixture();
  const result = runClean(fixture, ['--yes']);
  assert.equal(result.exitCode, 0, result.stderr);
  for (const name of GENERATED) {
    assert.match(result.stdout, new RegExp(`deleted\\s+data/${escaped(name)}`), `${name} should be reported`);
    assert.ok(!fs.existsSync(path.join(fixture.home, 'data', name)), `${name} is regenerable`);
  }
  for (const sentinel of sentinelPaths(fixture.home)) {
    assert.ok(fs.existsSync(sentinel), `${sentinel} must survive`);
  }
});

test('npm run clean skips a symlink instead of following it out of data/', () => {
  const fixture = writeCleanFixture();
  const target = path.join(fixture.home, 'outside', 'keep.json');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, 'sentinel:outside/keep.json\n');
  const link = path.join(fixture.home, 'data', 'roi-output.json');
  fs.rmSync(link);
  fs.symlinkSync(target, link);

  const preview = runClean(fixture);
  assert.equal(preview.exitCode, 0, preview.stderr);
  assert.match(preview.stdout, /skipped\s+data\/roi-output\.json/);
  assert.equal(fs.readFileSync(target, 'utf8'), 'sentinel:outside/keep.json\n');

  const applied = runClean(fixture, ['--yes']);
  assert.equal(applied.exitCode, 0, applied.stderr);
  assert.match(applied.stdout, /skipped\s+data\/roi-output\.json/);
  assert.ok(fs.lstatSync(link).isSymbolicLink(), 'the link itself stays');
  assert.equal(fs.readFileSync(target, 'utf8'), 'sentinel:outside/keep.json\n');
  assert.ok(!fs.existsSync(path.join(fixture.home, 'data', 'ccagg-daily.csv')), 'regular files still go');
});

test('npm run clean treats a home without data/ as nothing to do', () => {
  const fixture = writeCleanFixture();
  fs.rmSync(path.join(fixture.home, 'data'), { recursive: true });
  const result = runClean(fixture, ['--yes']);
  assert.equal(result.exitCode, 0, result.stderr);
  assert.match(result.stdout, /missing\s+data\/roi-output\.json/);
});
