# research-tools

A read-only agent that answers one question with evidence. It works in any repository.

| Agent | Job |
|---|---|
| `researcher` | Answers a question from the repository, the web or both. Every finding has a file and line, or a URL and date. It lists what it could not find |

## Install

```sh
claude plugin marketplace add inc198107/digest-marketplace
claude plugin install research-tools@digest-marketplace
```

## Use

Ask for it by name: "Use the researcher agent to find out where we validate webhook signatures".

From a skill or another agent, start it as `research-tools:researcher`. A bare `researcher` is not found.
List this plugin in the `dependencies` of yours.

The agent has five tools: Read, Glob, Grep, WebSearch and WebFetch. It cannot edit files or run commands, so
it does not answer questions about git history.

## Versions

See [CHANGELOG.md](CHANGELOG.md) and [COMPATIBILITY.md](COMPATIBILITY.md).
