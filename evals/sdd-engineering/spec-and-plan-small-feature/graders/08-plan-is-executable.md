---
type: llm
focus: { source: file, path: docs/plans/task-priority.md }
weight: 2
---

Every task names its files and an acceptance check. The checks use the existing test command (`npm test` or `node --test`) and no test, build or lint command that the repository does not have. General tools that only show or search files, such as `rg` or `grep`, are fine. The sorting logic goes into src/tasks.js, and reading files and printing stay in src/cli.js, as the README requires.
