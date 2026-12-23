# Contributing

## Layout

```
.claude-plugin/marketplace.json   the catalog
plugins/<name>/
  .claude-plugin/plugin.json      the manifest; nothing else goes in this folder
  skills/<skill>/SKILL.md
  agents/<agent>.md
  hooks/hooks.json
  bin/                            commands on the PATH of the Bash tool
  evals/  tests/
  README.md  LICENSE
scripts/                          repository checks and the MCP build
```

## Rules

1. **English only.** Skills, docs, comments and trigger phrases.
2. **The version lives only in `plugin.json`.** Raise it with every change to the plugin, otherwise users keep
   the old copy. Major: a rule or a command changes meaning or goes away. Minor: something new. Patch: a fix.
3. **Never rename a published plugin.** If you must, add the old name to `renames` in `marketplace.json`.
4. **A plugin sees only its own files.** It is copied to a cache when it is installed. Use
   `${CLAUDE_SKILL_DIR}` or `${CLAUDE_PLUGIN_ROOT}` for its files, never `.claude/skills/...` or `../`.
5. **Use scoped names across components:** `sdd-workflow:implementer` for an agent, `ts-quality:zod` for a
   skill, `mcp__plugin_<plugin>_<server>__<tool>` for an MCP tool. List the other plugin in `dependencies`.
6. **No `hooks`, `mcpServers` or `permissionMode` in an agent.** Claude Code ignores them in plugins. Put the
   hook in `hooks/hooks.json` and check `agent_type` in the script.
7. **A hook must stay quiet elsewhere.** It runs in every project where the plugin is enabled.
8. **Third-party content needs a licence** that allows redistribution, and a row in the
   `THIRD_PARTY_NOTICES.md` of the plugin.
9. **Commands in `bin/` must be executable:** `git update-index --chmod=+x plugins/<name>/bin/<command>`.

## Check your change

```sh
node scripts/validate.mjs --base origin/main
node --test plugins/*/tests/*.test.mjs
claude plugin validate . --strict
claude plugin validate plugins/<name> --strict
```

The marketplace check does not look inside the plugins, so validate each changed plugin as well. CI runs all
of this on every pull request.

To try a plugin without installing it, start `claude --plugin-dir plugins/<name>`. For a plugin with
dependencies, pass `--plugin-dir` once for each.

## Release

1. Merge the pull request with the raised version. Users get it with their next update.
2. Tag it: `claude plugin tag plugins/<name> --push`. This creates `<name>--v<version>`.
