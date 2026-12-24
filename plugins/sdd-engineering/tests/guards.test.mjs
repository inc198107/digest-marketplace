/** The guards must bind the two read-only agents and nobody else. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

const HOOKS = join(import.meta.dirname, '..', 'hooks');
const PLANNER = 'sdd-engineering:implementation-planner';
const VERIFIER = 'sdd-engineering:plan-verifier';
/** @type {string} */
let project;

beforeEach(() => {
  project = mkdtempSync(join(tmpdir(), 'sdd-'));
});
afterEach(() => rmSync(project, { recursive: true, force: true }));

/**
 * Run one guard with a hook payload.
 * @param {string} script Guard file name.
 * @param {object} payload Hook input.
 * @returns {number | null} Exit code: 0 = allowed, 2 = blocked.
 */
function run(script, payload) {
  const env = { ...process.env, CLAUDE_PROJECT_DIR: project };
  return spawnSync(process.execPath, [join(HOOKS, script)], { input: JSON.stringify(payload), encoding: 'utf8', env }).status;
}
const bash = (agent_type, command) => run('read-only-bash.mjs', { agent_type, tool_name: 'Bash', tool_input: { command } });
const plan = (agent_type, tool_name, tool_input) => run('planner-guard.mjs', { agent_type, tool_name, tool_input });
const settings = (text) => {
  mkdirSync(join(project, '.claude'), { recursive: true });
  writeFileSync(join(project, '.claude', 'sdd-engineering.json'), text);
};

test('callers other than the guarded agents pass untouched', () => {
  assert.equal(bash(undefined, 'rm -rf build'), 0);
  assert.equal(bash('sdd-engineering:implementer', 'npm install'), 0);
  assert.equal(bash('plan-verifier', 'npm install'), 0);
  assert.equal(plan(undefined, 'Write', { file_path: 'src/a.ts' }), 0);
});

test('guarded agents may read', () => {
  for (const c of ['git diff --stat', 'cd api && git log --oneline -5', 'rg -n foo src | head -5', 'onion-check', 'onion-check --all', 'ls 2>&1']) {
    assert.equal(bash(VERIFIER, c), 0, c);
    assert.equal(bash(PLANNER, c), 0, c);
  }
});

test('only the verifier may run the tests of common stacks', () => {
  for (const c of ['cd api && pnpm typecheck', 'npm test', 'yarn test', 'node --test tests/a.test.mjs', 'pytest -q tests/test_a.py', 'python3 -m pytest', 'go test ./...', 'cargo test --workspace', 'make test']) {
    assert.equal(bash(VERIFIER, c), 0, c);
    assert.equal(bash(PLANNER, c), 2, c);
  }
});

test('checks from the project settings are allowed for the verifier, exactly as written', () => {
  assert.equal(bash(VERIFIER, './gradlew test'), 2);
  settings('{ "checks": ["cd app && ./gradlew test"] }');
  assert.equal(bash(VERIFIER, 'cd app && ./gradlew test'), 0);
  assert.equal(bash(VERIFIER, './gradlew test publish'), 2);
  assert.equal(bash(PLANNER, './gradlew test'), 2);
});

test('guarded agents cannot write or run other programs', () => {
  const blocked = ['rm -rf x', 'ls & rm -rf x', 'ls; rm x', 'echo hi > f', 'cat $(rm x)', 'git commit -m x', 'git diff --output=f', 'git grep -Orm x',
    'find . -delete', 'find . -fprintf f x', 'node -e 1', 'node x.js', 'bash x.sh', 'npm install', 'npx cowsay', 'curl -X POST http://x', 'onion-check --update-baseline parity',
    'go test -exec rm ./...', 'go test -o f', 'go build', 'pytest --junitxml=f', 'pytest -p evil', 'make deploy', 'make test SHELL=evil', 'cargo install x', 'python -c 1', 'node --test --import=./x.mjs'];
  for (const c of blocked) assert.equal(bash(VERIFIER, c), 2, c);
});

test('the planner writes only plans and delegates only to read-only agents', () => {
  assert.equal(plan(PLANNER, 'Write', { file_path: 'docs/plans/x.md' }), 0);
  for (const f of ['src/a.ts', 'docs/plans/../x.md', 'docs/plans/x.ts', 'specs/a.md']) assert.equal(plan(PLANNER, 'Write', { file_path: f }), 2, f);
  assert.equal(plan(PLANNER, 'Agent', { subagent_type: 'research-tools:researcher' }), 0);
  assert.equal(plan(PLANNER, 'Agent', { subagent_type: 'Explore' }), 0);
  for (const t of ['researcher', 'sdd-engineering:implementer', undefined]) assert.equal(plan(PLANNER, 'Agent', { subagent_type: t }), 2, String(t));
});

test('the plans folder can be moved, but never out of the project', () => {
  settings('{ "plansDir": "design/plans/" }');
  assert.equal(plan(PLANNER, 'Write', { file_path: 'design/plans/x.md' }), 0);
  assert.equal(plan(PLANNER, 'Write', { file_path: 'docs/plans/x.md' }), 2);
  for (const bad of ['{ "plansDir": "../out" }', '{ "plansDir": "/etc" }', '{ "plansDir": "." }', '{ "plansDir": 1 }', 'not json']) {
    settings(bad);
    assert.equal(plan(PLANNER, 'Write', { file_path: 'docs/plans/x.md' }), 0, bad);
    assert.equal(plan(PLANNER, 'Write', { file_path: '../out/x.md' }), 2, bad);
  }
});
