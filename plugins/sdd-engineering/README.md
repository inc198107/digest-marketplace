# sdd-engineering

Spec-driven development for any repository: from an idea to a spec, a plan, reviewed code, tests and docs. It
needs no DevDigest files.

```
spec-creator → you approve the spec
  → implementation-planner → you approve the plan
    → /sdd-engineering:run-plan
         implementer (up to 5 in parallel) → architecture-reviewer + plan-verifier → one fix round
then: test-writer, doc-writer, /sdd-engineering:workflow-retro
```

Nothing here pushes, merges or opens a pull request.

| Agent | Job |
|---|---|
| `spec-creator` | Asks what is unclear, then writes the spec: what and why |
| `implementation-planner` | Turns an approved spec into a plan: how and in what order |
| `implementer` | Implements one task of the plan |
| `plan-verifier` | Proves that every requirement is implemented, read-only |
| `test-writer` | Writes tests from acceptance criteria |
| `doc-writer` | Updates the docs after a feature lands |

| Skill | Use it for |
|---|---|
| `run-plan` | Runs an approved plan. Manual only |
| `workflow-retro` | Reviews the cost and parallelism of a finished agent run. Manual only |
| `engineering-insights` | Records a lesson in the `INSIGHTS.md` of a module |
| `mermaid-diagram` | Writes Mermaid diagrams |

## Install

```sh
claude plugin marketplace add https://github.com/inc198107/digest-marketplace.git
claude plugin install sdd-engineering@digest-marketplace
```

Five plugins are installed with it:

| Plugin | Used for |
|---|---|
| `research-tools` | The planner sends questions to `research-tools:researcher` |
| `architecture-review` | `run-plan` starts `architecture-review:architecture-reviewer` |
| `frontend-kit`, `backend-kit`, `ts-quality` | Skills the agents load when your repository uses that stack |

## Quick start

1. "Write a spec for exporting tasks to CSV." Answer the questions, read the spec, set `Status: approved`.
2. "Plan specs/SPEC-01-csv-export.md." Choose single-agent or multi-agent and read the plan.
3. `/sdd-engineering:run-plan plan:docs/plans/csv-export.md approve`

## Where files go

| File | Default | Change it with |
|---|---|---|
| Spec | `specs/<Spec ID>-<slug>.md` | `specsDir`, or name a path in the request |
| Plan | `docs/plans/<slug>.md` | `plansDir` only |
| Retro | one row in `docs/retros/ledger.md` | the `no-ledger` argument |

A spec template in the specs folder wins over the built-in one. No spec file is written while a mandatory requirement
has no acceptance criterion: `spec-creator` asks you to make it measurable first.

## Settings

Everything works without settings. To change a default, add `.claude/sdd-engineering.json` to your repository:

```json
{
  "specsDir": "design/specs",
  "plansDir": "design/plans",
  "checks": ["npm test", "cd api && npm run typecheck"]
}
```

Folders must be inside the repository, otherwise the default is used. `checks` are the commands that prove a
change works.

> **Note:** `plan-verifier` may run the commands in `checks`. Claude Code still asks for permission as usual,
> but review this file like a script.

## Repositories without tests

The agents look for a test command in the plan, in `checks`, in the docs, in the package scripts and in the CI
workflow. If there is none, they do not invent one:

- `implementation-planner` writes a result that a person can check and lists the gap as a risk.
- `implementer` reports `done (unverified)`.
- `plan-verifier` marks what only a run could prove as PARTIAL.
- `test-writer` stops and names the smallest test setup that fits. Adding it is your decision.

## Guards

The plugin hooks limit two agents and let every other caller pass:

- `hooks/read-only-bash.mjs` keeps `implementation-planner` and `plan-verifier` to read-only commands.
  `plan-verifier` may also run the usual test commands and your `checks`.
- `hooks/planner-guard.mjs` lets `implementation-planner` write only Markdown files in the plans folder and
  start only read-only agents.

No hook limits `spec-creator`. Its instructions allow it to write one spec file.

## Tests and evals

Run the tests with `node --test tests/*.test.mjs`. The evals live in the
[marketplace repository](https://github.com/inc198107/digest-marketplace/tree/main/evals), because they need the
dependencies of this plugin too. Every run is a real, billed model call.

## Versions

See [CHANGELOG.md](CHANGELOG.md) and [COMPATIBILITY.md](COMPATIBILITY.md).
