# Compatibility

**Minimum Claude Code version: 2.1.139.** The post-edit hook needs it. The skills alone work from 2.1.110.

| Claude Code | What needs it |
|---|---|
| 2.1.91 | Commands in `bin/` on the PATH of the Bash tool |
| 2.1.139 | Hooks that start a program directly with `args`. Older versions do not run them correctly |
| 2.1.269 | `claude plugin eval`, only for running the evals |

## Requirements

- Node 22 or later and Bash (Git Bash on Windows) for the commands and the hook.
- For `onion-check`: `dependency-cruiser` and `@ast-grep/napi` in the backend package, and `.claude/onion-architecture.json`. The setup is in the [enforcement reference](skills/onion-architecture/references/enforcement.md).
- The skills are written for TypeScript.

## Dependencies

None.

## Tested with

Windows 11 with Claude Code 2.1.358, Node 22 and Git Bash. CI validates the manifests and runs the tests on Ubuntu.
