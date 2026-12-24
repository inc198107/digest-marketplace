import { MAX_QUERY_LENGTH } from '../search';
import { siteUrl } from '../site';
import { strings } from '../strings';
import { Header } from './Header';

/** Shown for old addresses. A plain form, so it works without JavaScript. */
export function NotFoundPage({ marketplace }: { marketplace: string }) {
  return (
    <>
      <Header marketplace={marketplace} />
      <main id="content" className="wrap intro not-found" tabIndex={-1}>
        <h1>{strings.notFound.title}</h1>
        <p>{strings.notFound.before}<a href={siteUrl()}>{strings.notFound.link}</a>{strings.notFound.after}</p>
        <form className="search" role="search" action={siteUrl()} method="get">
          <label htmlFor="q">{strings.search.label}</label>
          <div className="search-box">
            <input id="q" name="q" type="search" autoComplete="off" maxLength={MAX_QUERY_LENGTH} />
            <button type="submit" className="button button-dark">{strings.search.submit}</button>
          </div>
        </form>
      </main>
    </>
  );
}
