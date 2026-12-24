# Compatibility

**Minimum Claude Code version: 2.1.139.** The gate needs it. On 2.1.110 to 2.1.138 the plugin installs, but the gate does not work.

| Claude Code | What needs it |
|---|---|
| 2.1.110 | Installing the dependencies listed in `plugin.json` |
| 2.1.139 | Hooks that start a program directly with `args`. Older versions do not run them correctly |
| 2.1.269 | `claude plugin eval`, only for running the evals |

## Requirements

- Node 22 or later and Git.
- The GitHub CLI, for the check of `gh pr merge`.
- A DevDigest checkout, or a repository with `.claude/pr-self-review.json`.

## Dependencies

| Plugin | Range |
|---|---|
| `frontend-kit` | `^1.0.0` |
| `backend-kit` | `^1.0.0` |
| `ts-quality` | `^1.0.0` |

Claude Code installs them with this plugin. A range picks the highest matching release tag
`<plugin>--v<version>`; a copy outside the range keeps this plugin disabled. See
[plugin dependencies](https://code.claude.com/docs/en/plugins/dependencies.md).

## Tested with

Windows 11 with Claude Code 2.1.358, Node 22 and Git Bash. CI validates the manifests and runs the tests on Ubuntu.
