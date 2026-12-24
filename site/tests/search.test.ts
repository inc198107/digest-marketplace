import { describe, expect, it } from 'vitest';
import { CatalogSearch, excerpt, highlight, parseQuery } from '../src/search';
import type { Artifact, SearchDocs } from '../src/types';
import { changeQuery, computeView, EMPTY_VIEW, facetValues, readAddress, toggleFilter, writeAddress, type ViewState } from '../src/view';

const artifact = (name: string, fields: Partial<Artifact> = {}): Artifact => ({
  id: `kit/${fields.type ?? 'skill'}/${name}`, type: 'skill', name, plugin: 'kit', category: 'quality', keywords: [], description: 'Nothing special.', path: `plugins/kit/skills/${name}/`, ...fields,
});
const find = (query: string, artifacts: Artifact[], docs: SearchDocs[] = []) =>
  new CatalogSearch(artifacts, docs).find(parseQuery(query).terms).map((match) => match.artifact.name);

describe('matching', () => {
  it('looks in the name, keywords, description and documentation (AC-10)', () => {
    const artifacts = [artifact('walrus'), artifact('b', { keywords: ['walrus'] }), artifact('c', { description: 'A walrus.' }), artifact('d'), artifact('e')];
    expect(find('walrus', artifacts, [{ id: 'kit/skill/d', docs: [['SKILL.md', 'Feed the walrus.']] }])).toEqual(['walrus', 'b', 'c', 'd']);
  });

  it('ignores case and the kind of apostrophe, and splits hyphenated names (AC-12)', () => {
    const artifacts = [artifact('pr-self-review'), artifact('other', { description: "Рев'ю" })];
    expect(find('SELF Review', artifacts)).toContain('pr-self-review');
    expect(find('pr-self-review', artifacts)).toContain('pr-self-review');
    for (const query of ["рев'ю", 'рев’ю', 'ревʼю']) expect(find(query, artifacts)).toContain('other');
  });

  it('matches the beginning of a word from 3 characters (AC-13)', () => {
    const artifacts = [artifact('postgresql')];
    expect(find('pos', artifacts)).toEqual(['postgresql']);
    expect(find('po', artifacts)).toEqual([]);
  });

  it('forgives one wrong character from 5 characters (AC-14)', () => {
    const artifacts = [artifact('typescript'), artifact('test')];
    expect(find('typscript', artifacts)).toEqual(['typescript']);
    expect(find('tipscript', artifacts)).toEqual([]);
    expect(find('tesd', artifacts)).toEqual([]);
  });

  it('adds English terms for every form of a listed Ukrainian word (AC-15)', () => {
    const artifacts = [artifact('drizzle', { description: 'Plans a migration.' })];
    for (const query of ['міграція', 'міграції', 'міграцій', 'міграціями', 'МІГРАЦІЮ']) expect(find(query, artifacts), query).toEqual(['drizzle']);
    expect(find('мігрень', artifacts)).toEqual([]);
  });

  it('ignores filler words (AC-16)', () => {
    expect(parseQuery('I need a review for me')).toEqual({ terms: [{ word: 'review', english: [] }], type: null });
    expect(parseQuery('мені треба для').terms).toEqual([]);
  });

  it('turns a type word into a filter when there are other words (AC-17)', () => {
    expect(parseQuery('agent for plans')).toMatchObject({ type: 'agent', terms: [{ word: 'plans' }] });
    expect(parseQuery('скіл для безпеки')).toMatchObject({ type: 'skill', terms: [{ word: 'безпеки', english: ['security'] }] });
    expect(parseQuery('skill')).toMatchObject({ type: null, terms: [{ word: 'skill' }] });
  });

  it('orders by matched words, then field, then name (AC-19)', () => {
    const artifacts = [
      artifact('zeta', { description: 'code' }), artifact('alpha', { description: 'code' }),
      artifact('code'), artifact('both', { description: 'code review' }), artifact('key', { keywords: ['code'] }),
    ];
    expect(find('code review', artifacts)).toEqual(['both', 'code', 'key', 'alpha', 'zeta']);
  });

  it('uses only the first 200 characters', () => {
    expect(parseQuery(`${'x'.repeat(200)} walrus`).terms).toHaveLength(1);
  });

  it('never returns an artifact for words that are not in it', () => {
    expect(find('quantum', [artifact('a'), artifact('b')])).toEqual([]);
  });
});

describe('text of a card', () => {
  it('marks only the matched words, in their original form (AC-23)', () => {
    expect(highlight('Reviews code, then REVIEWS it', new Set(['reviews']))).toEqual([
      { text: 'Reviews', match: true }, { text: ' code, then ', match: false }, { text: 'REVIEWS', match: true }, { text: ' it', match: false },
    ]);
  });

  it('names the file and the place of a match in the documentation (AC-24)', () => {
    const search = new CatalogSearch([artifact('a')], [{ id: 'kit/skill/a', docs: [['SKILL.md', 'Nothing.'], ['references/notes.md', `${'filler '.repeat(60)}the zebra is here`]] }]);
    const [match] = search.find(parseQuery('zebra').terms);
    expect(match!.docsOnly).toBe(true);
    expect(search.fragment(match!)).toMatchObject({ file: 'references/notes.md', text: expect.stringContaining('the zebra is here') });
  });

  it('cuts long texts between words', () => {
    expect(excerpt('one two three four', 0, 10)).toBe('one two…');
  });

  it('keeps a match inside a long address visible', () => {
    const text = `See https://example.com/${'a/'.repeat(120)}zebra for more`;
    expect(excerpt(text, text.indexOf('zebra'), 200)).toBe('… zebra for more');
  });
});

describe('filters and address', () => {
  const artifacts = [
    artifact('kit', { id: 'kit/plugin/kit', type: 'plugin' }), artifact('review'), artifact('critic', { type: 'agent', description: 'A review agent.' }),
    artifact('tables', { id: 'data/skill/tables', plugin: 'data', category: 'backend' }),
  ];
  const known = facetValues(artifacts);
  const search = new CatalogSearch(artifacts, []);
  const view = (state: Partial<ViewState>) => computeView({ ...EMPTY_VIEW, ...state }, artifacts, known, search);
  const names = (state: Partial<ViewState>) => view(state).results.map((r) => r.artifact.name);

  it('shows plugins first and then everything by name (AC-21)', () => {
    expect(names({})).toEqual(['kit', 'critic', 'review', 'tables']);
    expect(names({ query: 'мені треба' })).toEqual(names({}));
  });

  it('counts what each value gives for the query and the other filters (AC-25, AC-26)', () => {
    const { facets } = view({ query: 'review', selected: { type: ['agent'], plugin: [], category: [] } });
    const counts = (facet: 'type' | 'plugin') => Object.fromEntries(facets[facet].map((o) => [o.value, o.count]));
    expect(counts('type')).toMatchObject({ plugin: 0, skill: 1, agent: 1 });
    expect(counts('plugin')).toEqual({ kit: 1, data: 0 });
  });

  it('has no category values when no plugin has a category', () => {
    expect(facetValues([artifact('a', { category: null })]).category).toEqual([]);
  });

  it('applies the type from the query until the visitor removes it (AC-17, AC-18)', () => {
    const state = { ...EMPTY_VIEW, query: 'agent for review' };
    expect(view(state)).toMatchObject({ inferredType: 'agent' });
    expect(names(state)).toEqual(['critic']);
    const removed = toggleFilter(state, 'type', 'agent', 'agent');
    expect(removed.query).toBe('agent for review');
    expect(names(removed)).toEqual(['review', 'critic']);
    expect(changeQuery(removed, 'agent for reviews').anyType).toBe(true);
    expect(changeQuery(removed, 'skill for review').anyType).toBe(false);
  });

  it('reproduces the state from the address (AC-27)', () => {
    const state: ViewState = { query: "рев'ю & код", selected: { type: ['skill', 'agent'], plugin: ['kit'], category: ['quality'] }, anyType: true };
    expect(readAddress(writeAddress(state), known)).toEqual(state);
    expect(writeAddress(EMPTY_VIEW)).toBe('');
  });

  it('ignores filter values the catalog does not have', () => {
    expect(readAddress('?type=robot&type=skill&plugin=gone&q=x', known)).toEqual({ query: 'x', selected: { type: ['skill'], plugin: [], category: [] }, anyType: false });
  });
});
