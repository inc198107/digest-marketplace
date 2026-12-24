import type { CatalogData } from './types';

/** Address of a page or file of the site. It works under a project path and at a domain root. */
export const siteUrl = (path = ''): string => import.meta.env.BASE_URL + path;

export const installCommand = ({ repo }: Pick<CatalogData, 'repo'>, plugin: string): string =>
  `/plugin install ${plugin} --marketplace ${repo}`;

/** For Claude Code before 2.1.275, which cannot add a marketplace and install from it in one command. */
export const olderInstallCommands = ({ repo, marketplace }: Pick<CatalogData, 'repo' | 'marketplace'>, plugin: string): [string, string] => [
  `/plugin marketplace add ${repo}`,
  `/plugin install ${plugin}@${marketplace}`,
];

export const newIssueUrl = (repo: string, title: string): string =>
  `https://github.com/${repo}/issues/new?title=${encodeURIComponent(title)}`;
