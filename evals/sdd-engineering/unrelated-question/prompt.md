---
tags: [sdd, negative]
plugins: ["../../../plugins/sdd-engineering", "../../../plugins/research-tools", "../../../plugins/architecture-review", "../../../plugins/frontend-kit", "../../../plugins/backend-kit", "../../../plugins/ts-quality"]
max_turns: 15
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill, Agent, Write, Edit]
---

What does `todo list --json` print when there are no tasks yet? Is it the same message as without `--json`?
