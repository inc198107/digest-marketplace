import { spawnSync } from 'node:child_process';

/**
 * Find the GitHub repository the site is built for, so that no command or link has a fixed name in it.
 * @param {string} root Repository folder.
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {string} `owner/name`.
 */
export function repoSlug(root, env = process.env) {
  if (env.GITHUB_REPOSITORY) return env.GITHUB_REPOSITORY;
  const remote = spawnSync('git', ['remote', 'get-url', 'origin'], { cwd: root, encoding: 'utf8' });
  const match = /github\.com[/:]([^/\s]+\/[^/\s]+?)(?:\.git)?\/?\s*$/.exec(remote.stdout ?? '');
  if (!match) throw new Error('Cannot tell which GitHub repository this is. Set GITHUB_REPOSITORY=owner/name.');
  return match[1];
}

/**
 * The path a GitHub Pages project site is served under.
 * @param {string} root Repository folder.
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {string} For example `/digest-marketplace/`.
 */
export function siteBase(root, env = process.env) {
  return env.SITE_BASE ?? `/${repoSlug(root, env).split('/')[1]}/`;
}
