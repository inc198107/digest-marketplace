# Catalog site

A static catalog of this marketplace for GitHub Pages: search in English and Ukrainian, a page for every
plugin, skill, agent, command and MCP server, and what each plugin can run before you install it. The
requirements are in [SPEC-01](../specs/SPEC-01-plugin-catalog-site.md).

## Run it locally

Node.js 22.13 or newer.

```bash
cd site
npm ci
npm run dev        # http://localhost:5173/digest-marketplace/
```

`npm run dev` reads the repository once, when it starts. After a change in `plugins/`, run `npm run index`.

To see exactly what will be published:

```bash
npm run build      # writes site/dist
npm run check:dist # pages, links, outside requests, size
npm run preview    # http://localhost:4173/digest-marketplace/
```

Tests and types: `npm test`, `npm run typecheck`.

## How it works

1. `scripts/build-index.mjs` reads `.claude-plugin/marketplace.json`, the plugin manifests, the frontmatter
   of skills, agents and commands, hooks, MCP servers and the Markdown documentation. It never runs plugin
   files. All problems are reported together, each with its file, and the build stops.
2. Vite builds the scripts, and `build/prerender.mjs` writes every page as finished HTML, so artifact
   pages have permanent addresses and stay readable without JavaScript.
3. The catalog page loads `search-data.<hash>.json` and builds a MiniSearch index in the browser. Queries
   stay there; only the "Suggest it on GitHub" link carries one, when the visitor opens it.

Nothing generated is committed. The names of the repository and the marketplace come from
`GITHUB_REPOSITORY` (or the `origin` remote) and `marketplace.json`.

## Add search words

Everything that is not in the artifacts themselves is in `search-vocabulary.json`:

| Part | Meaning |
|---|---|
| `terms` | Stem of a Ukrainian word → English terms. A stem matches with an ending of up to 4 letters. |
| `filler` | Words that search ignores. |
| `types` | Words that become a type filter, whole (`words`) or by stem (`stems`). |
| `keywords` | Extra keywords of one artifact: `"skill:zod": ["dto"]`. |
| `referenceQueries` | Queries whose expected artifact must be in the first 3 results. They run in CI and stop publishing when they fail. |

When a visitor's suggestion shows a word that search does not know, add its stem to `terms`, and a
reference query if the word is important.

## Limits

- Search skips code blocks, `evals/`, `tests/`, `dist/`, licenses and third-party notices.
- A plugin from another repository has only its marketplace description. Its contents are not read.
- Pictures in documentation are shown as links, because the site loads nothing from other servers.

## Publishing

`.github/workflows/site.yml` builds and tests the site on every pull request.
`.github/workflows/pages.yml` publishes it after a push to `main`. In the repository settings, GitHub Pages
must have "GitHub Actions" as its source.
