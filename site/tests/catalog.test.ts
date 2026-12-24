import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readFrontmatter, toList } from '../build/frontmatter.mjs';
import { renderMarkdown, searchText } from '../build/markdown.mjs';
import { repoSlug } from '../build/repo.mjs';
import { build, MARKETPLACE, problemsOf, repository, VOCABULARY } from './fixture';

describe('contents of the catalog', () => {
  it('has every artifact of every listed plugin and nothing else (AC-1, AC-2, AC-3)', () => {
    const { catalog, warnings } = build();
    expect(catalog.artifacts.map((a) => a.id).sort()).toEqual([
      'data-kit/plugin/data-kit', 'data-kit/skill/tables', 'far-away/plugin/far-away',
      'review-kit/agent/critic', 'review-kit/agent/helper', 'review-kit/command/ship', 'review-kit/mcp/local',
      'review-kit/mcp/remote', 'review-kit/plugin/review-kit', 'review-kit/skill/self-review',
    ]);
    expect(warnings).toEqual(['plugins/not-listed is not listed in marketplace.json, so the catalog leaves it out']);
  });

  it('takes no search text from evals, tests, dist and licenses (AC-4)', () => {
    const { searchJson } = build();
    expect(searchJson).toContain('zebra paragraph');
    for (const word of ['evalword', 'testword', 'distword', 'licenseword']) expect(searchJson).not.toContain(word);
  });

  it('builds an empty marketplace', () => {
    const { catalog } = build({ '.claude-plugin/marketplace.json': { name: 'empty', plugins: [] }, 'site/search-vocabulary.json': VOCABULARY });
    expect(catalog.artifacts).toEqual([]);
  });

  it('shows a plugin of another repository from the marketplace data only', () => {
    const { artifact, page } = build();
    expect(artifact('far-away/plugin/far-away')).toMatchObject({ external: true, description: 'Lives elsewhere.' });
    expect(page('far-away/plugin/far-away')).toMatchObject({ sourceUrl: 'https://github.com/someone/far-away', access: null, files: [] });
  });

  it('takes the repository and marketplace names from the build (AC-37)', () => {
    expect(build().catalog).toMatchObject({ repo: 'someone/some-repo', marketplace: 'test-market' });
    expect(repoSlug('.', { GITHUB_REPOSITORY: 'a/b' })).toBe('a/b');
  });

  it('gives artifacts with the same name different addresses', () => {
    const { catalog } = build({ ...MARKETPLACE, 'plugins/data-kit/skills/self-review/SKILL.md': '---\nname: self-review\ndescription: Another one.\n---\n' });
    const paths = catalog.artifacts.filter((a) => a.name === 'self-review').map((a) => a.path);
    expect(paths.sort()).toEqual(['plugins/data-kit/skills/self-review/', 'plugins/review-kit/skills/self-review/']);
  });
});

describe('a build that must fail', () => {
  const skillFile = 'plugins/data-kit/skills/tables/SKILL.md';
  it.each([
    ['marketplace.json', { '.claude-plugin/marketplace.json': '{' }, '.claude-plugin/marketplace.json'],
    ['a plugin manifest', { 'plugins/data-kit/.claude-plugin/plugin.json': '{ "name": ' }, 'plugins/data-kit/.claude-plugin/plugin.json'],
    ['the frontmatter of a skill', { [skillFile]: '---\nname: [tables\ndescription: x\n---\n' }, skillFile],
    ['the vocabulary', { 'site/search-vocabulary.json': 'x' }, 'site/search-vocabulary.json'],
    ['the shape of the vocabulary', { 'site/search-vocabulary.json': { ...VOCABULARY, terms: { a: 'b' } } }, 'site/search-vocabulary.json'],
    ['hooks', { 'plugins/review-kit/hooks/hooks.json': { hooks: { Stop: 'x' } } }, 'plugins/review-kit/hooks/hooks.json'],
  ])('names the file when it cannot read %s (AC-6)', (_, change, file) => {
    expect(problemsOf({ ...MARKETPLACE, ...change })).toEqual([expect.stringContaining(`${file}: `)]);
  });

  it('names every file without a description at once (AC-7)', () => {
    const problems = problemsOf({
      ...MARKETPLACE,
      [skillFile]: '---\nname: tables\n---\n',
      'plugins/review-kit/agents/critic.md': '---\nname: critic\n---\n',
    });
    expect(problems).toEqual([
      'plugins/review-kit/agents/critic.md: the description is missing',
      `${skillFile}: the description is missing`,
    ]);
  });

  it('exits with an error and writes the message for a person (AC-6)', () => {
    const root = repository({ ...MARKETPLACE, [skillFile]: '---\nname: tables\n---\n' });
    const script = join(import.meta.dirname, '..', '..', 'scripts', 'build-index.mjs');
    const run = spawnSync(process.execPath, [script, '--root', root, '--out', join(root, 'site')], {
      encoding: 'utf8', env: { ...process.env, GITHUB_REPOSITORY: 'a/b', GITHUB_ACTIONS: '' },
    });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain(`${skillFile}: the description is missing`);
  });
});

describe('frontmatter', () => {
  it('accepts descriptions that are not strict YAML, as Claude Code does (AC-6)', () => {
    const { data, body } = readFrontmatter('---\nname: a\ndescription: Use it: now, "always"\n---\nBody');
    expect(data).toEqual({ name: 'a', description: 'Use it: now, "always"' });
    expect(body).toBe('Body');
  });

  it('reads lists written either way', () => {
    expect(toList(['a', 'b'])).toEqual(['a', 'b']);
    expect(toList('Read, Bash(git add:*, git log:*)')).toEqual(['Read', 'Bash(git add:*, git log:*)']);
  });
});

describe('what a plugin can access', () => {
  it('lists hooks, servers, commands and scripts without secret values (AC-40)', () => {
    const { page, pages } = build();
    expect(page('review-kit/plugin/review-kit').access).toEqual({
      hooks: [{ event: 'PreToolUse', matcher: ['Bash', 'Write'], run: 'node ${CLAUDE_PLUGIN_ROOT}/gate.mjs' }],
      mcpServers: [
        { name: 'local', remote: false, run: 'node server.mjs', env: ['API_TOKEN'], headers: [] },
        { name: 'remote', remote: true, run: 'https://example.com/mcp', env: [], headers: ['Authorization'] },
      ],
      commands: ['review-now'],
      scripts: ['skills/self-review/scripts/gate.mjs'],
      other: [],
    });
    expect(JSON.stringify(pages)).not.toMatch(/secret-|user:pass/);
  });

  it('lists hooks from the frontmatter of a skill (AC-40)', () => {
    const file = '---\nname: tables\ndescription: Designs tables.\nhooks:\n  Stop:\n    - hooks:\n        - type: command\n          command: ./check.sh\n---\n';
    const { page } = build({ ...MARKETPLACE, 'plugins/data-kit/skills/tables/SKILL.md': file });
    expect(page('data-kit/plugin/data-kit').access!.hooks).toEqual([{ event: 'Stop', matcher: [], run: './check.sh' }]);
  });

  it('reads the tools and skills of an agent (AC-32, AC-33, AC-41, AC-43)', () => {
    const { page } = build();
    expect(page('review-kit/agent/critic')).toMatchObject({
      tools: ['Read', 'Grep'],
      ignoredFields: ['hooks', 'permissionMode'],
      skills: [
        { name: 'tables', id: 'data-kit/skill/tables', plugin: 'data-kit', installed: true },
        { name: 'missing-skill', id: null },
      ],
    });
    expect(page('review-kit/agent/helper').tools).toBeNull();
  });

  it('reads the tools a skill pre-approves (AC-42)', () => {
    expect(build().page('review-kit/skill/self-review').allowedTools).toEqual(['Read', 'Bash(git diff:*, git log:*)']);
  });

  it('links to the version, license and dependencies of a plugin (AC-31)', () => {
    expect(build().page('review-kit/plugin/review-kit').details).toEqual({
      version: '1.2.3', license: 'MIT', dependencies: [{ name: 'data-kit', version: null, id: 'data-kit/plugin/data-kit' }],
    });
  });
});

describe('Markdown', () => {
  const options = { file: 'plugins/a/README.md', blobUrl: 'https://github.com/a/b/blob/main/', idPrefix: 'readme-' };
  const render = (text: string) => renderMarkdown(text, options).map((section) => section.html).join('');

  it('shows raw HTML as text and never runs it', () => {
    const html = render('<script>alert(1)</script>\n\nHi <img src=x onerror=alert(1)> <iframe src="//x"></iframe>');
    expect(html).not.toMatch(/<(script|img|iframe)/);
    expect(html).toContain('&lt;script&gt;');
  });

  it.each(['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,x', '//evil.example', 'vbscript:x', '../../../../outside.md'])('drops the link %s', (href) => {
    expect(render(`[label](${href})`)).toBe('<p>label</p>\n');
  });

  it('keeps web links and turns repository links into GitHub addresses', () => {
    expect(render('[a](https://example.com) [b](skills/x/SKILL.md#top) [c](#my-part)')).toBe(
      '<p><a href="https://example.com">a</a> <a href="https://github.com/a/b/blob/main/plugins/a/skills/x/SKILL.md#top">b</a> <a href="#readme-my-part">c</a></p>\n',
    );
  });

  it('loads no pictures from other servers', () => {
    expect(render('![Logo](https://example.com/logo.png)')).toBe('<p><a href="https://example.com/logo.png">Logo</a></p>\n');
  });

  it('makes wide code and tables reachable with the keyboard', () => {
    const html = render('```\ncode\n```\n\n| a |\n|---|\n| b |\n');
    expect(html).toMatch(/<pre [^>]*tabindex="0"/);
    expect(html).toMatch(/<div [^>]*class="table-scroll"[^>]*tabindex="0"|<div [^>]*tabindex="0"[^>]*class="table-scroll"/);
  });

  it('keeps list numbers, column alignment and task lists', () => {
    expect(render('3. Third\n4. Fourth\n')).toContain('<ol start="3">');
    expect(render('| a |\n|--:|\n| b |\n')).toContain('<td align="right">');
    expect(render('- [x] Done\n- [ ] Open\n')).toMatch(/<li>\s*☑\s+Done[\s\S]*<li>\s*☐\s+Open/);
  });

  it('starts headings below those of the page', () => {
    expect(render('# One\n\n## Two\n\n## Two\n')).toContain('<h3 id="readme-one"');
    expect(render('## Two\n\n## Two\n')).toMatch(/id="readme-two"[\s\S]*id="readme-two-1"/);
  });

  it('leaves code blocks and markup out of the search text', () => {
    expect(searchText('# Title\n\nSome `inline` **bold** [link](x.md).\n\n```js\nhidden()\n```\n\n| a | b |\n|---|---|\n| c | d |\n')).toBe('Title Some inline bold link. a b c d');
  });
});
