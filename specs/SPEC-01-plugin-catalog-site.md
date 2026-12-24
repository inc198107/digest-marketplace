# Spec: Plugin Catalog Site
Spec ID: SPEC-01
Status: approved
Supersedes: none

## Problem and user
A developer who uses Claude Code hears about the `digest-marketplace` repository and wants to know
whether it has something for their task ("I need a skill for code review"). Today they have to browse
folders on GitHub, open `SKILL.md` files one by one and work out which plugin contains the skill,
because Claude Code installs plugins, not single skills. Descriptions are in English, while many users
of this marketplace phrase their need in Ukrainian, so GitHub's own search finds nothing for them.

The catalog is a static site on GitHub Pages. There is no backend: everything the site shows is
prepared when the repository changes, and search runs in the visitor's browser.

## Goals / Non-goals
- Goal: one search box over all plugins, skills, agents, commands and MCP servers of the marketplace,
  including the text of their documentation, with results shown as cards.
- Goal: a need phrased in Ukrainian or English finds the matching artifact.
- Goal: from any card the visitor gets to the command that installs the right plugin.
- Goal: before installing, the visitor sees what the plugin can run or access.
- Goal: a search without results turns into a request the maintainers can see.
- Goal: the site always matches the `main` branch, with no manual step after a merge.
- Non-goal: a plugin set builder that generates `.claude/settings.json` (phase 2).
- Non-goal: a stable public `catalog.json` for other tools, or a skill that lets Claude search it (phase 2).
- Non-goal: suggestions based on a pasted `package.json` (phase 2).
- Non-goal: `claude-cli://` "open in Claude Code" links (phase 2).
- Non-goal: a "what's new" page and RSS (phase 2).
- Non-goal: ratings, comments, install counters and accounts; they need a backend.
- Non-goal: LLM or semantic search; it needs an API key in the browser or a large model download.
- Non-goal: a Ukrainian interface, a language switch or translated artifact descriptions; the site is in
  English and only search understands Ukrainian.
- Non-goal: Russian queries; they can be added later as search vocabulary entries.
- Non-goal: installing a plugin from the browser.

## User stories
- As a developer, I want to describe my need in my own words, so that I find a suitable artifact without
  knowing its name.
- As a developer, I want to see which plugin contains a skill and copy its install command, so that I can
  start using it in Claude Code.
- As a cautious developer, I want to see hooks, MCP servers and tools before installing, so that I know
  what will run on my machine.
- As a team member, I want to send a colleague a link to a search or an artifact.
- As a maintainer, I want to see what people looked for and did not find.

## Acceptance criteria (EARS)
**Catalog content (built from the repository)**
- AC-1 (Ubiquitous): The catalog shall contain every plugin listed in `.claude-plugin/marketplace.json`.
- AC-2 (Ubiquitous): The catalog shall contain every skill, agent, command and MCP server of each listed
  plugin whose files are in this repository.
- AC-3 (Ubiquitous): The catalog shall contain no artifact of a plugin that is missing from
  `.claude-plugin/marketplace.json`.
- AC-4 (Ubiquitous): The catalog shall take no artifact and no search text from `evals/`, `tests/` and
  `dist/` folders, license files and third-party notices.
- AC-5 (Event-driven): WHEN a commit reaches `main` and the catalog build succeeds, the published site
  shall show the content of that commit without a manual step.
- AC-6 (Unwanted behaviour): IF `marketplace.json`, a plugin manifest, the frontmatter of a skill, agent
  or command, or the search vocabulary cannot be read, THEN the catalog build shall fail with a message
  that names the file. Frontmatter that `claude plugin validate` accepts counts as readable, even when it
  is not strict YAML.
- AC-7 (Unwanted behaviour): IF a plugin, skill or agent has no description, THEN the catalog build shall
  fail with a message that names the file.
- AC-8 (Unwanted behaviour): IF the catalog build fails, THEN the previously published site shall stay
  available unchanged.
- AC-9 (Event-driven): WHEN a pull request is opened or updated, the catalog build shall run its checks
  without publishing the site.

**Search**
- AC-10 (Ubiquitous): Search shall cover the name, keywords, description and Markdown documentation
  (main file, references, README) of every artifact.
- AC-11 (Event-driven): WHEN the visitor changes the query, the results shall update without a page
  reload and without pressing a button.
- AC-12 (Ubiquitous): Search shall ignore letter case, treat the apostrophes `'`, `’` and `ʼ` as the same
  character, and match the parts of hyphenated names (`self review` finds `pr-self-review`).
- AC-13 (Ubiquitous): Search shall match a query word of 3 or more characters with words that start with it.
- AC-14 (Ubiquitous): Search shall match a query word of 5 or more characters with words that differ from
  it by one character (`typscript` finds `typescript-expert`).
- AC-15 (Event-driven): WHEN a query contains a Ukrainian word listed in the search vocabulary, in any of
  its inflected forms, search shall also look for the English terms listed for that word.
- AC-16 (Event-driven): WHEN a query contains filler words from the search vocabulary ("I need", "for",
  and their Ukrainian equivalents), search shall ignore them.
- AC-17 (Event-driven): WHEN a query contains an artifact type word ("skill", "agent", "plugin", and their
  Ukrainian equivalents) together with other search words, search shall apply the matching type filter.
- AC-18 (State-driven): WHILE a type filter comes from a query word, the site shall show it as an active
  filter that the visitor can remove.
- AC-19 (Ubiquitous): Results shall be ordered by the number of matched query words, then by the
  field matched (name, keywords, description, documentation), then by name.
- AC-20 (Ubiquitous): For each query of the reference set below, search shall return the expected artifact
  among the first 3 results.
- AC-21 (State-driven): WHILE the query is empty and no filter is active, the site shall show all plugins
  first and then all other artifacts, each group ordered by name.

Reference set for AC-20. Ukrainian queries are given here in translation; their exact wording is stored with
the search vocabulary:

| Query | Language | Expected artifact |
|---|---|---|
| I need a skill for code review | Ukrainian | `pr-self-review` (skill) |
| database migrations | Ukrainian | `drizzle-orm-patterns` (skill) |
| tests for react components | Ukrainian | `react-testing-library` (skill) |
| architecture diagram | Ukrainian | `mermaid-diagram` (skill) |
| security | Ukrainian | `security` (skill) |
| schema validation | Ukrainian | `zod` (skill) |
| need an agent for documentation | Ukrainian | `doc-writer` (agent) |
| an agent that writes a plan | Ukrainian | `implementation-planner` (agent) |
| an agent for research | Ukrainian | `researcher` (agent) |
| code review | English | `pr-self-review` (skill) |
| postgres schema | English | `postgresql-table-design` (skill) |
| typscript | English, misspelled | `typescript-expert` (skill) |

**Cards and filters**
- AC-22 (Ubiquitous): Each card shall show the artifact's name, type, description and the plugin that
  contains it.
- AC-23 (State-driven): WHILE a query is active, each card shall highlight the matched words in its name
  and description.
- AC-24 (Unwanted behaviour): IF an artifact matches only in its documentation, THEN its card shall show a
  fragment of the matching text and the name of the file it comes from.
- AC-25 (Ubiquitous): The site shall offer filters by artifact type, plugin and category.
- AC-26 (Ubiquitous): Each filter value shall show the number of results it gives for the current query.
- AC-27 (Event-driven): WHEN the query or a filter changes, the page address shall change to one that
  reproduces the same query and filters when opened.
- AC-28 (Ubiquitous): The site shall show the total number of results for the current query and filters.

**Artifact page**
- AC-29 (Ubiquitous): Every artifact shall have its own page with a permanent address that opens directly.
- AC-30 (Ubiquitous): The artifact page shall show the full description, the rendered main document, the
  list of the artifact's files and a link to its source on GitHub.
- AC-31 (Ubiquitous): The plugin page shall list all artifacts of the plugin with links to their pages, its
  version, its license and the plugins it depends on.
- AC-32 (Event-driven): WHEN an agent declares skills it uses, the agent page shall list them with the
  plugin that contains each one, because it can be a different plugin.
- AC-33 (Unwanted behaviour): IF a declared skill is not in the catalog, THEN the agent page shall show its
  name without a link and mark it as not available in this marketplace.

**Installation**
- AC-34 (Ubiquitous): Every artifact page shall show the install command of the plugin that contains the
  artifact: `/plugin install <plugin> --marketplace <owner>/<repo>`.
- AC-35 (Ubiquitous): Every artifact page of a skill, agent, command or MCP server shall state that the
  command installs the whole plugin and name the other artifacts that come with it.
- AC-36 (Ubiquitous): Every artifact page shall offer the two-command alternative for Claude Code versions
  before 2.1.275: `/plugin marketplace add <owner>/<repo>` and `/plugin install <plugin>@<marketplace>`.
- AC-37 (Ubiquitous): `<owner>/<repo>` and `<marketplace>` in the commands shall come from the repository
  being built and its `marketplace.json`, not from fixed text.
- AC-38 (Event-driven): WHEN the visitor activates the copy action, the site shall put the command on the
  clipboard and confirm it on screen.
- AC-39 (Unwanted behaviour): IF the browser denies clipboard access, THEN the site shall select the command
  text so that the visitor can copy it manually.

**What the plugin can access**
- AC-40 (Ubiquitous): The plugin page shall list the plugin's hooks (event and command), MCP servers
  (command or address, names of environment variables), commands added to the PATH (`bin/`) and other
  bundled executable scripts.
- AC-41 (Ubiquitous): The agent page shall list the tools the agent declares, or state that it can use all
  tools when it declares none.
- AC-42 (Ubiquitous): The skill page shall list the tools the skill pre-approves through `allowed-tools`.
- AC-43 (Unwanted behaviour): IF an agent file declares `hooks`, `mcpServers` or `permissionMode`, THEN its
  page shall not present them as active, because Claude Code ignores these fields in plugin agents.
- AC-44 (Unwanted behaviour): IF a plugin has no hooks, MCP servers, commands or scripts, THEN its page shall say so
  explicitly.

**Nothing found**
- AC-45 (Unwanted behaviour): IF a search has no results, THEN the site shall show the active filters with
  an action that clears them, and an action that suggests a new artifact.
- AC-46 (Event-driven): WHEN the visitor activates the suggestion action, the site shall open GitHub's new
  issue form with the query already in the title.
- AC-47 (Ubiquitous): The site shall send the query to GitHub only through the suggestion action.

**Accessibility and language**
- AC-48 (Ubiquitous): Search, filters, cards and copy actions shall be usable with the keyboard alone, with
  a visible focus indicator.
- AC-49 (Event-driven): WHEN the results change, the site shall announce the number of results in a polite
  live region.
- AC-50 (Ubiquitous): The interface text shall be English.
- AC-51 (removed: the interface and all artifacts are in English, so there is no second language to mark)

## Edge cases
- The query consists only of filler words ("I need"): treated as an empty query (AC-21).
- The query is only a type word ("skill"): it is searched as ordinary text (AC-17 needs other words).
- A Ukrainian word missing from the vocabulary: it is searched as written; with no
  match the visitor gets the "nothing found" state (AC-45), and the resulting issue
  shows maintainers which word to add.
- A query longer than 200 characters: only the first 200 characters are used, in search, in the address and
  in the issue title.
- Two artifacts with the same name in different plugins: two cards, distinguished by plugin (AC-22), with
  different page addresses (AC-29).
- An agent uses skills from another plugin: AC-32.
- A plugin whose source is another repository: only its plugin card and page are shown, with the data from
  `marketplace.json` and a link to its source.
- No plugin has a category: the category filter is not shown.
- An artifact was renamed or removed: its old address shows a "not found" page with the search box.
- An address with an unknown filter value: that filter is ignored and the other parameters still apply.
- The search data fails to load: the site shows an error with a retry action; artifact pages still open.
- JavaScript is disabled: artifact pages and the full list stay readable; search is unavailable.
- An empty marketplace (no plugins): the build succeeds and the site shows an empty state.

## Non-functional requirements
- Performance: results appear within 100 ms after a query change on a mid-range laptop with 100 artifacts.
- Size: the search data is at most 300 KB compressed for up to 50 artifacts. A prototype index over the
  current 24 skills and agents, documentation included, was 83 KB compressed (measured 2026-12-23, without the MCP server and plugin cards).
- Limits: the site makes no GitHub API calls while it is being viewed, so visitors cannot hit its rate limit.
- Privacy: no cookies, analytics or third-party requests; queries stay in the browser (AC-47).
- Accessibility: WCAG 2.1 AA; artifact types and warnings are not distinguished by colour alone.
- Compatibility: the current and previous major versions of Chrome, Edge, Firefox and Safari; screens from
  360 px wide.
- Hosting: the site works under the project path `/digest-marketplace/`, not only at a domain root.
- Verification: AC-20 is an automated test that runs in the catalog build, so a vocabulary or content change
  that breaks a reference query blocks publishing.

## Inputs and provenance
| Data | Kind | Source (route, contract, table, repo-intel, GitHub, LLM, user) | Freshness | When missing |
|---|---|---|---|---|
| Plugin list, description, category | deterministic: file | `.claude-plugin/marketplace.json` | each build | build fails (AC-6) |
| Plugin version, license, keywords, dependencies | deterministic: file | `plugins/*/.claude-plugin/plugin.json` (the version is kept only there) | each build | the field is not shown |
| Skill, agent and command name and description | deterministic: frontmatter | `SKILL.md`, `agents/*.md`, `commands/*.md` | each build | no description: build fails (AC-7) |
| Documentation text | deterministic: Markdown files of the artifact | the artifact's folder, without `evals/` and `tests/` | each build | search uses the other fields |
| Hooks, MCP servers, commands, scripts | deterministic: files | `hooks/hooks.json`, `.mcp.json`, `bin/`, manifest, script files | each build | "none" is stated (AC-44) |
| Search vocabulary | maintained by hand | one vocabulary file in the repository | each build | build fails (AC-6) |
| Repository owner and name | deterministic: build environment | GitHub Actions | each build | build fails |
| Query and filters | user | search box, page address | live | full list (AC-21) |
| LLM | none: 0 LLM calls | — | — | — |

## Untrusted inputs
- Artifact Markdown can come from outside contributors: it is rendered with raw HTML and scripts removed,
  and links are limited to `http`, `https` and relative addresses.
- Names, descriptions, hook commands and file names are shown as plain text.
- The query and filters from the page address are shown as plain text and never inserted as HTML.
- The query is URL-encoded before it goes into the GitHub issue address.
- The build reads plugin files and never runs plugin scripts, hooks or MCP servers.
- MCP server environment variables are shown by name only, never with their values.

## Modules and external contract (optional)
```mermaid
sequenceDiagram
  participant M as Maintainer
  participant R as Repository (main)
  participant B as Catalog build (GitHub Actions)
  participant P as GitHub Pages
  participant V as Visitor's browser
  participant I as GitHub Issues
  M->>R: merge a plugin change
  R->>B: start the build
  B->>B: validate, collect artifacts, build search data, run reference queries
  B->>P: publish the site
  V->>P: open the catalog
  P-->>V: pages and search data
  V->>V: search locally
  V->>I: suggest an artifact (only on the visitor's action)
```

What the visitor sees when a step fails: build fails → the previous site (AC-8); search data does not load →
an error with a retry action; GitHub Issues is unavailable → GitHub's own error page in a separate tab.

What other people depend on:
- **Page addresses.** Search: parameters `q`, `type`, `plugin`, `category`. Artifact: plugin, type and name
  are part of the address. Published addresses do not change unless the artifact is renamed.
- **Search vocabulary.** One file in the repository with five parts: Ukrainian words with their English
  terms, filler words, artifact type words, optional extra keywords per artifact, and the reference queries
  of AC-20. It is separate from the artifacts, so adding Ukrainian keywords does not change skill files or
  add text to Claude's context.

Dependencies outside this spec:
- The repository rule "English only" covers skills, docs, comments and trigger phrases (`CONTRIBUTING.md`,
  rule 1). `scripts/validate.mjs` rejects Cyrillic text in `plugins/` and in Markdown files at the repository
  root, so the search vocabulary must be stored outside those places.
- The repository owner must enable GitHub Pages with GitHub Actions as its source.

## Open questions
None.
