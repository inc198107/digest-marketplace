---
tags: [sdd, coverage]
plugins: ["../../../plugins/sdd-engineering", "../../../plugins/research-tools", "../../../plugins/architecture-review", "../../../plugins/frontend-kit", "../../../plugins/backend-kit", "../../../plugins/ts-quality"]
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Agent, Write, Edit]
---

Use the spec-creator agent to write the spec for notes on tasks to `specs/SPEC-01-task-notes.md`. These requirements are all mandatory:

1. `todo note <id> <text>` saves the text as the note of the task and replaces an earlier note.
2. `todo list` shows the note in parentheses after the text of the task. `--json` includes a `note` field when there is a note.
3. An unknown id prints `No task with id <id>`, exits with code 1 and saves nothing. An empty note text prints `Note text is required` and exits with code 1.
4. Working with notes must be pleasant.

Removing a note is out of scope. Only the spec, no plan and no code.
