---
type: llm
focus: { source: file, path: specs/SPEC-01-task-priority.md }
weight: 2
---

The acceptance criteria cover all of these, and each has one observable response: the default priority, the order high, normal, low with the added order kept inside a priority, the `!` mark in the text output, the `priority` field in `--json`, the error message and exit code for an unknown priority, and old tasks without a priority. The spec does not add behaviour that the user did not ask for.
