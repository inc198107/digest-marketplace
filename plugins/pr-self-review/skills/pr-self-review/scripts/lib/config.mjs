/**
 * Decides whether a repository uses pr-self-review, and with which routing. The plugin's hook runs
 * in every project where the plugin is enabled, so the gate must stay out of unrelated repositories.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Repo-relative config file. It opts a repository in; with `lanes` it also replaces the routing. */
export const CONFIG_FILE = '.claude/pr-self-review.json';

/** Files that together identify the DevDigest layout, which the bundled routing is written for. */
const DEVDIGEST_MARKERS = ['server/.onion-rings.cjs', 'reviewer-core/package.json'];

const SKILL_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

/**
 * Whether the gate and the review apply to a repository.
 * @param {string} root Repository root.
 * @returns {boolean} True for DevDigest and for repositories with a config file.
 */
export function isConfigured(root) {
  return existsSync(join(root, CONFIG_FILE)) || DEVDIGEST_MARKERS.every((f) => existsSync(join(root, f)));
}

/**
 * Load the routing of a repository. Instruction files of built-in lanes become absolute paths,
 * because the bundled ones live in the plugin folder.
 * @param {string} root Repository root.
 * @returns {import('./routing.mjs').Routing} Routing.
 */
export function loadRouting(root) {
  const file = join(root, CONFIG_FILE);
  const custom = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  const [routing, base] = custom.lanes ? [custom, root] : [JSON.parse(readFileSync(join(SKILL_DIR, 'routing.json'), 'utf8')), SKILL_DIR];
  return {
    ...routing,
    defaultChunk: routing.defaultChunk ?? 25,
    ignore: routing.ignore ?? [],
    excludeFiles: routing.excludeFiles ?? [],
    checks: routing.checks ?? [],
    lanes: routing.lanes.map((/** @type {import('./routing.mjs').LaneRule} */ l) =>
      l.instructions ? { ...l, instructions: join(base, l.instructions).replace(/\\/g, '/') } : l),
  };
}
