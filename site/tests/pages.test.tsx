// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ArtifactPage } from '../src/components/ArtifactPage';
import { CatalogPage } from '../src/components/CatalogPage';
import { NotFoundPage } from '../src/components/NotFoundPage';
import vocabulary from '../search-vocabulary.json';
import { build, MARKETPLACE, VOCABULARY } from './fixture';

const respond = (body: unknown, ok = true) => ({ ok, status: ok ? 200 : 500, json: async () => body }) as Response;
const cards = () => screen.queryAllByRole('article').map((card) => within(card).getByRole('heading').textContent);
const count = () => document.querySelector('[aria-live="polite"]')?.textContent;

beforeEach(() => window.history.replaceState(null, '', '/site/'));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function openCatalog(address = '', built = build()) {
  const fetch = vi.fn(async () => respond(built.search));
  vi.stubGlobal('fetch', fetch);
  window.history.replaceState(null, '', `/site/${address}`);
  const user = userEvent.setup();
  render(<CatalogPage catalog={built.catalog} />);
  await waitFor(() => expect(count()).toMatch(/^\d/));
  return { user, fetch, box: screen.queryByRole('searchbox') as HTMLInputElement };
}

function openPage(id: string, built = build()) {
  const artifact = built.artifact(id);
  const user = userEvent.setup();
  render(<ArtifactPage artifact={artifact} page={built.page(id)} catalog={built.catalog} pluginPage={built.page(`${artifact.plugin}/plugin/${artifact.plugin}`)} />);
  return { user };
}

describe('catalog page', () => {
  it('updates results, count and address while the visitor types (AC-11, AC-27, AC-28, AC-49)', async () => {
    const { user, box } = await openCatalog();
    expect(count()).toBe('10 artifacts');
    await user.type(box, 'tables');
    expect(cards()).toContain('tables');
    expect(count()).toBe(`${cards().length} ${cards().length === 1 ? 'result' : 'results'}`);
    expect(window.location.search).toBe('?q=tables');
  });

  it('opens a shared address with its query and filters (AC-27)', async () => {
    const { box } = await openCatalog('?q=review&type=skill&plugin=nope');
    expect(box.value).toBe('review');
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: /^Skills/ }).checked).toBe(true);
    expect(cards()).toEqual(['self-review']);
  });

  it('shows the type, name, description and plugin on a card (AC-22)', async () => {
    await openCatalog();
    const card = screen.getByRole('heading', { name: 'self-review' }).closest('article')!;
    expect(card.textContent).toContain('Skill');
    expect(card.textContent).toContain('in review-kit');
    expect(card.textContent).toContain('Checks a pull request.');
  });

  it('highlights matches, and shows the file of a match in the documentation (AC-23, AC-24)', async () => {
    const { user, box } = await openCatalog();
    await user.type(box, 'zebra');
    expect(cards()).toEqual(['self-review']);
    const fragment = document.querySelector('.card-fragment')!;
    expect(fragment.textContent).toContain('skills/self-review/references/notes.md');
    expect(fragment.querySelector('mark')?.textContent).toBe('zebra');
    await user.clear(box);
    await user.type(box, 'pull');
    expect(document.querySelector('.card-description mark')?.textContent).toBe('pull');
  });

  it('filters with the keyboard and shows how many results each value gives (AC-25, AC-26, AC-48)', async () => {
    const { user } = await openCatalog();
    const agents = screen.getByRole('checkbox', { name: /^Agents/ });
    expect(agents.closest('label')!.textContent).toBe('Agents2');
    agents.focus();
    await user.keyboard(' ');
    expect(cards()).toEqual(['critic', 'helper']);
    expect(window.location.search).toBe('?type=agent');
    screen.getByRole('button', { name: 'Remove filter: Agents' }).focus();
    await user.keyboard('{Enter}');
    expect(count()).toBe('10 artifacts');
  });

  it('shows the type from the query as a removable filter (AC-18)', async () => {
    const { user, box } = await openCatalog();
    await user.type(box, 'agent review');
    const chip = screen.getByRole('button', { name: 'Remove filter: Agents' });
    expect(chip.textContent).toBe('Agents only, from your search');
    await user.click(chip);
    expect(box.value).toBe('agent review');
    expect(cards()).toContain('self-review');
    expect(window.location.search).toBe('?q=agent+review&type=any');
  });

  it('offers to clear filters and to suggest an artifact when nothing is found (AC-45, AC-46, AC-47)', async () => {
    const { user, box, fetch } = await openCatalog('?type=command');
    await user.type(box, 'quantum & <b>');
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Nothing found for “quantum & <b>”');
    const suggest = screen.getByRole<HTMLAnchorElement>('link', { name: 'Suggest it on GitHub' });
    expect(suggest.href).toBe('https://github.com/someone/some-repo/issues/new?title=Suggest%20an%20artifact%3A%20quantum%20%26%20%3Cb%3E');
    expect(fetch).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(window.location.search).toBe('?q=quantum+%26+%3Cb%3E');
  });

  it('copies the install command of the plugin from a card (AC-38)', async () => {
    const { user } = await openCatalog();
    const card = screen.getByRole('heading', { name: 'self-review' }).closest('article')!;
    await user.click(within(card).getByRole('button'));
    expect(await navigator.clipboard.readText()).toBe('/plugin install review-kit --marketplace someone/some-repo');
    expect(card.textContent).toContain('Copied. Paste it into Claude Code:');
  });

  it('lets the visitor load the search again after a failure', async () => {
    const built = build();
    const fetch = vi.fn().mockResolvedValueOnce(respond(null, false)).mockResolvedValue(respond(built.search));
    vi.stubGlobal('fetch', fetch);
    const user = userEvent.setup();
    render(<CatalogPage catalog={built.catalog} />);
    expect((await screen.findByRole('alert')).textContent).toContain('Search did not load');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(count()).toBe('10 artifacts'));
  });

  it('shows an empty marketplace', async () => {
    const built = build({ '.claude-plugin/marketplace.json': { name: 'empty', plugins: [] }, 'site/search-vocabulary.json': VOCABULARY });
    vi.stubGlobal('fetch', async () => respond(built.search));
    render(<CatalogPage catalog={built.catalog} />);
    expect(await screen.findByRole('heading', { name: 'No plugins yet' })).toBeTruthy();
  });

  it('has the full list in the HTML, for visitors without JavaScript', () => {
    const { catalog } = build();
    const html = renderToString(<CatalogPage catalog={catalog} />);
    for (const { path } of catalog.artifacts) expect(html).toContain(`${path}"`);
  });
});

describe('artifact pages', () => {
  it('shows the document, files and source of a skill, and what comes with it (AC-30, AC-34, AC-35, AC-36, AC-42)', () => {
    openPage('review-kit/skill/self-review');
    const text = document.body.textContent!;
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('self-review');
    expect(text).toContain('/plugin install review-kit --marketplace someone/some-repo');
    expect(text).toContain('/plugin marketplace add someone/some-repo');
    expect(text).toContain('/plugin install review-kit@test-market');
    expect(text).toContain('This installs the whole review-kit plugin. You also get critic, helper, ship, local, remote.');
    expect(text).toContain('Bash(git diff:*, git log:*)');
    expect(text).toContain('skills/self-review/references/notes.md');
    expect(screen.getByRole<HTMLAnchorElement>('link', { name: 'View source on GitHub' }).href).toBe('https://github.com/someone/some-repo/tree/main/plugins/review-kit/skills/self-review');
    expect(screen.getByRole('heading', { level: 3, name: 'Self review' })).toBeTruthy();
  });

  it('shows the contents, details and access of a plugin (AC-31, AC-40)', () => {
    openPage('review-kit/plugin/review-kit');
    for (const name of ['self-review', 'critic', 'helper', 'ship', 'local', 'remote']) expect(screen.getAllByRole('link', { name }).length).toBeGreaterThan(0);
    const text = document.body.textContent!;
    for (const part of ['1.2.3', 'MIT', 'It needs one other plugin: data-kit.', 'PreToolUse', 'Bash, Write', 'review-now', 'API_TOKEN']) expect(text).toContain(part);
  });

  it('shows the version range of a dependency, written as text or as an object (AC-31)', () => {
    const manifest = { name: 'review-kit', version: '1.0.0', dependencies: [{ name: 'data-kit', version: '^1.0.0' }, 'far-away'] };
    openPage('review-kit/plugin/review-kit', build({ ...MARKETPLACE, 'plugins/review-kit/.claude-plugin/plugin.json': manifest }));
    expect(document.body.textContent).toContain('It needs two other plugins: data-kit ^1.0.0, far-away.');
    expect(screen.getAllByRole<HTMLAnchorElement>('link', { name: 'data-kit' })[0]!.href).toContain('plugins/data-kit/');
  });

  it('says when a plugin runs nothing, and when that is unknown (AC-44)', () => {
    openPage('data-kit/plugin/data-kit');
    expect(document.body.textContent).toContain('Nothing. This plugin has no hooks, MCP servers, commands or scripts.');
    cleanup();
    openPage('far-away/plugin/far-away');
    expect(document.body.textContent).toContain('this page cannot tell what it runs');
  });

  it('shows the tools, skills and ignored fields of an agent (AC-32, AC-33, AC-41, AC-43)', () => {
    openPage('review-kit/agent/critic');
    const text = document.body.textContent!;
    expect(text).toContain('It declares only these, so it cannot use any other tool.');
    expect(screen.getByRole<HTMLAnchorElement>('link', { name: 'tables' }).href).toContain('plugins/data-kit/skills/tables/');
    expect(screen.queryByRole('link', { name: 'missing-skill' })).toBeNull();
    expect(text).toContain('missing-skillNot available in this marketplace');
    expect(text).toContain('The file also sets hooks, permissionMode. They have no effect:');
    cleanup();
    openPage('review-kit/agent/helper');
    expect(document.body.textContent).toContain('All tools. This agent declares no list');
  });

  it('copies the command and confirms it (AC-38)', async () => {
    const { user } = openPage('data-kit/skill/tables');
    await user.click(screen.getByRole('button', { name: 'Copy command' }));
    expect(await navigator.clipboard.readText()).toBe('/plugin install data-kit --marketplace someone/some-repo');
    expect(screen.getByRole('status').textContent).toBe('Copied. Paste it into Claude Code.');
  });

  it('selects the command when the browser denies the clipboard (AC-39)', async () => {
    const { user } = openPage('data-kit/skill/tables');
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    await user.click(screen.getByRole('button', { name: 'Copy command' }));
    expect(screen.getByRole('status').textContent).toContain('Your browser blocked copying.');
    expect(window.getSelection()!.toString()).toBe('/plugin install data-kit --marketplace someone/some-repo');
  });
});

it('offers a search that works without JavaScript on the "not found" page', () => {
  render(<NotFoundPage marketplace="test-market" />);
  const form = screen.getByRole<HTMLFormElement>('search');
  expect(form.method).toBe('get');
  expect(within(form).getByRole<HTMLInputElement>('searchbox').name).toBe('q');
});

it('has no Cyrillic text in the interface, except the example query (AC-50)', () => {
  const built = build({ ...MARKETPLACE, 'site/search-vocabulary.json': vocabulary });
  const html = renderToString(<CatalogPage catalog={{ ...built.catalog }} />);
  expect(html.replace('міграції бази даних', '')).not.toMatch(/\p{Script=Cyrillic}/u);
});
