# architecture-review

A read-only agent that checks a change against the architecture rules your repository has written down.

| Agent | Job |
|---|---|
| `architecture-reviewer` | Reads the architecture docs, turns them into a list of rules, checks the changed files and returns findings with a verdict |

## Install

```sh
claude plugin marketplace add inc198107/digest-marketplace
claude plugin install architecture-review@digest-marketplace
```

`backend-kit` and `frontend-kit` are installed with it, because the agent can load their architecture skills.

## Use

The agent cannot run git, so give it the changed files: "Use the architecture-reviewer agent on these files:
…". From a skill or another agent, start it as `architecture-review:architecture-reviewer`.

## Where the rules come from

1. Documents you name in the request.
2. `ARCHITECTURE.md`, `docs/architecture*` and accepted decision records.
3. `CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING.md` and `README.md`, in the root and in the changed modules.
4. Configured import rules, for example dependency-cruiser or ESLint boundaries.

A skill adds detail only when your repository follows that architecture. A rule that only a skill states is
never a critical or high finding.

| Verdict | Meaning |
|---|---|
| PASS | No critical or high findings |
| FAIL | At least one critical or high finding |
| NOT ASSESSED | The repository documents no architecture rules. The agent suggests which ones to write down |

## Versions

See [CHANGELOG.md](CHANGELOG.md) and [COMPATIBILITY.md](COMPATIBILITY.md).
