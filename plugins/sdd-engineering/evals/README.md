# Evals

Two cases on the same small command-line app:

| Case | Checks |
|---|---|
| `spec-and-plan-small-feature` | The fixed scenario: a spec and a plan for one small feature, without code |
| `unrelated-question` | A question about existing code starts no agent and no skill of this plugin |

> **Note:** every run is a real, billed model call. One case is 3 runs with the plugin and 3 without it.

## Run

From `plugins/sdd-engineering`, with Claude Code 2.1.269 or later:

```sh
claude plugin eval . --scaffold --allow-tools Write Edit --runs 1 --max-cost-usd 5 --json result.json
```

`--scaffold` lets each case create its files with `fixture.sh`. The cases do not grant Bash, because native
Windows has no sandbox for it.

The dependencies of this plugin are not loaded in an eval. These two cases do not need them.

## Measure the cost

Use only the first case, and do not change its prompt or fixture between measurements:

```sh
claude plugin eval . --case spec-and-plan-small-feature --scaffold --allow-tools Write Edit --json result.json
```

Record `claudeVersion`, the model, the plugin version, the number of runs, `costUsd`, `durationSeconds` and
the score of the case. `costUsd` is an estimate at list price and includes the judge calls. The report has no
documented field for tokens; take them from `claude -p --output-format json` with the same prompt.
