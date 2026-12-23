#!/usr/bin/env node
/**
 * Finds the DevDigest repository the checks run on. The scripts live in the plugin cache, so the
 * root cannot be derived from their own location: walk up from a start folder until the ring map
 * `server/.onion-rings.cjs` appears. Works in git worktrees too.
 *
 * Usage: node find-root.mjs   prints the root (forward slashes), or exits 2 when there is none
 */
import { existsSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** File that marks a repository these rules apply to. */
const MARKER = join('server', '.onion-rings.cjs');

/**
 * Walk up from a folder to the repository root.
 * @param {string} start Folder to start from.
 * @returns {string | null} Absolute root, or null when no parent holds the marker.
 */
export function findRoot(start) {
  let dir = resolve(start);
  for (;;) {
    if (existsSync(join(dir, MARKER))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

/**
 * Root for a command-line script: from the current folder, else exit 2 with a message.
 * @returns {string} Absolute root.
 */
export function requireRoot() {
  const root = findRoot(process.cwd());
  if (root) return root;
  process.stderr.write('onion-architecture: no server/.onion-rings.cjs here or in a parent folder; run this inside the DevDigest repository.\n');
  process.exit(2);
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  process.stdout.write(`${requireRoot().replace(/\\/g, '/')}\n`);
}
