import { byName, MAX_QUERY_LENGTH, parseQuery, type CatalogSearch, type Match } from './search';
import type { Artifact, ArtifactType } from './types';

export const FACETS = ['type', 'plugin', 'category'] as const;
export type Facet = (typeof FACETS)[number];
export type Selection = Record<Facet, string[]>;

/** What the visitor typed and selected. Everything here is part of the page address. */
export interface ViewState {
  query: string;
  selected: Selection;
  /** The visitor removed the type filter that came from the query. */
  anyType: boolean;
}

/** Value of `type` in the address that keeps the type word of the query from becoming a filter. */
const ANY_TYPE = 'any';
export const EMPTY_VIEW: ViewState = { query: '', selected: { type: [], plugin: [], category: [] }, anyType: false };

const TYPE_ORDER: ArtifactType[] = ['plugin', 'skill', 'agent', 'command', 'mcp'];

/** All filter values of the catalog, in the order they are shown. */
export function facetValues(artifacts: Artifact[]): Selection {
  return {
    type: TYPE_ORDER,
    plugin: [...new Set(artifacts.map((a) => a.plugin))].sort(),
    category: [...new Set(artifacts.flatMap((a) => a.category ?? []))].sort(),
  };
}

/** Read the state from a page address. Filter values the catalog does not have are ignored. */
export function readAddress(search: string, known: Selection): ViewState {
  const params = new URLSearchParams(search);
  const read = (facet: Facet) => [...new Set(params.getAll(facet))].filter((value) => known[facet].includes(value));
  return {
    query: (params.get('q') ?? '').slice(0, MAX_QUERY_LENGTH),
    selected: { type: read('type'), plugin: read('plugin'), category: read('category') },
    anyType: params.getAll('type').includes(ANY_TYPE),
  };
}

export function writeAddress({ query, selected, anyType }: ViewState): string {
  const params = new URLSearchParams();
  if (query.trim()) params.set('q', query.trim());
  if (anyType) params.append('type', ANY_TYPE);
  for (const facet of FACETS) for (const value of selected[facet]) params.append(facet, value);
  const text = params.toString();
  return text ? `?${text}` : '';
}

export interface FacetOption {
  value: string;
  count: number;
  active: boolean;
}

export interface View {
  /** The query has words to search for; without them the full list is shown. */
  searching: boolean;
  results: Match[];
  facets: Record<Facet, FacetOption[]>;
  /** Selected filters, plus the type that came from the query. */
  active: Selection;
  inferredType: ArtifactType | null;
  /** English terms the vocabulary added to the query. */
  english: string[];
}

/** Everything the catalog shows for a state. Before the search data is there, only the full list is known. */
export function computeView(state: ViewState, artifacts: Artifact[], known: Selection, search: CatalogSearch | null): View {
  const parsed = parseQuery(state.query);
  const searching = parsed.terms.length > 0;
  const inferredType = state.anyType || (parsed.type && state.selected.type.includes(parsed.type)) ? null : parsed.type;
  const active = inferredType ? { ...state.selected, type: [...state.selected.type, inferredType] } : state.selected;

  const all: Match[] = searching
    ? (search?.find(parsed.terms) ?? [])
    : [...artifacts].sort(byName).map((artifact) => ({ artifact, words: new Set<string>(), docsOnly: false }));
  const passes = (artifact: Artifact, except?: Facet) =>
    FACETS.every((facet) => facet === except || active[facet].length === 0 || active[facet].includes(artifact[facet] ?? ''));

  const options = (facet: Facet) => known[facet].map((value) => ({
    value,
    count: all.filter(({ artifact }) => artifact[facet] === value && passes(artifact, facet)).length,
    active: active[facet].includes(value),
  }));
  return {
    searching,
    results: all.filter(({ artifact }) => passes(artifact)),
    facets: { type: options('type'), plugin: options('plugin'), category: options('category') },
    active,
    inferredType,
    english: [...new Set(parsed.terms.flatMap((term) => term.english))],
  };
}

/** Select or clear one filter value. Clearing the type that came from the query keeps the query as it is. */
export function toggleFilter(state: ViewState, facet: Facet, value: string, inferredType: ArtifactType | null): ViewState {
  if (facet === 'type' && value === inferredType) return { ...state, anyType: true };
  const values = state.selected[facet];
  const next = values.includes(value) ? values.filter((v) => v !== value) : [...values, value];
  return { ...state, selected: { ...state.selected, [facet]: next } };
}

/** A new query can name a type again, so an earlier "any type" choice lasts only while that type stays. */
export function changeQuery(state: ViewState, query: string): ViewState {
  const kept = state.anyType && parseQuery(query).type === parseQuery(state.query).type;
  return { ...state, query, anyType: kept };
}
