/** The guards must bind the two read-only agents and nobody else. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { test } from 'node:test';

const HOOKS = join(import.meta.dirname, '..', 'hooks');
const PLANNER = 'sdd-workflow:implementation-planner';
const VERIFIER = 'sdd-workflow:plan-verifier';

/**
 * Run one guard with a hook payload.
 * @param {string} script Guard file name.
 * @param {object} payload Hook input.
 * @returns {number | null} Exit code: 0 = allowed, 2 = blocked.
 */
function run(script, payload) {
  const env = { ...process.env, CLAUDE_PROJECT_DIR: join(import.meta.dirname, 'project') };
  return spawnSync(process.execPath, [join(HOOKS, script)], { input: JSON.stringify(payload), encoding: 'utf8', env }).status;
}
const bash = (agent_type, command) => run('read-only-bash.mjs', { agent_type, tool_name: 'Bash', tool_input: { command } });
const plan = (agent_type, tool_name, tool_input) => run('planner-guard.mjs', { agent_type, tool_name, tool_input });

test('callers other than the guarded agents pass untouched', () => {
  assert.equal(bash(undefined, 'rm -rf build'), 0);
  assert.equal(bash('sdd-workflow:implementer', 'npm install'), 0);
  assert.equal(bash('plan-verifier', 'npm install'), 0);
  assert.equal(plan(undefined, 'Write', { file_path: 'src/a.ts' }), 0);
});

test('guarded agents may read', () => {
  for (const c of ['git diff --stat', 'cd server && git log --oneline -5', 'rg -n foo src | head -5', 'onion-check', 'onion-check --all', 'ls 2>&1']) {
    assert.equal(bash(VERIFIER, c), 0, c);
    assert.equal(bash(PLANNER, c), 0, c);
  }
});

test('only the verifier may run checks', () => {
  assert.equal(bash(VERIFIER, 'cd server && pnpm typecheck'), 0);
  assert.equal(bash(PLANNER, 'cd server && pnpm typecheck'), 2);
});

test('guarded agents cannot write or run other programs', () => {
  const blocked = ['rm -rf x', 'ls & rm -rf x', 'ls; rm x', 'echo hi > f', 'cat $(rm x)', 'git commit -m x', 'git diff --output=f', 'git grep -Orm x',
    'find . -delete', 'find . -fprintf f x', 'node -e 1', 'bash x.sh', 'npm install', 'curl -X POST http://x', 'onion-check --update-baseline parity'];
  for (const c of blocked) assert.equal(bash(VERIFIER, c), 2, c);
});

test('the planner writes only plans and delegates only to read-only agents', () => {
  assert.equal(plan(PLANNER, 'Write', { file_path: 'docs/plans/x.md' }), 0);
  for (const f of ['src/a.ts', 'docs/plans/../x.md', 'docs/plans/x.ts', 'specs/a.md']) assert.equal(plan(PLANNER, 'Write', { file_path: f }), 2, f);
  assert.equal(plan(PLANNER, 'Agent', { subagent_type: 'sdd-workflow:researcher' }), 0);
  assert.equal(plan(PLANNER, 'Agent', { subagent_type: 'Explore' }), 0);
  for (const t of ['researcher', 'sdd-workflow:implementer', undefined]) assert.equal(plan(PLANNER, 'Agent', { subagent_type: t }), 2, String(t));
});
