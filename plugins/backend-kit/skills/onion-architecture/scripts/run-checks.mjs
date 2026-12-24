#!/usr/bin/env node
/**
 * Runs the onion architecture checks of a repository that has `.claude/onion-architecture.json`:
 *
 *   1. dependency rings   dependency-cruiser, rules in <backend>/.dependency-cruiser.cjs
 *   2. conventions        ast-grep, check-conventions.mjs
 *   3. contract copies    check-shared-parity.mjs, only when the settings name two copies
 *
 * Known debt is recorded in baseline files in the backend folder; only NEW violations fail.
 * On the PATH of the Bash tool as `onion-check` while the plugin is enabled.
 *
 * Usage: node run-checks.mjs [--all]   --all also lists known debt
 */
import { spawnSync } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireConfig } from './config.mjs';

/** @typedef {import('./config.mjs').OnionConfig} OnionConfig */

const CRUISER = 'node_modules/dependency-cruiser/bin/dependency-cruise.mjs';

/**
 * Say what is missing before the checks can run.
 * @param {OnionConfig} config Repository settings.
 * @returns {string | null} Reason, or null when everything is there.
 */
export function missingSetup(config) {
  for (const file of ['.onion-rings.cjs', '.dependency-cruiser.cjs']) {
    if (!existsSync(join(config.backendDir, file))) return `${config.backend}/${file} is missing`;
  }
  for (const file of [CRUISER, 'node_modules/@ast-grep/napi/package.json']) {
    if (!existsSync(join(config.backendDir, file))) return `dependency-cruiser and @ast-grep/napi are not installed in ${config.backend}`;
  }
  return null;
}

/**
 * Run every check.
 * @param {OnionConfig} config Repository settings.
 * @param {{ all?: boolean }} [options] `all` also lists known debt.
 * @returns {{ label: string, ok: boolean, output: string }[]} One result per check.
 */
export function runChecks(config, { all = false } = {}) {
  const known = all ? ['--no-ignore-known'] : [];
  // dependency-cruiser fails when it is told to ignore known debt and the baseline does not exist yet.
  const ignoreKnown = !all && existsSync(join(config.backendDir, '.dependency-cruiser-known-violations.json'));
  const checks = [
    {
      label: 'dependency rings (dependency-cruiser)',
      argv: [CRUISER, ...config.scan, '--config', '.dependency-cruiser.cjs', ignoreKnown ? '--ignore-known' : '--no-ignore-known', '--output-type', 'err-long'],
    },
    { label: 'conventions (ast-grep)', argv: [join(import.meta.dirname, 'check-conventions.mjs'), ...known] },
    ...(config.contracts.length ? [{ label: 'contract copies', argv: [join(import.meta.dirname, 'check-shared-parity.mjs'), ...known] }] : []),
  ];
  return checks.map(({ label, argv }) => {
    const res = spawnSync(process.execPath, argv, { cwd: config.backendDir, encoding: 'utf8' });
    return { label, ok: res.status === 0, output: `${res.stdout ?? ''}${res.stderr ?? ''}`.trim() };
  });
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const config = requireConfig();
  const missing = missingSetup(config);
  if (missing) {
    process.stderr.write(`onion-architecture: ${missing}.\n`);
    process.exit(2);
  }
  const results = runChecks(config, { all: process.argv.includes('--all') });
  results.forEach((r, i) => console.log(`── ${i + 1}/${results.length} ${r.label}\n${r.output}`));
  const ok = results.every((r) => r.ok);
  console.log(ok
    ? '✔ onion-architecture: all checks passed.'
    : '✘ onion-architecture: fix the violations above (rules: backend-kit:onion-architecture, references/enforcement.md).');
  process.exit(ok ? 0 : 1);
}
