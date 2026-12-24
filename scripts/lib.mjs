/** Helpers shared by the repository scripts. */
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Repository root. */
export const ROOT = resolve(import.meta.dirname, '..');

/**
 * Run git in the repository.
 * @param {string[]} args Arguments.
 * @returns {string} Standard output.
 */
export function git(...args) {
  const res = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });
  if (res.status !== 0) throw new Error(`git ${args.join(' ')}: ${res.stderr}`);
  return res.stdout;
}

/**
 * Compare two versions `x.y.z`; a pre-release suffix is ignored.
 * @param {string} a First version.
 * @param {string} b Second version.
 * @returns {number} Positive when `a` is higher.
 */
export function compare(a, b) {
  const [x, y] = [a, b].map((v) => v.split('-')[0].split('.').map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

/**
 * Check a version against a caret range, the only kind this repository uses.
 * @param {string} version Version `x.y.z`.
 * @param {string} range Range `^x.y.z` with x of 1 or more.
 * @returns {boolean | null} Null when the range has another form.
 */
export function inRange(version, range) {
  const base = /^\^([1-9]\d*\.\d+\.\d+)$/.exec(range)?.[1];
  if (!base) return null;
  return version.split('.')[0] === base.split('.')[0] && !version.includes('-') && compare(version, base) >= 0;
}

/**
 * Dependencies of a manifest in one form.
 * @param {{ dependencies?: (string | { name: string, version?: string })[] }} manifest Plugin manifest.
 * @returns {{ name: string, version?: string }[]} Dependencies.
 */
export const dependencies = (manifest) => (manifest.dependencies ?? []).map((d) => (typeof d === 'string' ? { name: d } : d));

/**
 * Read all plugin manifests, dependencies before the plugins that need them.
 * @returns {{ name: string, version: string, description: string, dependencies?: any[] }[]} Manifests.
 */
export function manifests() {
  const all = new Map(
    readdirSync(join(ROOT, 'plugins')).map((name) => [name, JSON.parse(readFileSync(join(ROOT, 'plugins', name, '.claude-plugin', 'plugin.json'), 'utf8'))]),
  );
  /** @type {Set<string>} */
  const done = new Set();
  const visit = (/** @type {string} */ name) => {
    if (done.has(name) || !all.has(name)) return;
    done.add(name);
    dependencies(all.get(name)).forEach((d) => visit(d.name));
    order.push(all.get(name));
  };
  /** @type {any[]} */
  const order = [];
  [...all.keys()].forEach(visit);
  return order;
}
