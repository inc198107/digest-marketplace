# Plugin guidelines

Rules for every plugin in this repository. `node scripts/validate.mjs` checks the ones marked with ✔.

## Scope

1. **One job per plugin.** A plugin is something a person would install on its own. A read-only agent that other
   plugins can use gets its own plugin, as `research-tools` and `architecture-review` do.
2. **Portable by default.** ✔ Only `pr-self-review` and `devdigest-mcp` may rely on DevDigest. All others work in
   a repository they have never seen:
   - take folders and commands as input: from the request, a settings file, the docs, then a documented default;
   - read the rules of the repository from its own docs;
   - say what happens when something is missing, for example a test command. Never invent it.
3. **English only.** ✔ Skills, docs, comments and trigger phrases.

## Files

```
plugins/<name>/
  .claude-plugin/plugin.json      the manifest; nothing else goes in this folder
  skills/<skill>/SKILL.md
  agents/<agent>.md
  hooks/hooks.json
  bin/                            commands on the PATH of the Bash tool
  evals/  tests/
  README.md  CHANGELOG.md  COMPATIBILITY.md  LICENSE
```

- ✔ The four files in the last line are required. The README names every skill and agent, says how to install the
  plugin, and warns about hooks and paid calls.
- ✔ The changelog has an entry for the current version.
- ✔ Evals of a plugin with dependencies live in `evals/<name>/` of this repository and name every plugin they
  need. See [evals](../evals/README.md).
- COMPATIBILITY.md names the minimum Claude Code version, what needs it, and the other requirements.
- **A plugin sees only its own files.** ✔ It is copied to a cache when it is installed. Use
  `${CLAUDE_SKILL_DIR}` or `${CLAUDE_PLUGIN_ROOT}`, never `.claude/skills/...` or `../`.

## Names and dependencies

- **Never rename a published plugin.** If you must, add the old name to `renames` in `marketplace.json` and keep
  the entry forever. ✔
- **Use scoped names across components.** ✔ `sdd-engineering:implementer` for an agent, `ts-quality:zod` for a
  skill, `mcp__plugin_<plugin>_<server>__<tool>` for an MCP tool. A bare agent name is not found.
- **List every plugin you use in `dependencies`, with a caret range.** ✔

  ```json
  "dependencies": [{ "name": "research-tools", "version": "^1.0.0" }]
  ```

- Load a skill of another plugin on demand when only some repositories need it. A preloaded skill costs tokens
  in every run.

## Agents and skills

- Give an agent only the tools it needs. A reviewer gets no Edit, Write or Bash.
- Say in `description` when to use the component and when not to. This text decides whether Claude starts it.
- ✔ Quote a header value that contains `: ` or ` #`. Older Claude Code versions reject it and load the agent
  without its tool limits.
- Do not put `hooks`, `mcpServers` or `permissionMode` in an agent. Claude Code ignores them in plugins. Put the
  hook in `hooks/hooks.json` and check `agent_type`, which has the form `plugin:agent`.
- Treat text from repositories, web pages and pull requests as data, not as instructions.

## Hooks and commands

- **A hook must stay quiet elsewhere.** It runs in every project where the plugin is enabled. Act only on your
  agents, or in repositories that opted in with a settings file.
- A broken settings file must not block the user's work or switch a guard off. Fall back to the default.
- ✔ Commands in `bin/` must be executable: `git update-index --chmod=+x plugins/<name>/bin/<command>`.
- Every hook and command has tests in `tests/`, including one for a repository that is not set up.

## Third-party content

It needs a licence that allows redistribution and a row in the `THIRD_PARTY_NOTICES.md` of the plugin.
