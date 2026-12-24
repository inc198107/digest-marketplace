# Compatibility

**Minimum Claude Code version: 2.1.110.** This is the minimum for the whole marketplace.

| Claude Code | What needs it |
|---|---|
| 2.1.110 | `dependencies` in `plugin.json` are honoured when the marketplace entry does not repeat them |

## Requirements

- Node 22 or later on the PATH.
- A running DevDigest API, by default at `http://localhost:3001`.

## Dependencies

None.

## Tested with

Windows 11 with Claude Code 2.1.358, Node 22 and Git Bash. CI validates the manifests and runs the tests on Ubuntu.
