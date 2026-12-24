# Compatibility

**Minimum Claude Code version: 2.1.110.** This is the minimum for the whole marketplace. The agent uses no newer feature.

| Claude Code | What needs it |
|---|---|
| 2.1.110 | `dependencies` in `plugin.json` are honoured when the marketplace entry does not repeat them |

## Requirements

- Any repository. Web questions need the WebSearch and WebFetch tools to be allowed.

## Dependencies

None.

## Tested with

Windows 11 with Claude Code 2.1.358, Node 22 and Git Bash. CI validates the manifests and runs the tests on Ubuntu.
