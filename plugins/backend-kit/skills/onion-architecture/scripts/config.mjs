/**
 * Repository settings of the onion checks. The scripts live in the plugin cache, so neither the
 * repository nor its layout can be derived from their own location: walk up from a start folder to
 * `.claude/onion-architecture.json`. Without that file the checks and the hook do nothing.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';

/** Settings file, relative to the repository root. */
export const CONFIG_FILE = '.claude/onion-architecture.json';

/**
 * @typedef {object} OnionConfig
 * @property {string} root Absolute repository root.
 * @property {string} backend Backend package, relative to the root. It holds `.onion-rings.cjs`, `.dependency-cruiser.cjs` and the check dependencies.
 * @property {string} backendDir Absolute backend folder.
 * @property {string[]} scan Source folders to check, relative to the backend.
 * @property {string[]} tests Test folders for the convention check, relative to the backend.
 * @property {string} modules Folder of the feature modules, relative to the backend.
 * @property {string[]} core Folders of pure packages outside the module layout, relative to the backend.
 * @property {string | null} coreAdapters The only folder of a pure package that may do I/O, relative to the backend.
 * @property {string[]} contracts Two folders that must hold the same contracts, relative to the root; the first is canonical.
 */

/**
 * Clean a folder from the settings: forward slashes, no trailing slash.
 * @param {string} folder Folder as written.
 * @returns {string} Normalised folder.
 */
const clean = (folder) => folder.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');

/**
 * Read and check the settings file.
 * @param {string} root Absolute repository root.
 * @returns {OnionConfig} Settings with defaults applied.
 */
function readConfig(root) {
  const raw = JSON.parse(readFileSync(join(root, CONFIG_FILE), 'utf8'));
  const text = (/** @type {string} */ key, /** @type {any} */ fallback) => {
    const value = raw[key] ?? fallback;
    if (value !== null && typeof value !== 'string') throw new Error(`"${key}" must be a string`);
    return value === null ? null : clean(value);
  };
  const list = (/** @type {string} */ key, /** @type {string[]} */ fallback) => {
    const value = raw[key] ?? fallback;
    if (!Array.isArray(value) || value.some((v) => typeof v !== 'string')) throw new Error(`"${key}" must be a list of strings`);
    return value.map(clean);
  };
  const backend = text('backend', '.') || '.';
  const config = {
    root,
    backend,
    backendDir: join(root, backend),
    scan: list('scan', ['src']),
    tests: list('tests', ['test']),
    modules: text('modules', 'src/modules'),
    core: list('core', []),
    coreAdapters: text('coreAdapters', null),
    contracts: list('contracts', []),
  };
  if (![0, 2].includes(config.contracts.length)) throw new Error('"contracts" must name exactly two folders');
  const inBackend = [...config.scan, ...config.tests, config.modules, ...config.core, config.coreAdapters ?? '.'];
  for (const folder of [config.backendDir, ...inBackend.map((f) => join(config.backendDir, f)), ...config.contracts.map((f) => join(root, f))]) {
    const rel = relative(root, folder);
    if (rel.startsWith('..') || isAbsolute(rel)) throw new Error(`${folder} is outside the repository`);
  }
  return config;
}

/**
 * Find the settings for a folder.
 * @param {string} start Folder to start from.
 * @returns {OnionConfig | null} Settings, or null when the repository has none.
 */
export function findConfig(start) {
  let dir = resolve(start);
  for (;;) {
    if (existsSync(join(dir, CONFIG_FILE))) return readConfig(dir);
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

/**
 * Settings for a command-line script, or exit 2 with a message.
 * @returns {OnionConfig} Settings of the repository the current folder belongs to.
 */
export function requireConfig() {
  let reason = `no ${CONFIG_FILE} here or in a parent folder; the skill's references/enforcement.md shows how to set it up`;
  try {
    const config = findConfig(process.cwd());
    if (config) return config;
  } catch (err) {
    reason = `${CONFIG_FILE}: ${err instanceof Error ? err.message : err}`;
  }
  process.stderr.write(`onion-architecture: ${reason}.\n`);
  process.exit(2);
}
