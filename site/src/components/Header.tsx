import type { ReactNode } from 'react';
import { siteUrl } from '../site';
import { strings } from '../strings';
import { Icon } from './Icon';

/** `corner` is the link on the right: GitHub on the catalog, the search on artifact pages. */
export function Header({ marketplace, corner, children }: { marketplace: string; corner?: ReactNode; children?: ReactNode }) {
  return (
    <>
      <a className="skip" href="#content">{strings.site.skip}</a>
      <header className="header">
        <div className="wrap header-inner">
          <div className="header-bar">
            <a className="brand" href={siteUrl()}>{marketplace}</a>
            {corner}
          </div>
          {children}
        </div>
      </header>
    </>
  );
}

export function SearchLink() {
  return (
    <a className="search-link" href={siteUrl()}>
      <Icon name="search" size={18} />
      <span>{strings.search.back}</span>
    </a>
  );
}
