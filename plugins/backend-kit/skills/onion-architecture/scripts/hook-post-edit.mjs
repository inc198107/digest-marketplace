#!/usr/bin/env node
/**
 * Claude Code PostToolUse hook (Edit|Write|MultiEdit): after an edit to a checked source folder or
 * a contract copy, run the onion checks and feed new violations back to the agent (exit 2 + stderr).
 *
 * Wired in the plugin's hooks/hooks.json, so it runs in every project where the plugin is enabled.
 * Silent, exit 0, when the repository has no `.claude/onion-architecture.json`, the file is out of
 * scope, the check dependencies are not installed, or the checks pass.
 */
import { readFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { findConfig } from './config.mjs';
import { missingSetup, runChecks } from './run-checks.mjs';

/**
 * Read the hook payload from stdin.
 * @returns {{ cwd?: string, tool_input?: { file_path?: string }, tool_response?: { filePath?: string } }} Payload.
 */
function readPayload() {
  try {
    return JSON.parse(readFileSync(0, 'utf8') || '{}');
  } catch {
    return {};
  }
}

const payload = readPayload();
const edited = payload.tool_input?.file_path ?? payload.tool_response?.filePath;
if (!edited) process.exit(0);
const file = resolve(payload.cwd ?? process.cwd(), edited);

let config = null;
try {
  config = findConfig(dirname(file));
} catch {
  process.exit(0);
}
if (!config) process.exit(0);

const { root, backendDir } = config;
const inside = (/** @type {string} */ folder) => {
  const rel = relative(folder, file);
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel);
};
const folders = [...[...config.scan, ...config.tests].map((f) => join(backendDir, f)), ...config.contracts.map((f) => join(root, f))];
const isSource = /\.tsx?$/.test(file) && folders.some(inside);
const isRules = ['.onion-rings.cjs', '.dependency-cruiser.cjs'].some((f) => join(backendDir, f) === file);
if ((!isSource && !isRules) || missingSetup(config)) process.exit(0);

const failures = runChecks(config).filter((r) => !r.ok);
if (failures.length === 0) process.exit(0);
process.stderr.write(
  `onion-architecture: your edit to ${relative(root, file).split(sep).join('/')} left new architecture violations. Fix them before ` +
    'moving on (rules: the backend-kit:onion-architecture skill, §10–11). Do not add them to a ' +
    `baseline unless the user agrees.\n\n${failures.map((r) => `── ${r.label}\n${r.output}`).join('\n\n')}\n`,
);
process.exit(2);
