import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, extname, join, posix, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { readFrontmatter, toList } from './frontmatter.mjs';
import { renderMarkdown, searchText } from './markdown.mjs';

/** Folders and files that are part of a plugin but not of its documentation (AC-4). */
const INTERNAL_FOLDER = /(^|\/)(evals|tests|dist|node_modules)\//;
const LEGAL_FILE = /(^|\/)(licen[cs]e|notice|third[_-]party[^/]*)(\.\w+)?$/i;
/** Folders the file lists leave out. A bundle in dist/ stays, because it is what runs. */
const UNLISTED_FOLDER = /(^|\/)(evals|tests|node_modules)\//;
const SCRIPT = /\.(sh|bash|mjs|cjs|js|py|rb|pl|ps1|bat|cmd)$/i;
/** A page shows the beginning of a long document and keeps the rest folded. */
const VISIBLE_DOCUMENT_LENGTH = 4000;

const TYPE_FOLDERS = { skill: 'skills', agent: 'agents', command: 'commands', mcp: 'mcp-servers' };
const IGNORED_AGENT_FIELDS = ['hooks', 'mcpServers', 'permissionMode'];

/** Everything that is wrong with the repository, one message per problem, each with the file in it. */
export class CatalogError extends Error {
  /** @param {string[]} problems */
  constructor(problems) {
    super(problems.join('\n'));
    this.name = 'CatalogError';
    this.problems = problems;
  }
}

/** @param {string} text */
const oneLine = (text) => text.replace(/\s+/g, ' ').trim();
/** @param {unknown} error */
const reason = (error) => oneLine((error instanceof Error ? error.message : String(error)).split('\n')[0]);

/**
 * @param {string} dir
 * @param {string} [prefix]
 * @returns {string[]} Sorted paths with forward slashes, relative to `dir`. Symbolic links are left out.
 */
function listFiles(dir, prefix = '') {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => Number(a.isDirectory()) - Number(b.isDirectory()) || (a.name < b.name ? -1 : 1))
    .flatMap((entry) => {
      if (entry.name === '.git' || entry.name === 'node_modules') return [];
      const path = prefix + entry.name;
      if (entry.isDirectory()) return listFiles(join(dir, entry.name), `${path}/`);
      return entry.isFile() ? [path] : [];
    });
}

/**
 * Build the data of the site from the repository. Files are read, never run.
 * @param {{ root: string, repo: string, branch?: string }} options
 */
export function buildCatalog({ root, repo, branch = 'main' }) {
  /** @type {string[]} */
  const problems = [];
  /** @type {string[]} */
  const warnings = [];
  const blobUrl = `https://github.com/${repo}/blob/${branch}/`;
  const treeUrl = `https://github.com/${repo}/tree/${branch}/`;

  const readJson = (/** @type {string} */ file) => {
    try {
      return JSON.parse(readFileSync(join(root, file), 'utf8'));
    } catch (error) {
      problems.push(`${file}: ${existsSync(join(root, file)) ? reason(error) : 'the file is missing'}`);
      return null;
    }
  };

  const marketplace = readJson('.claude-plugin/marketplace.json');
  const vocabulary = readJson('site/search-vocabulary.json');
  if (vocabulary) for (const problem of vocabularyProblems(vocabulary)) problems.push(`site/search-vocabulary.json: ${problem}`);
  if (marketplace && (typeof marketplace.name !== 'string' || !Array.isArray(marketplace.plugins))) {
    problems.push('.claude-plugin/marketplace.json: "name" and "plugins" are required');
  }
  if (problems.length > 0) throw new CatalogError(problems);

  /** @type {any[]} */
  const artifacts = [];
  /** @type {any[]} */
  const pages = [];
  /** @type {{ id: string, docs: [string, string][] }[]} */
  const search = [];

  for (const entry of marketplace.plugins) {
    if (typeof entry?.name !== 'string') {
      problems.push('.claude-plugin/marketplace.json: a plugin has no name');
      continue;
    }
    readPlugin(entry);
  }

  /** @param {any} entry Plugin entry of the marketplace. */
  function readPlugin(entry) {
    const plugin = entry.name;
    const source = localSource(entry, marketplace.metadata?.pluginRoot);
    const base = { plugin, category: typeof entry.category === 'string' ? entry.category : null };

    if (source === null) {
      const description = oneLine(entry.description ?? '');
      if (!description) problems.push(`.claude-plugin/marketplace.json: plugin "${plugin}" has no description`);
      const artifact = {
        ...base, id: `${plugin}/plugin/${plugin}`, type: 'plugin', name: plugin, path: `plugins/${segment(plugin)}/`,
        keywords: unique([...toList(entry.keywords), ...toList(entry.tags)]), description, external: true,
      };
      artifacts.push(artifact);
      search.push({ id: artifact.id, docs: [] });
      pages.push({
        id: artifact.id, sourceUrl: remoteUrl(entry.source), files: [], documents: [],
        details: details(entry, {}), access: null, contents: [],
      });
      return;
    }

    const folder = join(root, source);
    if (!existsSync(folder)) {
      problems.push(`.claude-plugin/marketplace.json: plugin "${plugin}": the folder ${source} does not exist`);
      return;
    }
    const manifestFile = `${source}/.claude-plugin/plugin.json`;
    const manifest = existsSync(join(root, manifestFile)) ? readJson(manifestFile) : {};
    if (!manifest) return;

    const files = listFiles(folder);
    const read = (/** @type {string} */ file) => readFileSync(join(folder, file), 'utf8');
    const isDocument = (/** @type {string} */ file) =>
      /\.md$/i.test(file) && !INTERNAL_FOLDER.test(file) && !LEGAL_FILE.test(file);
    const claimed = new Set();
    /** @type {any[]} */
    const contents = [];
    /** Hooks a skill declares in its frontmatter run while the skill is active. In plugin agents they are ignored. */
    /** @type {{ from: string, value: any }[]} */
    const skillHooks = [];

    /**
     * @param {'skill' | 'agent' | 'command'} type
     * @param {string} file Main document, relative to the plugin.
     * @param {string} fallbackName
     * @param {string[]} own All files of the component, relative to the plugin.
     */
    const addComponent = (type, file, fallbackName, own) => {
      let data;
      let body;
      try {
        ({ data, body } = readFrontmatter(read(file)));
      } catch (error) {
        problems.push(`${source}/${file}: the frontmatter cannot be read: ${reason(error)}`);
        return;
      }
      const name = typeof data.name === 'string' && data.name ? data.name : fallbackName;
      const description = typeof data.description === 'string' ? oneLine(data.description) : '';
      if (!description && type !== 'command') problems.push(`${source}/${file}: the description is missing`);
      const documents = [file, ...own.filter((f) => f !== file && isDocument(f)).sort(readmeFirst)];
      own.forEach((f) => claimed.add(f));
      if (type !== 'agent' && data.hooks) skillHooks.push({ from: `${source}/${file}`, value: data.hooks });
      const artifact = {
        ...base, id: `${plugin}/${type}/${name}`, type, name, description,
        path: `plugins/${segment(plugin)}/${TYPE_FOLDERS[type]}/${segment(name)}/`,
        keywords: unique([...toList(data.metadata?.tags), ...toList(data.metadata?.keywords)]),
      };
      contents.push({
        artifact,
        docs: documents.map((f) => [f, searchText(f === file ? body : withoutFrontmatter(read(f)))]),
        page: {
          id: artifact.id,
          sourceUrl: own.length > 1 ? `${treeUrl}${source}/${posix.dirname(file)}` : `${blobUrl}${source}/${file}`,
          files: own.filter((f) => !UNLISTED_FOLDER.test(f)),
          documents: [document(file, body)],
          ...(type === 'agent' ? agentAccess(data) : { allowedTools: toList(data['allowed-tools']) }),
        },
      });
    };

    /** @param {string} file @param {string} [body] */
    const document = (file, body = withoutFrontmatter(read(file))) => ({
      file,
      ...fold(renderMarkdown(body, { file: `${source}/${file}`, blobUrl, idPrefix: `${segment(file).toLowerCase()}-` })),
    });

    for (const { dir, name } of skillFolders(manifest, files)) {
      const prefix = dir === '' ? '' : `${dir}/`;
      const own = dir === '' ? files.filter((f) => !f.startsWith('.claude-plugin/')) : files.filter((f) => f.startsWith(prefix));
      addComponent('skill', `${prefix}SKILL.md`, name || plugin, own);
    }
    for (const type of /** @type {const} */ (['agent', 'command'])) {
      for (const file of componentFiles(manifest[TYPE_FOLDERS[type]], TYPE_FOLDERS[type], files, (message) =>
        problems.push(`${manifestFile}: ${message}`))) {
        if (/(^|\/)README\.md$/i.test(file)) continue;
        const name = file.replace(new RegExp(`^${TYPE_FOLDERS[type]}/`), '').replace(/\.md$/i, '').replace(/\//g, ':');
        addComponent(type, file, name, [file]);
      }
    }

    const access = pluginAccess();
    const description = oneLine(entry.description ?? manifest.description ?? '');
    if (!description) problems.push(`${manifestFile}: the description is missing`);
    const pluginDocuments = files.filter((f) => isDocument(f) && !claimed.has(f)).sort(readmeFirst);
    const readme = pluginDocuments.find((f) => /^README\.md$/i.test(f));

    for (const server of access.mcpServers) {
      const artifact = {
        ...base, id: `${plugin}/mcp/${server.name}`, type: 'mcp', name: server.name, description, keywords: ['mcp'],
        path: `plugins/${segment(plugin)}/${TYPE_FOLDERS.mcp}/${segment(server.name)}/`,
      };
      contents.push({
        artifact,
        docs: readme ? [[readme, searchText(withoutFrontmatter(read(readme)))]] : [],
        page: {
          id: artifact.id, sourceUrl: `${treeUrl}${source}`, server,
          files: files.filter((f) => f === '.mcp.json' || f === readme || server.run.includes(`/${f}`)),
          documents: readme ? [document(readme)] : [],
        },
      });
    }

    const pluginArtifact = {
      ...base, id: `${plugin}/plugin/${plugin}`, type: 'plugin', name: plugin, description,
      path: `plugins/${segment(plugin)}/`,
      keywords: unique([...toList(manifest.keywords), ...toList(entry.keywords), ...toList(entry.tags)]),
      counts: Object.fromEntries(['agent', 'skill', 'command', 'mcp']
        .map((type) => [type, contents.filter((c) => c.artifact.type === type).length])),
    };
    const listed = files.filter((f) => !UNLISTED_FOLDER.test(f));
    artifacts.push(pluginArtifact, ...contents.map((c) => c.artifact));
    search.push(
      { id: pluginArtifact.id, docs: /** @type {any} */ (pluginDocuments.map((f) => [f, searchText(withoutFrontmatter(read(f)))])) },
      ...contents.map((c) => ({ id: c.artifact.id, docs: c.docs })),
    );
    pages.push(
      {
        id: pluginArtifact.id, sourceUrl: `${treeUrl}${source}`, files: listed, hiddenFiles: files.length - listed.length,
        documents: pluginDocuments.filter((f) => !f.includes('/')).map((f) => document(f)),
        details: details(entry, manifest), access, contents: contents.map((c) => c.artifact.id),
      },
      ...contents.map((c) => c.page),
    );

    /** What installing the plugin lets run on the user's machine (AC-40). */
    function pluginAccess() {
      const hookSets = [...skillHooks];
      if (files.includes('hooks/hooks.json')) hookSets.push({ from: `${source}/hooks/hooks.json`, value: readJson(`${source}/hooks/hooks.json`) });
      for (const value of [manifest.hooks ?? [], entry.hooks ?? []].flat()) {
        if (typeof value !== 'string') hookSets.push({ from: manifestFile, value });
        else if (posix.normalize(value) !== 'hooks/hooks.json') {
          const file = `${source}/${posix.normalize(value)}`;
          hookSets.push({ from: file, value: readJson(file) });
        }
      }
      const hooks = hookSets.filter((set) => set.value).flatMap(({ from, value }) => {
        try {
          return readHooks(value.hooks ?? value);
        } catch (error) {
          problems.push(`${from}: ${reason(error)}`);
          return [];
        }
      });

      const servers = new Map();
      if (files.includes('.mcp.json')) addServers(readJson(`${source}/.mcp.json`));
      for (const value of [manifest.mcpServers ?? [], entry.mcpServers ?? []].flat()) {
        if (typeof value !== 'string') addServers(value);
        else if (!/\.json$/i.test(value)) problems.push(`${manifestFile}: mcpServers: the catalog cannot read ${value}`);
        else if (posix.normalize(value) !== '.mcp.json') addServers(readJson(`${source}/${posix.normalize(value)}`));
      }
      function addServers(/** @type {any} */ value) {
        for (const [name, config] of Object.entries(value?.mcpServers ?? value ?? {})) servers.set(name, readServer(name, config));
      }

      const commands = files.filter((f) => /^bin\/[^/]+$/.test(f)).map((f) => basename(f));
      const scripts = files.filter((f) => !UNLISTED_FOLDER.test(f) && !f.startsWith('bin/') &&
        (SCRIPT.test(f) || (extname(f) === '' && read(f).startsWith('#!'))));
      const other = [
        ...(files.includes('.lsp.json') || manifest.lspServers ? ['Language servers'] : []),
        ...(files.includes('monitors/monitors.json') || manifest.monitors || manifest.experimental?.monitors ? ['Background monitors'] : []),
      ];
      return { hooks, mcpServers: [...servers.values()], commands, scripts, other };
    }
  }

  for (const field of ['id', 'path']) {
    const seen = new Set();
    for (const artifact of artifacts) {
      if (seen.has(artifact[field])) problems.push(`${artifact.plugin}: two artifacts of type ${artifact.type} are named "${artifact.name}"`);
      seen.add(artifact[field]);
    }
  }
  for (const [key, words] of Object.entries(vocabulary.keywords)) {
    const matches = artifacts.filter((a) => `${a.type}:${a.name}` === key);
    if (matches.length === 0) warnings.push(`site/search-vocabulary.json: keywords of "${key}": there is no such artifact`);
    for (const artifact of matches) artifact.keywords = unique([...artifact.keywords, .../** @type {string[]} */ (words)]);
  }
  const local = readdirIfExists(join(root, 'plugins')).filter((name) => !marketplace.plugins.some((/** @type {any} */ p) => p.name === name));
  for (const name of local) warnings.push(`plugins/${name} is not listed in marketplace.json, so the catalog leaves it out`);
  linkPages(artifacts, pages);
  if (problems.length > 0) throw new CatalogError([...new Set(problems)]);

  const searchJson = JSON.stringify(search);
  const hash = createHash('sha256').update(searchJson).digest('hex').slice(0, 10);
  return {
    catalog: { repo, marketplace: marketplace.name, searchData: `search-data.${hash}.json`, artifacts },
    pages, search, searchJson, warnings,
  };
}

/**
 * Write the generated files and remove search data of earlier builds.
 * @param {ReturnType<typeof buildCatalog>} built
 * @param {string} site Site folder.
 */
export function writeCatalog({ catalog, pages, searchJson }, site) {
  const generated = join(site, 'src', 'generated');
  const publicFolder = join(site, 'public');
  mkdirSync(generated, { recursive: true });
  mkdirSync(publicFolder, { recursive: true });
  for (const file of readdirSync(publicFolder)) if (/^search-data\.\w+\.json$/.test(file)) rmSync(join(publicFolder, file));
  writeFileSync(join(generated, 'catalog.json'), JSON.stringify(catalog));
  writeFileSync(join(generated, 'pages.json'), JSON.stringify(pages));
  writeFileSync(join(publicFolder, catalog.searchData), searchJson);
  return { searchBytes: gzipSync(searchJson).length };
}

/** Links between pages: dependencies, and the skills an agent uses (AC-31 to AC-33). */
function linkPages(/** @type {any[]} */ artifacts, /** @type {any[]} */ pages) {
  const byId = new Map(artifacts.map((a) => [a.id, a]));
  const pageOf = new Map(pages.map((p) => [p.id, p]));
  const pluginId = (/** @type {string} */ name) => (byId.has(`${name}/plugin/${name}`) ? `${name}/plugin/${name}` : null);
  for (const page of pages) {
    if (page.details) for (const dependency of page.details.dependencies) dependency.id = pluginId(dependency.name);
  }
  const allDependencies = (/** @type {string} */ name, seen = new Set()) => {
    for (const { name: next } of pageOf.get(`${name}/plugin/${name}`)?.details.dependencies ?? []) {
      if (!seen.has(next)) allDependencies(next, seen.add(next));
    }
    return seen;
  };
  for (const page of pages) {
    if (!page.skills) continue;
    const { plugin } = byId.get(page.id);
    const installed = allDependencies(plugin).add(plugin);
    page.skills = page.skills.map((/** @type {string} */ reference) => {
      const [name, scope] = reference.split(':').reverse();
      const found = scope
        ? byId.get(`${scope}/skill/${name}`)
        : byId.get(`${plugin}/skill/${name}`) ?? artifacts.find((a) => a.type === 'skill' && a.name === name);
      return found ? { name, id: found.id, plugin: found.plugin, installed: installed.has(found.plugin) } : { name: reference, id: null };
    });
  }
}

/** @param {any} data Agent frontmatter. */
function agentAccess(data) {
  return {
    // No "tools" field means every tool, which is not the same as an empty list.
    tools: data.tools === undefined || data.tools === null || data.tools === '*' ? null : toList(data.tools),
    disallowedTools: toList(data.disallowedTools),
    skills: toList(data.skills),
    ignoredFields: IGNORED_AGENT_FIELDS.filter((field) => data[field] !== undefined),
  };
}

/** @param {any} entry @param {any} manifest */
function details(entry, manifest) {
  return {
    version: manifest.version ?? entry.version ?? null,
    license: manifest.license ?? entry.license ?? null,
    dependencies: [manifest.dependencies ?? entry.dependencies ?? []].flat().map((dependency) => {
      const { name, version = null } = typeof dependency === 'string' ? { name: dependency } : dependency;
      return { name: String(name).split('@')[0], version };
    }),
  };
}

/** @param {any} events */
function readHooks(events) {
  if (typeof events !== 'object' || events === null || Array.isArray(events)) throw new Error('the hooks cannot be read');
  return Object.entries(events).flatMap(([event, groups]) => {
    if (!Array.isArray(groups)) throw new Error(`hooks of ${event} are not a list`);
    return groups.flatMap((group) => (group.hooks ?? []).map((/** @type {any} */ hook) => ({
      event,
      matcher: group.matcher && group.matcher !== '*' ? splitMatcher(String(group.matcher)) : [],
      run: hookAction(hook),
    })));
  });
}

/** `Edit|Write` is a list of tools; anything more complex stays one pattern. */
function splitMatcher(/** @type {string} */ matcher) {
  return /^[\w|]+$/.test(matcher) ? matcher.split('|') : [matcher];
}

function hookAction(/** @type {any} */ hook) {
  if (hook.type === 'command' || hook.command) return [hook.command, ...(hook.args ?? [])].join(' ');
  if (hook.type === 'http') return `HTTP request to ${withoutSecrets(hook.url)}`;
  if (hook.type === 'prompt') return 'A prompt to a Claude model';
  if (hook.type === 'agent') return 'A subagent';
  return `A hook of type ${hook.type ?? 'unknown'}`;
}

/** Environment variables and headers are shown by name only, because their values can be secrets. */
function readServer(/** @type {string} */ name, /** @type {any} */ config) {
  return {
    name,
    remote: Boolean(config.url),
    run: config.url ? withoutSecrets(config.url) : [config.command, ...(config.args ?? [])].join(' '),
    env: Object.keys(config.env ?? {}),
    headers: Object.keys(config.headers ?? {}),
  };
}

function withoutSecrets(/** @type {unknown} */ url) {
  return String(url).replace(/\/\/[^/@]*@/, '//').replace(/[?#].*$/, '');
}

/**
 * Folders with a SKILL.md: the default skills/ folder, plus the folders the manifest adds.
 * @param {any} manifest
 * @param {string[]} files
 */
function skillFolders(manifest, files) {
  const added = [manifest.skills ?? []].flat().map((path) => posix.normalize(String(path)).replace(/\/$/, ''));
  const roots = unique(['skills', ...added]);
  const found = new Map();
  for (const root of roots) {
    const prefix = root === '.' ? '' : `${root}/`;
    if (root !== 'skills' && files.includes(`${prefix}SKILL.md`)) found.set(root === '.' ? '' : root, basename(root === '.' ? '' : root));
    for (const file of files) {
      const match = file.startsWith(prefix) && /^([^/]+)\/SKILL\.md$/.exec(file.slice(prefix.length));
      if (match) found.set(prefix + match[1], match[1]);
    }
  }
  if (found.size === 0 && files.includes('SKILL.md')) found.set('', '');
  return [...found].map(([dir, name]) => ({ dir, name })).sort((a, b) => (a.dir < b.dir ? -1 : 1));
}

/**
 * Agent or command files: the paths of the manifest, or else the default folder.
 * @param {any} declared
 * @param {string} folder
 * @param {string[]} files
 * @param {(message: string) => void} report
 */
function componentFiles(declared, folder, files, report) {
  if (declared === undefined) return files.filter((f) => f.startsWith(`${folder}/`) && /\.md$/i.test(f));
  const paths = Array.isArray(declared) || typeof declared === 'string'
    ? [declared].flat()
    : Object.values(declared).map((/** @type {any} */ value) => value?.source);
  return paths.flatMap((path) => {
    const target = typeof path === 'string' ? posix.normalize(path).replace(/\/$/, '') : '';
    const matches = files.filter((f) => /\.md$/i.test(f) && (f === target || f.startsWith(`${target}/`)));
    if (matches.length === 0) report(`${folder}: the catalog cannot read ${JSON.stringify(path ?? declared)}`);
    return matches;
  });
}

/** Keep the beginning of a document open: whole sections up to the limit, and at least one. */
function fold(/** @type {{ title: string | null, html: string, length: number }[]} */ sections) {
  let length = 0;
  let open = 0;
  for (const section of sections) {
    length += section.length;
    // The page has its own install block, so the Install section of a README is never the visible part.
    if (open > 0 && (length > VISIBLE_DOCUMENT_LENGTH || /^install/i.test(section.title ?? ''))) break;
    open++;
  }
  const rest = sections.slice(open);
  return {
    html: sections.slice(0, open).map((s) => s.html).join(''),
    restTitles: rest.map((s) => s.title).filter(Boolean),
    restHtml: rest.map((s) => s.html).join(''),
  };
}

/** The folder of a plugin that lives in this repository, or null for any other source. */
function localSource(/** @type {any} */ entry, /** @type {string | undefined} */ pluginRoot) {
  if (typeof entry.source !== 'string') return null;
  const path = !/^\.{1,2}(\/|$)/.test(entry.source) && pluginRoot ? posix.join(pluginRoot, entry.source) : entry.source;
  const normalized = posix.normalize(path).replace(/^\.\//, '').replace(/\/$/, '');
  return normalized.startsWith('..') || posix.isAbsolute(normalized) ? null : normalized;
}

/** Where a plugin of another repository can be read. */
function remoteUrl(/** @type {any} */ source) {
  if (source?.source === 'github' && source.repo) return `https://github.com/${source.repo}`;
  if (source?.source === 'npm' && source.package) return `https://www.npmjs.com/package/${source.package}`;
  const url = String(source?.url ?? '').replace(/\.git$/, '');
  return /^https:\/\//.test(url) ? withoutSecrets(url) : null;
}

const readmeFirst = (/** @type {string} */ a, /** @type {string} */ b) =>
  Number(!/(^|\/)README\.md$/i.test(a)) - Number(!/(^|\/)README\.md$/i.test(b)) ||
  a.split('/').length - b.split('/').length || (a < b ? -1 : 1);
const segment = (/** @type {string} */ name) => name.replace(/[^\w.-]+/g, '-');
const unique = (/** @type {string[]} */ items) => [...new Set(items)];
const readdirIfExists = (/** @type {string} */ dir) =>
  existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : [];

function withoutFrontmatter(/** @type {string} */ text) {
  try {
    return readFrontmatter(text).body;
  } catch {
    return text;
  }
}

/** @param {any} vocabulary @returns {string[]} */
function vocabularyProblems(vocabulary) {
  const isWords = (/** @type {unknown} */ value) => Array.isArray(value) && value.every((word) => typeof word === 'string' && word);
  const isMap = (/** @type {unknown} */ value) => typeof value === 'object' && value !== null && !Array.isArray(value);
  const problems = [];
  for (const part of ['terms', 'keywords']) {
    if (!isMap(vocabulary[part])) problems.push(`"${part}" must be an object`);
    else for (const [key, words] of Object.entries(vocabulary[part])) if (!isWords(words)) problems.push(`"${part}": "${key}" must be a list of words`);
  }
  if (!isWords(vocabulary.filler)) problems.push('"filler" must be a list of words');
  if (!isMap(vocabulary.types)) problems.push('"types" must be an object');
  else for (const [type, rule] of Object.entries(vocabulary.types)) {
    if (!isWords(/** @type {any} */ (rule)?.words) || !isWords(/** @type {any} */ (rule)?.stems)) problems.push(`"types": "${type}" needs "words" and "stems"`);
  }
  if (!Array.isArray(vocabulary.referenceQueries) || vocabulary.referenceQueries.some((/** @type {any} */ r) => !r?.query || !/^\w+:.+/.test(r?.expect ?? ''))) {
    problems.push('"referenceQueries" must be a list of { "query", "expect": "type:name" }');
  }
  return problems;
}

/** Repository root when the site runs from its own folder. */
export const REPOSITORY = resolve(import.meta.dirname, '..', '..');
