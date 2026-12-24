/**
 * Optional project settings of this plugin, `.claude/sdd-engineering.json`:
 *   specsDir  folder for specs            default "specs"
 *   plansDir  folder for plans            default "docs/plans"
 *   checks    commands that verify a change, run from the project root   default none
 * A missing or broken file means the defaults: a guard must keep working then.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

/** Settings file, relative to the project root. */
export const SETTINGS_FILE = '.claude/sdd-engineering.json';

/**
 * Accept a folder only when it stays inside the project.
 * @param {unknown} value Folder from the settings.
 * @param {string} fallback Default folder.
 * @returns {string} Relative folder.
 */
function folder(value, fallback) {
  if (typeof value !== 'string' || value.trim() === '' || path.isAbsolute(value)) return fallback;
  const normal = path.posix.normalize(value.replace(/\\/g, '/')).replace(/\/+$/, '');
  return normal === '.' || normal.startsWith('..') || /^[A-Za-z]:/.test(normal) ? fallback : normal;
}

/**
 * Read the settings of a project.
 * @param {string} projectDir Absolute project root.
 * @returns {{ specsDir: string, plansDir: string, checks: string[] }} Settings with defaults applied.
 */
export function readSettings(projectDir) {
  let raw = {};
  try {
    raw = JSON.parse(readFileSync(path.join(projectDir, SETTINGS_FILE), 'utf8')) ?? {};
  } catch {
    raw = {};
  }
  const checks = Array.isArray(raw.checks) ? raw.checks.filter((/** @type {unknown} */ c) => typeof c === 'string') : [];
  return { specsDir: folder(raw.specsDir, 'specs'), plansDir: folder(raw.plansDir, 'docs/plans'), checks };
}
