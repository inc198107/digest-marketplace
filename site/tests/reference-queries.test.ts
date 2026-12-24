import { performance } from 'node:perf_hooks';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { buildCatalog, REPOSITORY } from '../build/catalog.mjs';
import vocabulary from '../search-vocabulary.json';
import { CatalogSearch } from '../src/search';
import type { CatalogData, SearchDocs } from '../src/types';
import { computeView, EMPTY_VIEW, facetValues } from '../src/view';

/** These run against the real content of the repository, so a change of a skill can break them. */
const built = buildCatalog({ root: REPOSITORY, repo: 'owner/name' });
const { artifacts } = built.catalog as CatalogData;
const search = new CatalogSearch(artifacts, built.search as SearchDocs[]);
const known = facetValues(artifacts);
const results = (query: string) => computeView({ ...EMPTY_VIEW, query }, artifacts, known, search).results.map(({ artifact }) => `${artifact.type}:${artifact.name}`);

describe('reference queries (AC-20)', () => {
  it.each(vocabulary.referenceQueries)('$query → $expect', ({ query, expect: expected }) => {
    expect(results(query).slice(0, 3)).toContain(expected);
  });
});

describe('limits', () => {
  it('answers a query within 100 ms with 100 artifacts', () => {
    const copies = Array.from({ length: Math.ceil(100 / artifacts.length) }, (_, i) => i);
    const many = copies.flatMap((i) => artifacts.map((a) => ({ ...a, id: `${i}/${a.id}` })));
    const docs = copies.flatMap((i) => (built.search as SearchDocs[]).map((entry) => ({ ...entry, id: `${i}/${entry.id}` })));
    const large = new CatalogSearch(many, docs);
    const times = vocabulary.referenceQueries.map(({ query }) => {
      const start = performance.now();
      const { results: found } = computeView({ ...EMPTY_VIEW, query }, many, known, large);
      found.filter((match) => match.docsOnly).forEach((match) => large.fragment(match));
      return performance.now() - start;
    });
    expect(many.length).toBeGreaterThanOrEqual(100);
    expect(Math.max(...times)).toBeLessThan(100);
  });

  it('keeps the search data within 300 KB compressed for up to 50 artifacts', () => {
    if (artifacts.length <= 50) expect(gzipSync(built.searchJson).length).toBeLessThanOrEqual(300 * 1024);
  });
});
