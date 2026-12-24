import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import { htmlDocument } from './build/document.mjs';
import { siteBase } from './build/repo.mjs';

const base = siteBase(fileURLToPath(new URL('..', import.meta.url)));

/** In development, pages are rendered on request by the same code that prepares them for publishing. */
function renderedPages(): Plugin {
  return {
    name: 'rendered-pages',
    apply: 'serve',
    configureServer(server) {
      return () => {
        server.middlewares.use(async (request, response, next) => {
          if (!request.headers.accept?.includes('text/html')) return next();
          try {
            const url = request.originalUrl ?? '/';
            const address = decodeURI(url.split('?')[0]!);
            if (!address.startsWith(base)) {
              response.writeHead(302, { location: base }).end();
              return;
            }
            const { pagePaths, renderPage } = await server.ssrLoadModule('/src/entry-server.tsx');
            const path = address.slice(base.length);
            const page = renderPage(path);
            // Vite adds the base path to these addresses itself.
            const html = htmlDocument(page, { base: '/', policy: false, scripts: [`/${page.entry ?? 'src/styles.css'}`] });
            response.writeHead(pagePaths().includes(path) ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' });
            response.end(await server.transformIndexHtml(url, html));
          } catch (error) {
            next(error);
          }
        });
      };
    },
  };
}

export default defineConfig({
  base,
  appType: 'custom',
  plugins: [react(), renderedPages()],
  build: {
    manifest: true,
    // The content policy allows files of the site only, not data: addresses.
    assetsInlineLimit: 0,
    rolldownOptions: { input: { catalog: 'src/entry-catalog.tsx', artifact: 'src/entry-artifact.tsx' } },
  },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
});
