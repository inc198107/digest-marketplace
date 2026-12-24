/** The onion checks must stay quiet in repositories that are not set up, and read the layout from the settings. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { CONFIG_FILE, findConfig } from '../skills/onion-architecture/scripts/config.mjs';

const SCRIPTS = join(import.meta.dirname, '..', 'skills', 'onion-architecture', 'scripts');
/** @type {string} */
let repo;

const write = (/** @type {string} */ file, /** @type {string} */ text) => {
  mkdirSync(dirname(join(repo, file)), { recursive: true });
  writeFileSync(join(repo, file), text);
};
const settings = (/** @type {object} */ value) => write(CONFIG_FILE, JSON.stringify(value));
const run = (/** @type {string} */ script, /** @type {string[]} */ args = [], input = '') =>
  spawnSync(process.execPath, [join(SCRIPTS, script), ...args], { cwd: repo, input, encoding: 'utf8' });
const hook = (/** @type {string} */ file) => run('hook-post-edit.mjs', [], JSON.stringify({ cwd: repo, tool_input: { file_path: join(repo, file) } }));

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'onion-'));
  write('api/src/modules/a/service.ts', 'export const a = 1;\n');
});
afterEach(() => rmSync(repo, { recursive: true, force: true }));

test('without a settings file the hook is silent and the commands explain what is missing', () => {
  assert.equal(findConfig(repo), null);
  const res = hook('api/src/modules/a/service.ts');
  assert.deepEqual([res.status, res.stderr], [0, '']);
  for (const script of ['run-checks.mjs', 'new-module.mjs', 'check-shared-parity.mjs']) {
    const cmd = run(script, ['labels']);
    assert.equal(cmd.status, 2, script);
    assert.match(cmd.stderr, /no \.claude\/onion-architecture\.json/, script);
  }
});

test('settings have defaults and are found from a subfolder', () => {
  settings({ backend: './api/' });
  const config = findConfig(join(repo, 'api', 'src'));
  assert.equal(config?.backendDir, join(repo, 'api'));
  assert.deepEqual([config?.scan, config?.tests, config?.modules, config?.contracts], [['src'], ['test'], 'src/modules', []]);
});

test('settings that point outside the repository or have a wrong shape are rejected', () => {
  for (const bad of [{ backend: '../other' }, { backend: 'api', scan: ['../../x'] }, { scan: 'src' }, { contracts: ['one'] }]) {
    settings(bad);
    assert.throws(() => findConfig(repo), JSON.stringify(bad));
    assert.equal(run('run-checks.mjs').status, 2, JSON.stringify(bad));
    assert.equal(hook('api/src/modules/a/service.ts').status, 0, 'a broken settings file never blocks an edit');
  }
});

test('a repository without the ring map or the tools gets a reason, and the hook stays silent', () => {
  settings({ backend: 'api' });
  assert.match(run('run-checks.mjs').stderr, /api\/\.onion-rings\.cjs is missing/);
  write('api/.onion-rings.cjs', 'module.exports = {};\n');
  write('api/.dependency-cruiser.cjs', 'module.exports = {};\n');
  assert.match(run('run-checks.mjs').stderr, /not installed in api/);
  assert.equal(hook('api/src/modules/a/service.ts').status, 0);
});

test('contract copies must change together', () => {
  settings({ backend: 'api', contracts: ['api/src/contracts', 'web/src/contracts'] });
  write('api/src/contracts/a.ts', 'export const a = 1;\n');
  write('web/src/contracts/a.ts', 'export const a = 1;\n');
  assert.equal(run('check-shared-parity.mjs').status, 0);
  write('api/src/contracts/a.ts', 'export const a = 1;\nexport const b = 2;\n');
  const drift = run('check-shared-parity.mjs');
  assert.equal(drift.status, 1);
  assert.match(drift.stdout, /only in api\/src\/contracts: export const b = 2;/);
  assert.equal(run('check-shared-parity.mjs', ['--update-baseline']).status, 0);
  assert.equal(run('check-shared-parity.mjs').status, 0, 'recorded drift is known debt');
});

test('the scaffold uses the configured folders and never overwrites', () => {
  settings({ backend: 'api', modules: 'src/features', tests: ['tests/unit'] });
  assert.equal(run('new-module.mjs', ['labels']).status, 0);
  assert.ok(existsSync(join(repo, 'api/src/features/labels/service.ts')));
  const spec = join(repo, 'api/tests/unit/labels-service.test.ts');
  assert.ok(existsSync(spec));
  assert.match(run('new-module.mjs', ['labels']).stderr, /api\/src\/features\/labels already exists/);
});
