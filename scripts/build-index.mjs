#!/usr/bin/env node
/**
 * Read the marketplace and write the data of the catalog site.
 *
 * Usage: node scripts/build-index.mjs [--root <repository>] [--out <site folder>]
 *
 * Writes src/generated/catalog.json (cards), src/generated/pages.json (artifact pages) and
 * public/search-data.<hash>.json (documentation text). None of them is committed.
 * The site dependencies must be installed first: npm ci in site/.
 */
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { buildCatalog, CatalogError, writeCatalog } from '../site/build/catalog.mjs';
import { repoSlug } from '../site/build/repo.mjs';

const here = resolve(import.meta.dirname, '..');
const { values } = parseArgs({ options: { root: { type: 'string' }, out: { type: 'string' } } });
const root = resolve(values.root ?? here);
const out = resolve(values.out ?? join(here, 'site'));

try {
  const built = buildCatalog({ root, repo: repoSlug(root) });
  const { searchBytes } = writeCatalog(built, out);
  for (const warning of built.warnings) console.warn(`${process.env.GITHUB_ACTIONS ? '::warning::' : '! '}${warning}`);
  console.log(`✔ ${built.catalog.artifacts.length} artifacts, search data ${Math.ceil(searchBytes / 1024)} KB compressed`);
} catch (error) {
  if (!(error instanceof CatalogError)) throw error;
  for (const problem of error.problems) console.error(`${process.env.GITHUB_ACTIONS ? '::error::' : '✘ '}${problem}`);
  process.exit(1);
}
