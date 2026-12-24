import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { onTestFinished } from 'vitest';
import { buildCatalog, CatalogError } from '../build/catalog.mjs';
import type { CatalogData, PageData, SearchDocs } from '../src/types';

export type Files = Record<string, string | object>;

export const VOCABULARY = { terms: {}, filler: [], types: {}, keywords: {}, referenceQueries: [] };

const skill = (name: string, description: string, body = `# ${name}\n`, extra = '') =>
  `---\nname: ${name}\ndescription: ${description}\n${extra}---\n${body}`;

/** A small marketplace with every kind of artifact. */
export const MARKETPLACE: Files = {
  '.claude-plugin/marketplace.json': {
    name: 'test-market',
    plugins: [
      { name: 'review-kit', source: './plugins/review-kit', description: 'Reviews code before a merge.', category: 'quality' },
      { name: 'data-kit', source: './plugins/data-kit', description: 'Works with databases.', category: 'backend' },
      { name: 'far-away', source: { source: 'github', repo: 'someone/far-away' }, description: 'Lives elsewhere.' },
    ],
  },
  'site/search-vocabulary.json': VOCABULARY,
  'plugins/review-kit/.claude-plugin/plugin.json': {
    name: 'review-kit', version: '1.2.3', license: 'MIT', keywords: ['quality-gate'], dependencies: ['data-kit'],
  },
  'plugins/review-kit/README.md': '# Review kit\n\nRead me first.\n\n## Install\n\nRun it.\n',
  'plugins/review-kit/skills/self-review/SKILL.md': skill('self-review', 'Checks a pull request.', '# Self review\n\nSee [notes](references/notes.md).\n', 'allowed-tools: Read, Bash(git diff:*, git log:*)\n'),
  'plugins/review-kit/skills/self-review/references/notes.md': '# Notes\n\nThe zebra paragraph explains lanes.\n',
  'plugins/review-kit/skills/self-review/evals/case/prompt.md': 'evalword',
  'plugins/review-kit/skills/self-review/tests/readme.md': 'testword',
  'plugins/review-kit/skills/self-review/LICENSE.md': 'licenseword',
  'plugins/review-kit/skills/self-review/scripts/gate.mjs': 'process.exit(0);\n',
  'plugins/review-kit/agents/critic.md': skill('critic', 'Finds weak points.', 'You are a critic.\n', 'tools: Read, Grep\nskills:\n  - data-kit:tables\n  - missing-skill\npermissionMode: plan\nhooks: {}\n'),
  'plugins/review-kit/agents/helper.md': skill('helper', 'Helps with anything.'),
  'plugins/review-kit/commands/ship.md': '---\ndescription: Ships the branch.\n---\nShip it.\n',
  'plugins/review-kit/hooks/hooks.json': {
    hooks: { PreToolUse: [{ matcher: 'Bash|Write', hooks: [{ type: 'command', command: 'node', args: ['${CLAUDE_PLUGIN_ROOT}/gate.mjs'] }] }] },
  },
  'plugins/review-kit/.mcp.json': {
    mcpServers: {
      local: { command: 'node', args: ['server.mjs'], env: { API_TOKEN: 'secret-value' } },
      remote: { type: 'http', url: 'https://user:pass@example.com/mcp?key=secret-query', headers: { Authorization: 'secret-header' } },
    },
  },
  'plugins/review-kit/bin/review-now': '#!/bin/sh\n',
  'plugins/review-kit/dist/bundle.md': 'distword',
  'plugins/data-kit/.claude-plugin/plugin.json': { name: 'data-kit', version: '0.1.0' },
  'plugins/data-kit/skills/tables/SKILL.md': skill('tables', 'Designs tables.'),
  'plugins/not-listed/.claude-plugin/plugin.json': { name: 'not-listed', description: 'Not in the marketplace.' },
  'plugins/not-listed/skills/hidden/SKILL.md': skill('hidden', 'Must not appear.'),
};

/** Write files into a temporary repository that is removed after the test. `null` removes a file of the base set. */
export function repository(files: Files): string {
  const root = mkdtempSync(join(tmpdir(), 'catalog-'));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof content === 'string' ? content : JSON.stringify(content));
  }
  return root;
}

export function build(files: Files = MARKETPLACE, repo = 'someone/some-repo') {
  const built = buildCatalog({ root: repository(files), repo });
  return {
    catalog: built.catalog as CatalogData,
    pages: built.pages as PageData[],
    search: built.search as SearchDocs[],
    searchJson: built.searchJson,
    warnings: built.warnings,
    page: (id: string) => (built.pages as PageData[]).find((page) => page.id === id)!,
    artifact: (id: string) => (built.catalog as CatalogData).artifacts.find((artifact) => artifact.id === id)!,
  };
}

/** Problems reported by a build that must fail. */
export function problemsOf(files: Files): string[] {
  try {
    build(files);
  } catch (error) {
    if (error instanceof CatalogError) return error.problems;
    throw error;
  }
  throw new Error('The build was expected to fail');
}
