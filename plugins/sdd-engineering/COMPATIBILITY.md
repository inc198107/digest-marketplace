# Compatibility

**Minimum Claude Code version: 2.1.139.** The guards of the read-only agents need it. On 2.1.110 to 2.1.138 the plugin and its dependencies install, but the guards do not work.

| Claude Code | What needs it |
|---|---|
| 2.1.110 | Installing the dependencies listed in `plugin.json` |
| 2.1.139 | Hooks that start a program directly with `args`. Older versions do not run them correctly |
| 2.1.172 | `implementation-planner` can start a read-only research agent. Without it the planner reads the code itself |
| 2.1.193 | The settings change from `sdd-workflow` to `sdd-engineering` by themselves. Install the new name once to get its files. On older versions also uninstall `sdd-workflow` |
| 2.1.269 | `claude plugin eval`, only for running the evals |

## Requirements

- Node 22 or later on the PATH for the guards.
- Git, for `plan-verifier` and `run-plan`.
- Python 3, only for `workflow-retro` with the `deep` argument.
- Any repository. No DevDigest files are needed.

## Dependencies

| Plugin | Range |
|---|---|
| `research-tools` | `^1.0.0` |
| `architecture-review` | `^1.0.0` |
| `frontend-kit` | `^1.0.0` |
| `backend-kit` | `^1.0.0` |
| `ts-quality` | `^1.0.0` |

Claude Code installs them with this plugin. A range picks the highest matching release tag
`<plugin>--v<version>`; a copy outside the range keeps this plugin disabled. See
[plugin dependencies](https://code.claude.com/docs/en/plugins/dependencies.md).

## Tested with

Windows 11 with Claude Code 2.1.358, Node 22 and Git Bash, in a small JavaScript repository without DevDigest files.
The plugin and its dependencies also install with 2.1.110 and 2.1.139. CI validates the manifests and runs the tests
on Ubuntu.
