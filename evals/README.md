# Evals of plugins with dependencies

`claude plugin eval` loads only the plugins that a case names, and rejects a plugin whose dependencies are not
among them. A case may name plugins only below the folder of the eval target. So the evals of `sdd-engineering`
and `pr-self-review` live here and name every plugin they need. Plugins without dependencies keep their evals in
`plugins/<name>/evals/`.

> **Note:** every run is a real, billed model call. CI does not run evals.

## Run

From the repository root, with Claude Code 2.1.269 or later:

```sh
claude plugin eval . --case unrelated-question --scaffold --allow-tools Write Edit --runs 1 --ablation none
```

- `--scaffold` lets a case create its files with `fixture.sh`.
- `--ablation none` skips the second half of the runs, which has no plugins.
- The cases do not grant Bash, because native Windows has no sandbox for it.

The first lines of the output name the loaded plugins. If an agent of the plugin was never called, look for
`plugin_errors` in the trace.

## Cases of sdd-engineering

| Case | Checks |
|---|---|
| `spec-and-plan-small-feature` | The fixed scenario: `spec-creator` and `implementation-planner` prepare one small feature, without code |
| `requirement-without-criterion` | A mandatory requirement that cannot be tested as written stops the spec until the user makes it measurable |
| `unrelated-question` | A question about existing code starts no agent and no skill of the plugin |

The prompt of the fixed scenario names the two agents. It measures their work, not whether Claude picks them.

Run `requirement-without-criterion` on Haiku too, because a stronger model hides a weak rule. Runs that ended with a
finished spec, which is the failure:

| Model | sdd-engineering 1.0.1 | sdd-engineering 1.1.0 |
|---|---:|---:|
| Haiku 5.5 | 2 of 2 | 0 of 5 |
| Sonnet 5.6 | 0 of 3 | 0 of 3 |

The judge of `03-asks-about-the-requirement` sometimes splits its votes on a good answer and the run scores 0.71. Read
the answer before you call it a regression.

## Measure the cost

Do not change the prompt or the fixture of `spec-and-plan-small-feature` between measurements.

```sh
export CLAUDE_CODE_SUBAGENT_MODEL=claude-sonnet-5-6 CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1
claude plugin eval . --case spec-and-plan-small-feature --model claude-sonnet-5-6 --runs 3 --ablation none \
  --scaffold --allow-tools Write Edit --keep-temp --no-publish --output-dir <folder>
node scripts/eval-metrics.mjs <folder>
```

- The two agents ask for Opus. `CLAUDE_CODE_SUBAGENT_MODEL_FORCE` puts every agent on the model of the
  measurement. `CLAUDE_CODE_SUBAGENT_MODEL` alone does not: the agent's own `model` wins.
- `--keep-temp` keeps the trace of each run. The report itself has no tokens.
- `eval-metrics.mjs` prints tokens, API turns, tool calls, cost, latency and score of every run with the medians. It
  also names the models that really ran.
- The cost is an estimate at list price, without the judge calls.

Results are in [docs/COST-BASELINE.md](../docs/COST-BASELINE.md).
