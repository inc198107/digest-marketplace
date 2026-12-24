import MiniSearch from 'minisearch';
import vocabulary from '../search-vocabulary.json';
import type { Artifact, ArtifactType, SearchDocs } from './types';

export const MAX_QUERY_LENGTH = 200;
const PREFIX_FROM = 3;
const FUZZY_FROM = 5;
/** Longest ending after the stem of a Ukrainian word, for example "міграц" + "іями". */
const MAX_ENDING = 4;
/** Fields in the order they count for ranking. */
const FIELDS = ['name', 'keywords', 'description', 'docs'] as const;
const DOCS_FIELD = FIELDS.indexOf('docs');

const TERMS = Object.entries(vocabulary.terms) as [string, string[]][];
const FILLER = new Set(vocabulary.filler);
const TYPES = Object.entries(vocabulary.types) as [ArtifactType, { words: string[]; stems: string[] }][];

/** One word of the query with the English terms the vocabulary lists for it. */
export interface Term {
  word: string;
  english: string[];
}

export interface ParsedQuery {
  terms: Term[];
  /** Type named in the query, such as "skill" in "a skill for code review". */
  type: ArtifactType | null;
}

export interface Match {
  artifact: Artifact;
  /** Matched words of the artifact, in their normalized form. */
  words: Set<string>;
  /** The artifact matches only in its documentation. */
  docsOnly: boolean;
}

export const normalize = (text: string): string => text.normalize('NFC').toLowerCase().replace(/[’ʼ`´]/g, "'");

/** Hyphens and other punctuation separate words; an apostrophe inside a word does not. */
export const WORD = /[\p{L}\p{N}]+(?:['’ʼ`´][\p{L}\p{N}]+)*/gu;
export const toWords = (text: string): string[] => text.match(WORD)?.map(normalize) ?? [];

const isInflected = (word: string, stem: string) => word.startsWith(stem) && word.length - stem.length <= MAX_ENDING;

function typeOf(word: string): ArtifactType | null {
  return TYPES.find(([, { words, stems }]) => words.includes(word) || stems.some((stem) => isInflected(word, stem)))?.[0] ?? null;
}

function toTerm(word: string): Term {
  const english = TERMS.filter(([stem]) => isInflected(word, normalize(stem))).flatMap(([, terms]) => terms);
  const type = typeOf(word);
  if (type && type !== word) english.push(type);
  return { word, english: [...new Set(english)] };
}

/** Split a query into search words: filler words are dropped, and a type word becomes a filter. */
export function parseQuery(query: string): ParsedQuery {
  const words = toWords(query.slice(0, MAX_QUERY_LENGTH)).filter((word) => !FILLER.has(word));
  const typeAt = words.findIndex((word) => typeOf(word) !== null);
  // A type word alone is ordinary text: there is nothing else to search for.
  if (typeAt === -1 || words.length === 1) return { terms: words.map(toTerm), type: null };
  return { terms: words.filter((_, i) => i !== typeAt).map(toTerm), type: typeOf(words[typeAt]!) };
}

/** The order of the full list: plugins first, then everything else, both by name (AC-21). */
export function byName(a: Artifact, b: Artifact): number {
  return Number(a.type !== 'plugin') - Number(b.type !== 'plugin') || compareNames(a, b);
}

const compareNames = (a: Artifact, b: Artifact) => a.name.localeCompare(b.name, 'en') || a.plugin.localeCompare(b.plugin, 'en');

export class CatalogSearch {
  readonly #index: MiniSearch;
  readonly #artifacts: Map<string, Artifact>;
  readonly #docs: Map<string, SearchDocs['docs']>;

  constructor(artifacts: Artifact[], docs: SearchDocs[]) {
    this.#artifacts = new Map(artifacts.map((artifact) => [artifact.id, artifact]));
    this.#docs = new Map(docs.map((entry) => [entry.id, entry.docs]));
    this.#index = new MiniSearch({ fields: [...FIELDS], tokenize: toWords, processTerm: (term) => term });
    this.#index.addAll(artifacts.map((artifact) => ({
      id: artifact.id,
      name: artifact.name,
      keywords: artifact.keywords.join(' '),
      description: artifact.description,
      docs: (this.#docs.get(artifact.id) ?? []).map(([, text]) => text).join('\n'),
    })));
  }

  /**
   * Artifacts that match at least one word, best first: more matched words, then the better field, then name (AC-19).
   */
  find(terms: Term[]): Match[] {
    const found = new Map<string, { words: Set<string>; fields: number[] }>();
    for (const { word, english } of terms) {
      const results = this.#index.search({
        combineWith: 'OR',
        queries: [
          { queries: [word], prefix: word.length >= PREFIX_FROM, fuzzy: word.length >= FUZZY_FROM ? 1 : false },
          // Terms of the vocabulary are spelled correctly, so they need no tolerance for typing errors.
          { queries: english, combineWith: 'OR', prefix: true, fuzzy: false },
        ],
      });
      for (const result of results) {
        const entry = found.get(result.id) ?? { words: new Set<string>(), fields: [] };
        Object.keys(result.match).forEach((matched) => entry.words.add(matched));
        entry.fields.push(Math.min(...Object.values(result.match).flat().map((field) => FIELDS.indexOf(field as (typeof FIELDS)[number]))));
        found.set(result.id, entry);
      }
    }
    return [...found]
      .map(([id, { words, fields }]) => ({
        artifact: this.#artifacts.get(id)!,
        words,
        count: fields.length,
        best: Math.min(...fields),
        total: fields.reduce((sum, field) => sum + field, 0),
      }))
      .sort((a, b) => b.count - a.count || a.best - b.best || a.total - b.total || compareNames(a.artifact, b.artifact))
      .map(({ artifact, words, best }) => ({ artifact, words, docsOnly: best === DOCS_FIELD }));
  }

  /** The place in the documentation where a match is, for cards that match nowhere else (AC-24). */
  fragment({ artifact, words }: Match): { file: string; text: string } | null {
    for (const [file, text] of this.#docs.get(artifact.id) ?? []) {
      for (const match of text.matchAll(WORD)) {
        if (words.has(normalize(match[0]))) return { file, text: excerpt(text, match.index, 200) };
      }
    }
    return null;
  }
}

/** Cut a text to about `max` characters around a position, at word boundaries. */
export function excerpt(text: string, at: number, max: number): string {
  if (text.length <= max) return text;
  let from = 0;
  if (at > Math.max(0, max - 40)) {
    const space = text.indexOf(' ', Math.max(0, at - 70));
    // Inside a long address there is no space before the match, so the text starts at the match itself.
    from = space === -1 || space >= at ? at : space + 1;
  }
  const end = from + max;
  const cut = text.slice(from, end);
  const tail = end < text.length ? `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 1)).replace(/[\s,;:.—-]+$/, '')}…` : cut;
  return (from > 0 ? '… ' : '') + tail;
}

/** Shorten a description, keeping the first matched word visible. */
export function shorten(text: string, words: Set<string>, max: number): string {
  const first = words.size > 0 ? [...text.matchAll(WORD)].find((match) => words.has(normalize(match[0]))) : undefined;
  return excerpt(text, first?.index ?? 0, max);
}

/** Split a text into matched and other parts, for highlighting. */
export function highlight(text: string, words: Set<string>): { text: string; match: boolean }[] {
  const parts: { text: string; match: boolean }[] = [];
  let last = 0;
  for (const match of text.matchAll(WORD)) {
    if (!words.has(normalize(match[0]))) continue;
    if (match.index > last) parts.push({ text: text.slice(last, match.index), match: false });
    parts.push({ text: match[0], match: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), match: false });
  return parts;
}
