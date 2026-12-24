import type { ArtifactType } from './types';

/** Every text of the interface. Components hold no text of their own. */

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

const TYPE: Record<ArtifactType, { one: string; many: string; inText: string }> = {
  plugin: { one: 'Plugin', many: 'Plugins', inText: 'plugin' },
  skill: { one: 'Skill', many: 'Skills', inText: 'skill' },
  agent: { one: 'Agent', many: 'Agents', inText: 'agent' },
  command: { one: 'Command', many: 'Commands', inText: 'command' },
  mcp: { one: 'MCP server', many: 'MCP servers', inText: 'MCP server' },
};

export const strings = {
  typeOne: (type: ArtifactType) => TYPE[type].one,
  typeMany: (type: ArtifactType) => TYPE[type].many,
  typeCount: (type: ArtifactType, n: number) => count(n, TYPE[type].inText),
  category: (value: string) => value.charAt(0).toUpperCase() + value.slice(1),
  list: (items: string[]) => items.join(', '),

  site: {
    description: (marketplace: string) => `Find Claude Code plugins, skills, agents and MCP servers in ${marketplace}.`,
    catalogTitle: (marketplace: string) => `${marketplace}: Claude Code plugin catalog`,
    pageTitle: (name: string, type: ArtifactType, marketplace: string) => `${name} (${TYPE[type].inText}) · ${marketplace}`,
    skip: 'Skip to the content',
    github: 'View on GitHub',
  },

  search: {
    heading: 'Say what you need. Find the Claude Code plugin that has it.',
    label: 'Search plugins, skills, agents and MCP servers in English or Ukrainian',
    placeholder: 'code review, or міграції бази даних',
    clear: 'Clear the search',
    submit: 'Search',
    back: 'Search the catalog',
    loading: 'Loading the search…',
    needsScript: 'Search and filters need JavaScript. The full list below works without it.',
    results: (n: number) => count(n, 'result'),
    artifacts: (n: number) => count(n, 'artifact'),
    alsoEnglish: 'Also searching in English for',
    resultsHeading: 'Search results',
    pluginsGroup: 'Plugins',
    contentsGroup: 'Inside the plugins',
  },

  filters: {
    title: 'Filters',
    type: 'Type',
    plugin: 'Plugin',
    category: 'Category',
    none: 'None active',
    active: (n: number) => `${n} active`,
    fromSearch: (label: string) => `${label} only, from your search`,
    remove: (label: string) => `Remove filter: ${label}`,
    clear: 'Clear filters',
    only: 'You are only looking at',
  },

  card: {
    with: (contents: string) => `with ${contents}`,
    in: (plugin: string) => `in ${plugin}`,
    external: 'kept in another repository',
    found: 'Found in',
    copy: 'Copy install',
    copied: 'Copied',
    copyLabel: (plugin: string) => `Copy the install command of ${plugin}`,
    copiedNote: 'Copied. Paste it into Claude Code:',
    deniedNote: 'Your browser blocked copying. The command is selected, so copy it yourself:',
  },

  empty: {
    query: (query: string) => `Nothing found for “${query}”`,
    filters: 'Nothing matches these filters',
    marketplace: 'No plugins yet',
    marketplaceNote: 'Plugins appear here as soon as they are added to the marketplace on GitHub.',
    suggest: 'Missing something? Suggest it, and the maintainers will see what you were looking for.',
    suggestAction: 'Suggest it on GitHub',
    suggestNote: 'Opens a new issue with your search in the title. Nothing is sent until you submit it.',
    issueTitle: (query: string) => (query ? `Suggest an artifact: ${query}` : 'Suggest an artifact'),
  },

  failed: {
    title: 'Search did not load',
    note: 'The search data could not be downloaded. Check your connection and try again. Artifact pages still open from their own links.',
    retry: 'Try again',
  },

  notFound: {
    title: 'This page is not in the catalog',
    before: 'The artifact may have been renamed or removed. Search for it, or ',
    link: 'browse the full list',
    after: '.',
  },

  install: {
    title: 'Install',
    copy: 'Copy command',
    copied: 'Copied',
    idle: 'Paste it into Claude Code.',
    copiedNote: 'Copied. Paste it into Claude Code.',
    copiedBothNote: 'Copied. Run them in Claude Code one after the other.',
    deniedNote: 'Your browser blocked copying. The command is selected, so press Ctrl+C or ⌘C.',
    older: 'Claude Code older than 2.1.275? Use two commands',
    copyBoth: 'Copy both commands',
    wholeBefore: 'This installs the whole ',
    wholeAfter: ' plugin.',
    alsoGet: ' You also get ',
    onlyOne: (type: ArtifactType) => ` This ${TYPE[type].inText} is the only artifact in it.`,
    needs: (n: number) => `It needs ${NUMBERS[n] ?? n} other ${n === 1 ? 'plugin' : 'plugins'}: `,
  },

  access: {
    title: 'What it can run on your machine',
    nothing: 'Nothing.',
    nothingNote: ' This plugin has no hooks, MCP servers, commands or scripts. It only adds instructions that Claude reads.',
    unknown: 'The contents of this plugin are in another repository, so this page cannot tell what it runs. Read its source before you install it.',
    hooks: (n: number) => count(n, 'hook'),
    event: 'Event',
    appliesTo: 'Applies to',
    before: 'Runs before',
    after: 'Runs after',
    everything: 'Every time',
    command: 'Command',
    scripts: (n: number) => count(n, 'script'),
    moreScripts: (n: number) => count(n, 'more script', 'more scripts'),
    mcpServers: 'MCP servers',
    env: 'Environment variables:',
    headers: 'Request headers:',
    commands: 'Commands added to your PATH',
    other: 'Other things that run',
    none: 'None.',
    serverCommand: 'Command it starts',
    serverLocal: 'A local process that talks to Claude Code over stdio.',
    serverAddress: 'Address it connects to',
    serverRemote: 'A server outside your machine.',
    serverEnv: 'Environment variables it reads',
    serverHeaders: 'Request headers it sends',
    namesOnly: 'Only the names are listed here, never the values.',
  },

  agent: {
    tools: 'Tools it can use',
    onlyThese: 'It declares only these, so it cannot use any other tool.',
    allTools: 'All tools.',
    allToolsNote: ' This agent declares no list, so it can use every tool Claude Code gives it.',
    exceptNote: ' This agent can use every tool Claude Code gives it, except:',
    except: 'It cannot use:',
    noTools: 'It declares an empty list, so it cannot use any tool.',
    skills: 'Skills it uses',
    from: 'from ',
    unavailable: 'Not available in this marketplace',
    installedWith: (plugins: string[], plugin: string) =>
      `${plugins.length === 1 ? `${plugins[0]} is` : plugins.length === 2 ? 'Both plugins are' : 'These plugins are'} installed with ${plugin}.`,
    installedSeparately: (plugins: string[]) => `Install ${plugins.join(' and ')} separately to use ${plugins.length === 1 ? 'its' : 'their'} skills.`,
    ignoredBefore: 'The file also sets ',
    ignoredStrong: (n: number) => (n === 1 ? 'It has no effect:' : 'They have no effect:'),
    ignoredAfter: (n: number) => ` Claude Code ignores ${n === 1 ? 'this field' : 'these fields'} in plugin agents.`,
  },

  skill: {
    before: 'Before you install',
    allowed: (type: ArtifactType) => `This ${TYPE[type].inText} pre-approves these tools, so Claude Code does not ask before it uses them:`,
    noneAllowed: (type: ArtifactType) => `This ${TYPE[type].inText} pre-approves no tools. Claude Code asks you as usual.`,
    pluginPrefix: 'Its plugin ',
    pluginRuns: 'runs ',
    pluginBundles: 'bundles ',
    pluginStarts: 'starts ',
    pluginAdds: 'adds ',
    pluginQuiet: 'Its plugin runs nothing on its own.',
    see: (plugin: string) => `See what ${plugin} runs`,
    commands: (n: number) => count(n, 'command'),
  },

  plugin: {
    inside: 'What is inside',
    details: 'Details',
    version: 'Version',
    license: 'License',
    category: 'Category',
    dependsOn: 'Depends on',
    dependencies: (n: number) => (n === 0 ? 'No other plugin' : count(n, 'plugin')),
    notSet: 'Not stated',
    external: 'The description comes from the marketplace. The contents are not listed, because they live in the other repository.',
  },

  files: {
    title: (n: number) => count(n, 'file'),
    more: (n: number) => count(n, 'more file', 'more files'),
    hidden: (n: number) => `Plus ${count(n, 'test and eval file', 'test and eval files')}.`,
    source: 'View source on GitHub',
    externalSource: 'View its source',
    showRest: (titles: string[]) => (titles.length > 0 ? `Show the rest: ${titles.join(', ')}` : 'Show the rest'),
  },
};
