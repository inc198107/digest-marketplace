import type { ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { ArtifactPage } from './components/ArtifactPage';
import { CatalogPage } from './components/CatalogPage';
import { NotFoundPage } from './components/NotFoundPage';
import catalogJson from './generated/catalog.json';
import pagesJson from './generated/pages.json';
import { strings } from './strings';
import type { CatalogData, PageData } from './types';

const catalog = catalogJson as unknown as CatalogData;
const pages = new Map((pagesJson as unknown as PageData[]).map((page) => [page.id, page]));
const NOT_FOUND = '404.html';

export interface RenderedPage {
  title: string;
  description: string;
  html: string;
  /** Script that makes the page interactive, if it needs one. */
  entry: 'src/entry-catalog.tsx' | 'src/entry-artifact.tsx' | null;
}

/** Every page of the site, as addresses relative to it. The catalog itself is the empty one. */
export const pagePaths = (): string[] => ['', ...catalog.artifacts.map((artifact) => artifact.path), NOT_FOUND];

/** Render a page. An address the catalog does not have gives the "not found" page. */
export function renderPage(path: string): RenderedPage {
  const { marketplace } = catalog;
  const render = (element: ReactElement) => renderToString(element);
  const description = strings.site.description(marketplace);
  if (path === '') {
    return { title: strings.site.catalogTitle(marketplace), description, html: render(<CatalogPage catalog={catalog} />), entry: 'src/entry-catalog.tsx' };
  }
  const artifact = catalog.artifacts.find((a) => a.path === path);
  if (!artifact) {
    return { title: `${strings.notFound.title} · ${marketplace}`, description, html: render(<NotFoundPage marketplace={marketplace} />), entry: null };
  }
  const pluginPage = pages.get(`${artifact.plugin}/plugin/${artifact.plugin}`)!;
  return {
    title: strings.site.pageTitle(artifact.name, artifact.type, marketplace),
    description: artifact.description,
    html: render(<ArtifactPage artifact={artifact} page={pages.get(artifact.id)!} catalog={catalog} pluginPage={pluginPage} />),
    entry: 'src/entry-artifact.tsx',
  };
}
