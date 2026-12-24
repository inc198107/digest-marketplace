import { useEffect, useMemo, useState } from 'react';
import { CatalogSearch, MAX_QUERY_LENGTH, type Match } from '../search';
import { newIssueUrl, siteUrl } from '../site';
import { strings } from '../strings';
import type { CatalogData, SearchDocs } from '../types';
import {
  changeQuery, computeView, EMPTY_VIEW, FACETS, facetValues, readAddress, toggleFilter, writeAddress, type Facet, type ViewState,
} from '../view';
import { Card } from './Card';
import { filterLabel, Filters } from './Filters';
import { Header } from './Header';
import { Icon } from './Icon';

const DESCRIPTION_IN_LIST = 150;
const DESCRIPTION_IN_RESULTS = 230;

type Loading = { status: 'loading' | 'failed'; search: null } | { status: 'ready'; search: CatalogSearch };

export function CatalogPage({ catalog }: { catalog: CatalogData }) {
  const { artifacts, repo, marketplace } = catalog;
  const known = useMemo(() => facetValues(artifacts), [artifacts]);
  // The prepared page shows the full list, so the address is read only after it is taken over.
  const [state, setState] = useState<ViewState | null>(null);
  const [data, retry] = useSearchData(catalog);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    const read = () => setState(readAddress(window.location.search, known));
    read();
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, [known]);

  useEffect(() => {
    if (!state) return;
    const address = window.location.pathname + writeAddress(state);
    if (address !== window.location.pathname + window.location.search) window.history.replaceState(null, '', address);
  }, [state]);

  const current = state ?? EMPTY_VIEW;
  const view = useMemo(() => computeView(current, artifacts, known, data.search), [current, artifacts, known, data.search]);
  const change = (next: ViewState) => {
    setState(next);
    setAnnouncement('');
  };
  const toggle = (facet: Facet, value: string) => change(toggleFilter(current, facet, value, view.inferredType));
  const clearFilters = () => change({ ...current, selected: EMPTY_VIEW.selected, anyType: current.anyType || view.inferredType !== null });

  const chips = FACETS.flatMap((facet) => view.active[facet].map((value) => ({ facet, value, label: filterLabel(facet, value) })));
  const query = current.query.trim();
  const waiting = view.searching && data.status === 'loading';

  return (
    <>
      <Header marketplace={marketplace} corner={<a className="corner-link" href={`https://github.com/${repo}`}>{strings.site.github}</a>}>
        <div className="intro">
          <h1>{strings.search.heading}</h1>
          <form className="search" role="search" action={siteUrl()} onSubmit={(event) => event.preventDefault()}>
            <label htmlFor="q">{strings.search.label}</label>
            <div className="search-box">
              <Icon name="search" size={20} />
              <input
                id="q" name="q" type="search" autoComplete="off" maxLength={MAX_QUERY_LENGTH} placeholder={strings.search.placeholder}
                value={current.query} onChange={(event) => change(changeQuery(current, event.target.value))}
              />
              {current.query && (
                <button type="button" className="search-clear" aria-label={strings.search.clear} onClick={() => {
                  change(changeQuery(current, ''));
                  document.getElementById('q')?.focus();
                }}>
                  <Icon name="close" size={20} />
                </button>
              )}
            </div>
            <noscript><p className="muted">{strings.search.needsScript}</p></noscript>
          </form>
        </div>
      </Header>

      <div className="wrap catalog">
        {data.status !== 'failed' && artifacts.length > 0 && <Filters view={view} activeCount={chips.length} onToggle={toggle} />}
        <main id="content" className="results" tabIndex={-1}>
          {data.status === 'failed' ? <LoadError onRetry={retry} /> : artifacts.length === 0 ? <EmptyMarketplace /> : (
            <>
              <div className="results-bar">
                <p aria-live="polite" className="results-count">
                  {waiting ? strings.search.loading
                    : view.searching ? strings.search.results(view.results.length) : strings.search.artifacts(view.results.length)}
                </p>
                {chips.map(({ facet, value, label }) => (
                  <button key={`${facet}:${value}`} type="button" className="button chip" aria-label={strings.filters.remove(label)} onClick={() => toggle(facet, value)}>
                    <span>{facet === 'type' && value === view.inferredType ? strings.filters.fromSearch(label) : label}</span>
                    <Icon name="close" size={12} />
                  </button>
                ))}
              </div>
              {view.searching && view.english.length > 0 && (
                <p className="results-note">{strings.search.alsoEnglish} <span className="strong">{strings.list(view.english)}</span></p>
              )}
              {!waiting && view.results.length > 0 && (
                <Results results={view.results} searching={view.searching} search={data.search} repo={repo} onCopied={setAnnouncement} />
              )}
              {!waiting && view.results.length === 0 && (
                <NothingFound query={query} filters={chips.map((chip) => chip.label)} repo={repo} onClear={clearFilters} />
              )}
            </>
          )}
        </main>
      </div>
      <p role="status" className="visually-hidden">{announcement}</p>
    </>
  );
}

interface ResultsProps {
  results: Match[];
  searching: boolean;
  search: CatalogSearch | null;
  repo: string;
  onCopied: (message: string) => void;
}

function Results({ results, searching, search, repo, onCopied }: ResultsProps) {
  const card = (match: Match) => (
    <Card
      key={match.artifact.id} artifact={match.artifact} repo={repo} words={match.words} onCopied={onCopied}
      descriptionLength={searching ? DESCRIPTION_IN_RESULTS : DESCRIPTION_IN_LIST}
      fragment={match.docsOnly ? (search?.fragment(match) ?? null) : null}
    />
  );
  if (searching) {
    return (
      <section>
        <h2 className="visually-hidden">{strings.search.resultsHeading}</h2>
        <div className="cards">{results.map(card)}</div>
      </section>
    );
  }
  return [
    { title: strings.search.pluginsGroup, items: results.filter((r) => r.artifact.type === 'plugin') },
    { title: strings.search.contentsGroup, items: results.filter((r) => r.artifact.type !== 'plugin') },
  ].filter((group) => group.items.length > 0).map((group) => (
    <section key={group.title} className="group">
      <h2>{group.title}</h2>
      <div className="cards cards-grid">{group.items.map(card)}</div>
    </section>
  ));
}

function NothingFound({ query, filters, repo, onClear }: { query: string; filters: string[]; repo: string; onClear: () => void }) {
  return (
    <section className="panel">
      <h2>{query ? strings.empty.query(query) : strings.empty.filters}</h2>
      {filters.length > 0 && (
        <div className="panel-row">
          <p>{strings.filters.only} <strong>{strings.list(filters)}</strong>.</p>
          <button type="button" className="button" onClick={onClear}>{strings.filters.clear}</button>
        </div>
      )}
      <p>{strings.empty.suggest}</p>
      <a className="button button-primary" href={newIssueUrl(repo, strings.empty.issueTitle(query))} target="_blank" rel="noopener">
        {strings.empty.suggestAction}
      </a>
      <p className="muted small">{strings.empty.suggestNote}</p>
    </section>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <section role="alert" className="panel panel-alert">
      <h2>{strings.failed.title}</h2>
      <p>{strings.failed.note}</p>
      <button type="button" className="button button-primary" onClick={onRetry}>{strings.failed.retry}</button>
    </section>
  );
}

function EmptyMarketplace() {
  return (
    <section className="panel">
      <h2>{strings.empty.marketplace}</h2>
      <p>{strings.empty.marketplaceNote}</p>
    </section>
  );
}

/** Load the documentation text and build the search index in the browser. */
function useSearchData({ artifacts, searchData }: CatalogData): [Loading, () => void] {
  const [data, setData] = useState<Loading>({ status: 'loading', search: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch(siteUrl(searchData), { signal: controller.signal, cache: attempt > 0 ? 'reload' : 'default' })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<SearchDocs[]>;
      })
      .then((docs) => setData({ status: 'ready', search: new CatalogSearch(artifacts, docs) }))
      .catch(() => {
        if (!controller.signal.aborted) setData({ status: 'failed', search: null });
      });
    return () => controller.abort();
  }, [artifacts, searchData, attempt]);
  return [data, () => {
    setData({ status: 'loading', search: null });
    setAttempt(attempt + 1);
  }];
}
