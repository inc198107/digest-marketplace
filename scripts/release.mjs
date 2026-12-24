#!/usr/bin/env node
/**
 * Tag every plugin whose current version has no release tag yet, dependencies first.
 *
 * Usage: node scripts/release.mjs [--push]
 *   without --push   only list what would be tagged
 *   --push           create the tags with `claude plugin tag` and push them to origin
 */
import { spawnSync } from 'node:child_process';
import { git, manifests, ROOT } from './lib.mjs';

const push = process.argv.includes('--push');
const fail = (/** @type {string} */ message) => {
  console.error(`✘ ${message}`);
  process.exit(1);
};

git('fetch', '--quiet', '--tags', 'origin', 'main');
if (push) {
  if (git('rev-parse', 'HEAD') !== git('rev-parse', 'FETCH_HEAD')) fail('HEAD is not the latest origin/main; release only merged commits');
  if (git('status', '--porcelain', '--untracked-files=no').trim()) fail('commit or discard your changes first');
}

const pending = manifests().filter((m) => !git('tag', '--list', `${m.name}--v${m.version}`).trim());
if (pending.length === 0) console.log('✔ every current version has its tag');
for (const { name, version } of pending) {
  if (!push) {
    console.log(`would tag ${name}--v${version}`);
    continue;
  }
  // On Windows `claude` can be a .cmd file, which needs a shell. The names are checked by validate.mjs.
  const res = spawnSync(`claude plugin tag plugins/${name} --push`, { cwd: ROOT, stdio: 'inherit', shell: true });
  if (res.status !== 0) fail(`${name}--v${version} was not released; the plugins listed before it are`);
}
