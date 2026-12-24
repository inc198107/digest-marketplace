# Contributing

Read these first:

- [Plugin guidelines](docs/PLUGIN-GUIDELINES.md): what a plugin must have and must not do
- [Security](docs/SECURITY.md): secrets, paths, hooks, and what to do after an unsafe release
- [Releases](docs/RELEASES.md): versions, tags, channels and rollback

## Layout

```
.claude-plugin/marketplace.json   the catalog
plugins/<name>/                   one folder per plugin
docs/                             rules for this repository
evals/                            evals of plugins with dependencies
scripts/                          repository checks, release helpers and the MCP build
```

## Change a plugin

1. Make the change and raise `version` in `plugin.json`. The version lives nowhere else.
2. Add the entry to `CHANGELOG.md`, and update `README.md` and `COMPATIBILITY.md` if they are affected.
3. If the description changed, copy it to `marketplace.json`.
4. Run the checks below and open a pull request.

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

Evals are real, billed model calls. CI does not run them. [evals/README.md](evals/README.md) says how to run them
and how to measure the cost of `sdd-engineering`.
