#!/usr/bin/env node
/**
 * Print the catalog of the stable channel: every plugin pinned to a release tag and its commit.
 *
 * Usage: node scripts/stable-catalog.mjs [--set <plugin>=<version>]... [--url <repository>]
 *   --set   pin this plugin to an older release, for a rollback; the default is the newest release
 *   --url   read the plugins from another repository, for a local trial
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { compare, dependencies, git, inRange, ROOT } from './lib.mjs';

const { values } = parseArgs({ options: { set: { type: 'string', multiple: true, default: [] }, url: { type: 'string' } } });
const catalog = JSON.parse(readFileSync(join(ROOT, '.claude-plugin', 'marketplace.json'), 'utf8'));
const wanted = new Map(values.set.map((s) => /** @type {[string, string]} */ (s.split('='))));
/** @type {string[]} */
const errors = [];
for (const name of wanted.keys()) if (!catalog.plugins.some((/** @type {any} */ p) => p.name === name)) errors.push(`unknown plugin "${name}"`);

const pinned = catalog.plugins.flatMap((/** @type {any} */ entry) => {
  const released = git('tag', '--list', `${entry.name}--v*`).split('\n').filter((t) => /--v\d+\.\d+\.\d+$/.test(t)).map((t) => t.split('--v')[1]).sort(compare);
  const version = wanted.get(entry.name) ?? released.at(-1);
  if (!version || !released.includes(version)) {
    errors.push(`${entry.name}: ${version ? `version ${version} has no release tag` : 'no release tag yet'}`);
    return [];
  }
  const ref = `${entry.name}--v${version}`;
  const manifest = JSON.parse(git('show', `${ref}:plugins/${entry.name}/.claude-plugin/plugin.json`));
  return [{ version, released, manifest, entry: {
    ...entry,
    description: manifest.description,
    source: { source: 'git-subdir', url: values.url ?? `${manifest.repository}.git`, path: `plugins/${entry.name}`, ref, sha: git('rev-parse', `${ref}^{commit}`).trim() },
  } }];
});

for (const { manifest } of pinned) {
  for (const dep of dependencies(manifest)) {
    const other = pinned.find((/** @type {any} */ p) => p.manifest.name === dep.name);
    if (!other || !dep.version) continue;
    if (inRange(other.version, dep.version) === false) errors.push(`${manifest.name} needs ${dep.name} ${dep.version}, but the catalog pins ${other.version}`);
    // Claude Code resolves a dependency to the highest tag in the range and ignores the pin of the catalog.
    const highest = other.released.filter((/** @type {string} */ v) => inRange(v, dep.version)).at(-1);
    if (highest && highest !== other.version) console.error(`! ${dep.name} is pinned to ${other.version}, but ${manifest.name} still installs ${highest} while its tag exists`);
  }
}
if (errors.length > 0) {
  for (const e of errors) console.error(`✘ ${e}`);
  process.exit(1);
}
console.log(JSON.stringify({
  ...catalog,
  name: `${catalog.name}-stable`,
  description: `Stable channel of ${catalog.name}: every plugin is pinned to a release.`,
  plugins: pinned.map((/** @type {any} */ p) => p.entry),
}, null, 2));
