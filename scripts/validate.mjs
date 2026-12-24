#!/usr/bin/env node
/**
 * Repository checks that `claude plugin validate` does not make: the catalog and the folders agree,
 * versions live in one place and go up, links resolve, hook scripts exist, commands are executable,
 * and the plugins and root documents are in English.
 *
 * Usage: node scripts/validate.mjs [--base <git ref>]
 *   --base   also require a higher version in every plugin whose files changed since that ref
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { compare, dependencies, git, inRange, ROOT } from './lib.mjs';

const PLUGINS = join(ROOT, 'plugins');
/** Bundled third-party code is checked at its source, not here. */
const GENERATED = /(^|\/)(dist|node_modules|results)\//;
/** Plugins made for DevDigest. All others must work in a repository without any DevDigest file. */
const DEVDIGEST_ONLY = new Set(['pr-self-review', 'devdigest-mcp']);
/** The name may appear where the origin or the history of a plugin is explained. */
const MAY_NAME_DEVDIGEST = /(^|\/)(README|CHANGELOG|COMPATIBILITY|THIRD_PARTY_NOTICES)\.md$/;
const SECRETS = /\b(sk-(ant|or|proj)-[\w-]{16,}|gh[pousr]_\w{30,}|github_pat_\w{30,}|AKIA[0-9A-Z]{16}|xox[abprs]-[\w-]{10,})|-----BEGIN [A-Z ]*PRIVATE KEY-----/;
/** A home folder of a real person; `<you>`, `you` and `user` are placeholders. */
const HOME_PATH = /(?:[A-Za-z]:[\\/]+Users[\\/]+|\/Users\/|\/home\/)(?!you\b|user\b|me\b|runner\b|node\b|app\b|<|\$|\*)[A-Za-z][\w.-]*[\\/]/;
/** @type {string[]} */
const errors = [];

const posix = (/** @type {string} */ file) => relative(ROOT, file).replace(/\\/g, '/');
const json = (/** @type {string} */ file) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    errors.push(`${posix(file)}: ${err instanceof Error ? err.message : err}`);
    return {};
  }
};

/**
 * List all files below a folder.
 * @param {string} dir Absolute folder.
 * @returns {string[]} Absolute file paths.
 */
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name === 'node_modules' || e.name === '.git') return [];
    return e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)];
  });
}

const catalog = json(join(ROOT, '.claude-plugin', 'marketplace.json'));
const folders = readdirSync(PLUGINS, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
const entries = new Map((catalog.plugins ?? []).map((/** @type {any} */ p) => [p.name, p]));
if (folders.length === 0) errors.push('plugins/: no plugins found');
for (const name of entries.keys()) if (!folders.includes(name)) errors.push(`marketplace.json: "${name}" has no folder in plugins/`);

for (const [old, now] of Object.entries(catalog.renames ?? {})) {
  if (now !== null && !folders.includes(now)) errors.push(`marketplace.json: renames: "${old}" points to "${now}", which is not a plugin`);
  if (folders.includes(old)) errors.push(`marketplace.json: renames: "${old}" still exists`);
}

/** Manifest and components of every plugin, for the checks across plugins. */
const plugins = new Map(folders.map((name) => {
  const list = (/** @type {string} */ sub) => (existsSync(join(PLUGINS, name, sub)) ? readdirSync(join(PLUGINS, name, sub)).map((f) => f.replace(/\.md$/, '')) : []);
  return [name, { manifest: json(join(PLUGINS, name, '.claude-plugin', 'plugin.json')), parts: [...list('skills'), ...list('agents')] }];
}));

for (const [name, { manifest, parts }] of plugins) {
  const dir = join(PLUGINS, name);
  const entry = entries.get(name);
  if (!entry) errors.push(`marketplace.json: plugins/${name} is not listed`);
  else {
    if (entry.source !== `./plugins/${name}`) errors.push(`marketplace.json: ${name}: source must be ./plugins/${name}`);
    if ('version' in entry) errors.push(`marketplace.json: ${name}: keep the version only in plugin.json`);
    if (entry.description !== manifest.description) errors.push(`marketplace.json: ${name}: description differs from plugin.json`);
  }
  if (!/^[a-z][a-z0-9-]*$/.test(name)) errors.push(`plugins/${name}: use lower-case letters, digits and hyphens in the name`);
  if (manifest.name !== name) errors.push(`plugins/${name}: plugin.json name is "${manifest.name}"`);
  if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(manifest.version ?? '')) errors.push(`plugins/${name}: plugin.json needs a semver version`);
  for (const dep of dependencies(manifest)) {
    const version = plugins.get(dep.name)?.manifest.version;
    if (!version) errors.push(`plugins/${name}: dependency "${dep.name}" is not in this marketplace`);
    else if (!dep.version || inRange(version, dep.version) === null) errors.push(`plugins/${name}: dependency "${dep.name}" needs a range such as "^1.0.0"`);
    else if (!inRange(version, dep.version)) errors.push(`plugins/${name}: dependency "${dep.name}" ${dep.version} does not accept the current ${version}`);
  }
  const changelog = existsSync(join(dir, 'CHANGELOG.md')) ? readFileSync(join(dir, 'CHANGELOG.md'), 'utf8') : '';
  if (changelog && !changelog.includes(`\n## ${manifest.version} - `)) errors.push(`plugins/${name}: CHANGELOG.md has no entry for ${manifest.version}`);
  for (const file of ['README.md', 'LICENSE', 'CHANGELOG.md', 'COMPATIBILITY.md']) if (!existsSync(join(dir, file))) errors.push(`plugins/${name}: ${file} is missing`);

  const readme = existsSync(join(dir, 'README.md')) ? readFileSync(join(dir, 'README.md'), 'utf8') : '';
  for (const part of parts) if (!readme.includes(`\`${part}\``)) errors.push(`plugins/${name}: README.md does not mention \`${part}\``);

  for (const config of [join(dir, 'hooks', 'hooks.json'), join(dir, '.mcp.json')].filter(existsSync)) {
    for (const [, path] of JSON.stringify(json(config)).matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([^"\\]+)/g)) {
      if (!existsSync(join(dir, path))) errors.push(`${posix(config)}: ${path} does not exist`);
    }
  }
}

const files = walk(ROOT).filter((f) => !GENERATED.test(posix(f)) && !posix(f).startsWith('.git/'));
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  const published = /^(plugins|docs|evals)\//.test(posix(file)) || /^[^/]+\.md$/.test(posix(file));
  if (published && /\p{Script=Cyrillic}/u.test(text)) errors.push(`${posix(file)}: contains Cyrillic text; plugins and docs are in English`);
  if (SECRETS.test(text)) errors.push(`${posix(file)}: looks like it contains a secret`);
  if (published && HOME_PATH.test(text)) errors.push(`${posix(file)}: contains a path to a home folder (${HOME_PATH.exec(text)?.[0]})`);
  const owner = /^plugins\/([^/]+)\//.exec(posix(file))?.[1];
  if (owner && !DEVDIGEST_ONLY.has(owner) && !MAY_NAME_DEVDIGEST.test(posix(file))) {
    const hit = text.split('\n').find((line) => /dev-?digest|reviewer-core/i.test(line) && !/^Based on the /.test(line));
    if (hit) errors.push(`${posix(file)}: names DevDigest, but the plugin must work in any repository: ${hit.trim().slice(0, 80)}`);
  }
  if (owner && !file.endsWith('CHANGELOG.md')) {
    for (const [ref, other, part] of text.matchAll(/(?<![\w@/.-])([a-z][\w-]*):([a-z][\w-]*)(?![\w/])/g)) {
      const target = plugins.get(other);
      if (!target) continue;
      if (!target.parts.includes(part)) errors.push(`${posix(file)}: "${ref}" does not exist`);
      else if (/\/(agents|skills|hooks)\//.test(posix(file)) && other !== owner && !dependencies(plugins.get(owner)?.manifest).some((d) => d.name === other) && other !== 'pr-self-review') {
        errors.push(`${posix(file)}: uses "${ref}", but ${other} is not a dependency`);
      }
    }
  }
  // `claude plugin eval` rejects a plugin when a case does not name its dependencies as well.
  if (/(^|\/)evals\/.*\/prompt\.md$/.test(posix(file))) {
    const named = JSON.parse(/^plugins: (\[.*\])$/m.exec(text)?.[1] ?? '[]').map((/** @type {string} */ p) => posix(resolve(dirname(file), p)).replace('plugins/', ''));
    const tested = named.length > 0 ? named : [owner];
    for (const name of tested) {
      if (!plugins.has(name)) errors.push(`${posix(file)}: plugins: "${name}" does not exist`);
      for (const dep of dependencies(plugins.get(name)?.manifest ?? {})) if (!tested.includes(dep.name)) errors.push(`${posix(file)}: ${name} needs ${dep.name} in "plugins"${owner ? '; move the eval to evals/ in the repository root' : ''}`);
    }
  }
  if (!owner && !/^((docs|evals)\/|[^/]+\.md$)/.test(posix(file))) continue;
  if (/\.claude\/skills\/[\w-]+\/scripts\//.test(text)) errors.push(`${posix(file)}: script path points to .claude/skills; use \${CLAUDE_SKILL_DIR} or \${CLAUDE_PLUGIN_ROOT}`);
  if (!file.endsWith('.md') || /[\\/](graders|assets)[\\/]/.test(file)) continue;
  const header = /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '';
  const bad = header.split('\n').find((line) => /^[\w-]+: [^"'>|[{].*(: | #)/.test(line));
  if (bad) errors.push(`${posix(file)}: quote the value of "${bad.split(':')[0]}"; older Claude Code versions reject ": " and " #" in it`);
  for (const [, link] of text.replace(/```[\s\S]*?```/g, '').matchAll(/\]\((?!https?:|#|mailto:)([^)\s#]+)/g)) {
    if (!existsSync(resolve(dirname(file), link))) errors.push(`${posix(file)}: broken link ${link}`);
  }
}

for (const line of git('ls-files', '-s', '--', 'plugins/*/bin/*').split('\n').filter(Boolean)) {
  if (!line.startsWith('100755')) errors.push(`${line.split('\t')[1]}: not executable; run git update-index --chmod=+x on it`);
}
for (const line of git('ls-files', '--eol').split('\n').filter(Boolean)) {
  if (/^i\/(crlf|mixed)/.test(line)) errors.push(`${line.split('\t')[1]}: committed with CRLF line endings`);
}

const base = process.argv.includes('--base') ? process.argv[process.argv.indexOf('--base') + 1] : null;
if (base) {
  for (const name of folders) {
    const manifest = `plugins/${name}/.claude-plugin/plugin.json`;
    if (git('diff', '--name-only', `${base}...HEAD`, '--', `plugins/${name}`).trim() === '') continue;
    const old = spawnSync('git', ['show', `${base}:${manifest}`], { cwd: ROOT, encoding: 'utf8' });
    if (old.status !== 0) continue;
    const [before, after] = [JSON.parse(old.stdout).version, json(join(ROOT, manifest)).version];
    if (compare(after, before) <= 0) errors.push(`plugins/${name}: files changed but the version is still ${after} (was ${before}); users would keep the old copy`);
  }
}

if (errors.length > 0) {
  for (const e of errors) console.error(`${process.env.GITHUB_ACTIONS ? '::error::' : '✘ '}${e}`);
  process.exit(1);
}
console.log(`✔ ${folders.length} plugins, ${files.length} files checked`);
