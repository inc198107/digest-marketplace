/** Check the finished site in site/dist: pages, links, outside requests and size. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { JSDOM } from 'jsdom';
import { REPOSITORY } from './catalog.mjs';
import { siteBase } from './repo.mjs';

const dist = join(REPOSITORY, 'site', 'dist');
const base = siteBase(REPOSITORY);
const catalog = JSON.parse(readFileSync(join(REPOSITORY, 'site', 'src', 'generated', 'catalog.json'), 'utf8'));
const SEARCH_LIMIT_KB = 300;
const SEARCH_LIMIT_ARTIFACTS = 50;
/** @type {string[]} */
const problems = [];

const pages = ['index.html', '404.html', ...catalog.artifacts.map((/** @type {any} */ a) => `${a.path}index.html`)];
/** @type {Map<string, Set<string>>} */
const ids = new Map();
/** @type {{ page: string, path: string, hash: string }[]} */
const links = [];

for (const page of pages) {
  if (!existsSync(join(dist, page))) {
    problems.push(`${page}: the page is missing`);
    continue;
  }
  const { document } = new JSDOM(readFileSync(join(dist, page), 'utf8')).window;
  const pageIds = [...document.querySelectorAll('[id]')].map((element) => element.id);
  ids.set(page, new Set(pageIds));
  for (const id of new Set(pageIds.filter((id, i) => pageIds.indexOf(id) !== i))) problems.push(`${page}: the id "${id}" is used twice`);
  if (document.querySelectorAll('h1').length !== 1) problems.push(`${page}: there must be exactly one h1`);
  if (document.querySelector('script:not([src]), style, [style], [onclick]')) problems.push(`${page}: inline script or style`);
  for (const element of document.querySelectorAll('script[src], link[rel=stylesheet], link[rel=modulepreload], link[rel=icon], img, iframe')) {
    const address = element.getAttribute('src') ?? element.getAttribute('href') ?? '';
    if (!address.startsWith(base)) problems.push(`${page}: loads ${address} from outside the site`);
    else if (!existsSync(join(dist, address.slice(base.length)))) problems.push(`${page}: ${address} does not exist`);
  }
  for (const element of document.querySelectorAll('a[href]')) {
    const address = element.getAttribute('href') ?? '';
    if (/^https?:\/\//.test(address)) continue;
    const [path, hash = ''] = address.split('#');
    if (path && !path.startsWith(base)) problems.push(`${page}: the link ${address} leaves the project path`);
    else links.push({ page, path: path ? `${path.slice(base.length)}index.html` : page, hash });
  }
}
for (const { page, path, hash } of links) {
  if (!existsSync(join(dist, path))) problems.push(`${page}: broken link to ${path}`);
  // A document can link to a heading it does not have; that is a problem of the document, not of the site.
  else if (hash && path !== page && !ids.get(path)?.has(hash)) problems.push(`${page}: ${path} has no #${hash}`);
}

for (const file of readdirSync(join(dist, 'assets')).filter((name) => name.endsWith('.css'))) {
  if (/url\(\s*["']?(?:(?:https?:)?\/\/|data:)/.test(readFileSync(join(dist, 'assets', file), 'utf8'))) {
    problems.push(`assets/${file}: loads something the content policy blocks`);
  }
}

const compressed = (/** @type {string} */ file) => gzipSync(readFileSync(join(dist, file))).length / 1024;
const searchKb = compressed(catalog.searchData);
if (searchKb > SEARCH_LIMIT_KB && catalog.artifacts.length <= SEARCH_LIMIT_ARTIFACTS) {
  problems.push(`${catalog.searchData}: ${Math.ceil(searchKb)} KB compressed, the limit is ${SEARCH_LIMIT_KB} KB`);
}

if (problems.length > 0) {
  for (const problem of problems) console.error(`${process.env.GITHUB_ACTIONS ? '::error::' : '✘ '}${problem}`);
  process.exit(1);
}
const scriptKb = readdirSync(join(dist, 'assets')).filter((name) => name.endsWith('.js')).reduce((sum, name) => sum + compressed(`assets/${name}`), 0);
console.log(`✔ ${pages.length} pages, ${links.length} internal links, search data ${Math.ceil(searchKb)} KB, scripts ${Math.ceil(scriptKb)} KB, catalog page ${Math.ceil(statSync(join(dist, 'index.html')).size / 1024)} KB`);
