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

const ROOT = resolve(import.meta.dirname, '..');
const PLUGINS = join(ROOT, 'plugins');
/** Bundled third-party code is checked at its source, not here. */
const GENERATED = /(^|\/)(dist|node_modules)\//;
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
const git = (/** @type {string[]} */ ...args) => {
  const res = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });
  if (res.status !== 0) throw new Error(`git ${args.join(' ')}: ${res.stderr}`);
  return res.stdout;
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

/**
 * Compare two release versions.
 * @param {string} a Version `x.y.z`.
 * @param {string} b Version `x.y.z`.
 * @returns {number} Positive when `a` is higher.
 */
function compare(a, b) {
  const [x, y] = [a, b].map((v) => v.split('-')[0].split('.').map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

const catalog = json(join(ROOT, '.claude-plugin', 'marketplace.json'));
const folders = readdirSync(PLUGINS, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
const entries = new Map((catalog.plugins ?? []).map((/** @type {any} */ p) => [p.name, p]));
if (folders.length === 0) errors.push('plugins/: no plugins found');
for (const name of entries.keys()) if (!folders.includes(name)) errors.push(`marketplace.json: "${name}" has no folder in plugins/`);

for (const name of folders) {
  const dir = join(PLUGINS, name);
  const manifest = json(join(dir, '.claude-plugin', 'plugin.json'));
  const entry = entries.get(name);
  if (!entry) errors.push(`marketplace.json: plugins/${name} is not listed`);
  else {
    if (entry.source !== `./plugins/${name}`) errors.push(`marketplace.json: ${name}: source must be ./plugins/${name}`);
    if ('version' in entry) errors.push(`marketplace.json: ${name}: keep the version only in plugin.json`);
    if (entry.description !== manifest.description) errors.push(`marketplace.json: ${name}: description differs from plugin.json`);
  }
  if (manifest.name !== name) errors.push(`plugins/${name}: plugin.json name is "${manifest.name}"`);
  if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(manifest.version ?? '')) errors.push(`plugins/${name}: plugin.json needs a semver version`);
  for (const dep of manifest.dependencies ?? []) {
    const id = typeof dep === 'string' ? dep : dep.name;
    if (!folders.includes(id)) errors.push(`plugins/${name}: dependency "${id}" is not in this marketplace`);
  }
  for (const file of ['README.md', 'LICENSE']) if (!existsSync(join(dir, file))) errors.push(`plugins/${name}: ${file} is missing`);

  const readme = existsSync(join(dir, 'README.md')) ? readFileSync(join(dir, 'README.md'), 'utf8') : '';
  const skills = existsSync(join(dir, 'skills')) ? readdirSync(join(dir, 'skills')) : [];
  const agents = existsSync(join(dir, 'agents')) ? readdirSync(join(dir, 'agents')).map((f) => f.replace(/\.md$/, '')) : [];
  for (const part of [...skills, ...agents]) if (!readme.includes(`\`${part}\``)) errors.push(`plugins/${name}: README.md does not mention \`${part}\``);

  for (const config of [join(dir, 'hooks', 'hooks.json'), join(dir, '.mcp.json')].filter(existsSync)) {
    for (const [, path] of JSON.stringify(json(config)).matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([^"\\]+)/g)) {
      if (!existsSync(join(dir, path))) errors.push(`${posix(config)}: ${path} does not exist`);
    }
  }
}

const files = walk(ROOT).filter((f) => !GENERATED.test(posix(f)) && !posix(f).startsWith('.git/'));
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  const published = posix(file).startsWith('plugins/') || /^[^/]+\.md$/.test(posix(file));
  if (published && /\p{Script=Cyrillic}/u.test(text)) errors.push(`${posix(file)}: contains Cyrillic text; plugins and docs are in English`);
  if (!posix(file).startsWith('plugins/')) continue;
  if (/\.claude\/skills\/[\w-]+\/scripts\//.test(text)) errors.push(`${posix(file)}: script path points to .claude/skills; use \${CLAUDE_SKILL_DIR} or \${CLAUDE_PLUGIN_ROOT}`);
  if (!file.endsWith('.md') || /[\\/](graders|assets)[\\/]/.test(file)) continue;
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
