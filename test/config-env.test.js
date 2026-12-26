'use strict';
/**
 * AGENTQ_ROI_CONFIG selects the effective config for ROI commands, not only
 * for AgentQ's routing and attribution. These tests spawn the real CLIs so a
 * command that bypasses the shared loader fails here.
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { deepMerge, roiDefaults } = require('../src/lib/home.js');

const ROOT = path.join(__dirname, '..');

function fixtureWithEnvConfig(name) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentq-config-env-'));
  const home = path.join(dir, 'home');
  fs.cpSync(path.join(ROOT, 'testdata', 'home'), home, { recursive: true });
  const base = JSON.parse(fs.readFileSync(path.join(home, 'config', 'roi.config.json'), 'utf8'));
  const config = deepMerge(roiDefaults(), base);
  const target = config.paths.find((p) => p.id === 'claudemax');
  target.name = name;
  const configPath = path.join(dir, 'env-roi.config.json');
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
  return { dir, home, configPath };
}

function runScript(script, args, env) {
  return execFileSync(process.execPath, [path.join(ROOT, 'src', script), ...args], {
    encoding: 'utf8',
    timeout: 30_000,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, ...env },
  });
}

test('AGENTQ_ROI_CONFIG drives pipeline, export-csv and refresh', (t) => {
  const { dir, home, configPath } = fixtureWithEnvConfig('Env Atlas Max');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const env = { AGENTQ_HOME: home, AGENTQ_ROI_CONFIG: configPath };

  runScript('pipeline.js', [], env);
  const output = JSON.parse(fs.readFileSync(path.join(home, 'data', 'roi-output.json'), 'utf8'));
  assert.equal(output.economics.find((row) => row.id === 'claudemax').name, 'Env Atlas Max');

  runScript('export-csv.js', [], env);
  const csv = fs.readFileSync(path.join(home, 'data', 'ccagg-by-model.csv'), 'utf8');
  const row = csv.split('\n').find((line) => line.startsWith('acme/atlas-flash,'));
  assert.match(row, /^acme\/atlas-flash,claudemax,Env Atlas Max,/);

  runScript('refresh.js', ['--no-collect'], env);
  const refreshed = JSON.parse(fs.readFileSync(path.join(home, 'data', 'roi-output.json'), 'utf8'));
  assert.equal(refreshed.economics.find((row) => row.id === 'claudemax').name, 'Env Atlas Max');
  const html = fs.readFileSync(path.join(home, 'data', 'roi-dashboard.html'), 'utf8');
  assert.ok(html.includes('Env Atlas Max'));
});
