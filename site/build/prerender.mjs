/** Write every page of the site as a finished HTML file, so that each artifact has a permanent address (AC-29). */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { REPOSITORY } from './catalog.mjs';
import { htmlDocument } from './document.mjs';
import { siteBase } from './repo.mjs';

const site = join(REPOSITORY, 'site');
const dist = join(site, 'dist');
const server = join(site, 'dist-ssr');
const base = siteBase(REPOSITORY);
const manifest = JSON.parse(readFileSync(join(dist, '.vite', 'manifest.json'), 'utf8'));

/** @param {string} entry @param {Set<string>} [seen] */
function assetsOf(entry, seen = new Set()) {
  if (seen.has(entry)) return { styles: [], preload: [] };
  seen.add(entry);
  const chunk = manifest[entry];
  /** @type {{ styles: string[], preload: string[] }} */
  const assets = { styles: [...(chunk.css ?? [])], preload: [] };
  for (const imported of chunk.imports ?? []) {
    const nested = assetsOf(imported, seen);
    assets.preload.push(manifest[imported].file, ...nested.preload);
    assets.styles.push(...nested.styles);
  }
  return assets;
}

const { pagePaths, renderPage } = await import(pathToFileURL(join(server, 'entry-server.js')).href);
const served = (/** @type {string[]} */ files) => [...new Set(files)].map((file) => base + file);
for (const path of pagePaths()) {
  const page = renderPage(path);
  const { styles, preload } = assetsOf(page.entry ?? 'src/entry-artifact.tsx');
  const file = join(dist, path.endsWith('.html') ? path : join(path, 'index.html'));
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, htmlDocument(page, {
    base,
    styles: served(styles),
    preload: page.entry ? served(preload) : [],
    scripts: page.entry ? served([manifest[page.entry].file]) : [],
  }));
}
rmSync(join(dist, '.vite'), { recursive: true });
rmSync(server, { recursive: true });
// GitHub Pages would otherwise leave out files whose names start with an underscore.
writeFileSync(join(dist, '.nojekyll'), '');
cpSync(join(site, 'node_modules', '@fontsource-variable', 'onest', 'LICENSE'), join(dist, 'fonts-onest-LICENSE.txt'));
cpSync(join(site, 'node_modules', '@fontsource-variable', 'jetbrains-mono', 'LICENSE'), join(dist, 'fonts-jetbrains-mono-LICENSE.txt'));
console.log(`✔ ${pagePaths().length} pages`);
