export type ArtifactType = 'plugin' | 'skill' | 'agent' | 'command' | 'mcp';

/** What a card shows. */
export interface Artifact {
  id: string;
  type: ArtifactType;
  name: string;
  plugin: string;
  category: string | null;
  keywords: string[];
  description: string;
  /** Address of the page, relative to the site. */
  path: string;
  /** Plugins of this repository only. */
  counts?: Record<Exclude<ArtifactType, 'plugin'>, number>;
  /** The plugin is kept in another repository, so its contents are unknown. */
  external?: boolean;
}

export interface CatalogData {
  /** `owner/name` on GitHub. */
  repo: string;
  /** Name of the marketplace, the part after `@` in install commands. */
  marketplace: string;
  /** File with the documentation text, relative to the site. */
  searchData: string;
  artifacts: Artifact[];
}

/** Documentation text of one artifact: pairs of file and text. */
export interface SearchDocs {
  id: string;
  docs: [file: string, text: string][];
}

export interface RenderedDocument {
  file: string;
  html: string;
  restTitles: string[];
  restHtml: string;
}

export interface McpServer {
  name: string;
  remote: boolean;
  run: string;
  env: string[];
  headers: string[];
}

export interface PluginAccess {
  hooks: { event: string; matcher: string[]; run: string }[];
  mcpServers: McpServer[];
  commands: string[];
  scripts: string[];
  other: string[];
}

export interface PluginDetails {
  version: string | null;
  license: string | null;
  dependencies: { name: string; version: string | null; id: string | null }[];
}

export type UsedSkill =
  | { name: string; id: string; plugin: string; installed: boolean }
  | { name: string; id: null };

/** What an artifact page shows on top of its card. */
export interface PageData {
  id: string;
  sourceUrl: string | null;
  files: string[];
  hiddenFiles?: number;
  documents: RenderedDocument[];
  /** Plugins. */
  details?: PluginDetails;
  access?: PluginAccess | null;
  contents?: string[];
  /** Agents. `null` means every tool. */
  tools?: string[] | null;
  disallowedTools?: string[];
  skills?: UsedSkill[];
  ignoredFields?: string[];
  /** Skills and commands. */
  allowedTools?: string[];
  /** MCP servers. */
  server?: McpServer;
}
