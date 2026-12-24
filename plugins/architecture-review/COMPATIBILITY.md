# Compatibility

**Minimum Claude Code version: 2.1.110.** Older versions do not install the dependencies.

| Claude Code | What needs it |
|---|---|
| 2.1.110 | Installing the dependencies listed in `plugin.json` |

## Requirements

- A repository with written architecture rules, for example `ARCHITECTURE.md`, decision records or `CLAUDE.md`. Without them the verdict is `NOT ASSESSED`.
- The `backend-kit` dependency brings a hook that needs 2.1.139. The hook acts only in a repository with `.claude/onion-architecture.json`.

## Dependencies

| Plugin | Range |
|---|---|
| `backend-kit` | `^1.0.0` |
| `frontend-kit` | `^1.0.0` |

Claude Code installs them with this plugin. A range picks the highest matching release tag
`<plugin>--v<version>`; a copy outside the range keeps this plugin disabled. See
[plugin dependencies](https://code.claude.com/docs/en/plugins/dependencies.md).

## Tested with

Windows 11 with Claude Code 2.1.358, Node 22 and Git Bash. CI validates the manifests and runs the tests on Ubuntu.
