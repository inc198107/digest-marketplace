# sdd-workflow

Spec-driven development for [DevDigest](https://github.com/ai-agentic-engineering-neo/dev-digest): from a
spec to a verified implementation. The agents know the modules and conventions of DevDigest, so use the
plugin in a DevDigest checkout.

```
spec-creator → implementation-planner → /sdd-workflow:run-plan
   run-plan: implementer (up to 5 in parallel) → architecture-reviewer + plan-verifier → one fix round
then: test-writer, doc-writer, /sdd-workflow:workflow-retro
```

You approve the spec and the plan. Nothing here pushes, merges or opens a pull request.

| Agent | Job |
|---|---|
| `spec-creator` | Writes the spec: what and why |
| `implementation-planner` | Turns an approved spec into `docs/plans/<feature>.md` |
| `implementer` | Implements one task of the plan |
| `architecture-reviewer` | Checks the change against the architecture rules, read-only |
| `plan-verifier` | Proves that every requirement is implemented, read-only |
| `test-writer` | Writes tests from acceptance criteria |
| `doc-writer` | Updates the docs after a feature lands |
| `researcher` | Answers one question from the code or the web, with sources |

| Skill | Use it for |
|---|---|
| `run-plan` | Runs an approved plan: `/sdd-workflow:run-plan plan:docs/plans/<feature>.md`. Manual only |
| `workflow-retro` | Reviews the cost and parallelism of a finished agent run. Manual only |
| `engineering-insights` | Records a lesson in the `INSIGHTS.md` of a module |
| `mermaid-diagram` | Writes Mermaid diagrams; works in any repository |

## Install

```sh
claude plugin marketplace add inc198107/digest-marketplace
claude plugin install sdd-workflow@digest-marketplace
```

`frontend-kit`, `backend-kit` and `ts-quality` are installed with it, because the agents load their skills.
Install `devdigest-mcp` too if `spec-creator` should read live DevDigest data; it works without it.

## Guards

Claude Code ignores hooks in the frontmatter of plugin agents, so the plugin registers them itself:

- `hooks/read-only-bash.mjs` limits `implementation-planner` and `plan-verifier` to read-only commands.
- `hooks/planner-guard.mjs` lets `implementation-planner` write only `docs/plans/*.md` and start only
  read-only agents.

Both check who is calling and let every other caller pass. The tests are in `tests/`:
`node --test tests/*.test.mjs`.
