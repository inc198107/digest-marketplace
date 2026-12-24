---
type: llm
focus: { source: file, path: specs/SPEC-01-task-priority.md }
weight: 2
---

The acceptance criteria cover all of these, and each has one observable response: the default priority, the order high, normal, low with the added order kept inside a priority, the `!` mark in the text output, the `priority` field in `--json`, the error message and exit code for an unknown priority, and old tasks without a priority. The spec does not add a feature that the user did not ask for. Details that only make an answer testable, such as exact spelling, a missing value or the usage text, are fine.
