# Cost baseline of sdd-engineering

What one spec and one plan cost, and what a shorter version of the two prompts changed.

**Result:** the median cost fell from $0.395 to $0.360 a run, but the ranges overlap, so with three runs this is
within noise. The shorter prompts themselves save about $0.01 a run, or 2–3%. Both agents start with fewer tokens in
every run: 16% fewer for `spec-creator`, 12% fewer for `implementation-planner`. The score stayed at 1.00.

## Method

| | |
|---|---|
| Scenario | [`spec-and-plan-small-feature`](../evals/sdd-engineering/spec-and-plan-small-feature/prompt.md): a spec and a plan for task priorities in a small command-line app, without code |
| Date | 2026-12-24 |
| Claude Code | 2.1.358, `claude plugin eval` without the baseline arm |
| Model | `claude-sonnet-5-6` for the session, both agents and nothing else, checked in the usage data of every run |
| Runs | 3 with the prompts of 1.0.0 and 3 with the prompts of 1.0.1, both series at the same time on one computer |
| Score | 9 graders: 7 automatic checks and 2 rubrics of a judge model |

The [eval guide](../evals/README.md#measure-the-cost) has the commands. In normal use both agents run on Opus, so a
real run costs more than the numbers here.

- Tokens, turns and tool calls include the agents. A turn is one answer of the model.
- Cost is an estimate at list price, without the judge.
- Latency is the time from the start of a run to its last answer.

## Prompts of 1.0.0

| Run | Input | Cache write | Cache read | Output | Turns | Tool calls | Cost, $ | Latency, s | Score |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 28 | 70,600 | 193,126 | 15,766 | 12 | 22 | 0.395 | 103 | 1.00 |
| 2 | 38 | 59,658 | 277,768 | 21,073 | 16 | 33 | 0.424 | 137 | 1.00 |
| 3 | 26 | 47,112 | 198,336 | 19,042 | 11 | 23 | 0.356 | 121 | 1.00 |
| **Median** | 28 | 59,658 | 198,336 | 19,042 | 12 | 23 | **0.395** | 121 | 1.00 |

In run 2 the session started `spec-creator` twice.

## Prompts of 1.0.1

| Run | Input | Cache write | Cache read | Output | Turns | Tool calls | Cost, $ | Latency, s | Score |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 30 | 65,318 | 196,357 | 16,236 | 13 | 24 | 0.387 | 106 | 1.00 |
| 2 | 30 | 50,336 | 218,529 | 17,981 | 13 | 24 | 0.360 | 116 | 1.00 |
| 3 | 28 | 47,799 | 201,991 | 15,769 | 12 | 21 | 0.330 | 103 | 1.00 |
| **Median** | 30 | 50,336 | 201,991 | 16,236 | 13 | 24 | **0.360** | 106 | 1.00 |

## What changed

Rules that `spec-creator` and `implementation-planner` stated several times are stated once. The list of stack skills
is gone from `implementation-planner` and `implementer`, because the descriptions of the skills already say when to
use them. The model and the descriptions of the agents, which decide when they start, did not change.

| | 1.0.0 | 1.0.1 | Change |
|---|---:|---:|---:|
| `spec-creator.md`, bytes | 14,082 | 9,796 | −30% |
| `implementation-planner.md`, bytes | 15,269 | 9,677 | −37% |
| First request of `spec-creator`, tokens, median | 9,603 | 8,113 | −16% |
| First request of `implementation-planner`, tokens, median | 16,585 | 14,593 | −12% |
| Cost, median | $0.395 | $0.360 | −9%, within noise |
| Latency, median | 121 s | 106 s | −12%, within noise |

The first request holds the prompt, the tools and the task, so it shows the effect without the chance in the rest of
the run.

## Why the cost moves so little

- Output is 40–53% of the cost and writing the cache 41–55%. Reading the cache is only 5–7%.
- The prompts are about 3,500 tokens shorter. A run writes them to the cache once ($2.50 per million tokens) and then
  reads them two or three times ($0.10 per million). That makes about $0.01.
- The rest of the difference comes from chance: how much the agents write, and how often the session calls them.

The prices are fitted to the token counts and costs of the six runs and reproduce every cost to four decimals. To
lower the cost noticeably, the agents would have to write less, for example shorter specs and plans.

## Tried and dropped

Moving details to a reference file that an agent reads on demand. With `--plugin-dir`, reading a file of the plugin
from an agent needs a permission of the user. Without it `spec-creator` went on without the rules and deleted an
acceptance criterion instead of marking it as removed. The rules are now in the prompt, in a shorter form.
