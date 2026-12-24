---
tags: [sdd, baseline]
plugins: ["../../../plugins/sdd-engineering", "../../../plugins/research-tools", "../../../plugins/architecture-review", "../../../plugins/frontend-kit", "../../../plugins/backend-kit", "../../../plugins/ts-quality"]
max_turns: 40
timeout_seconds: 1800
allowed_tools: [Read, Glob, Grep, Skill, Agent, Write, Edit]
---

Prepare a spec and an implementation plan for a small feature in this repository: priorities for tasks. Use the spec-creator agent for the spec and the implementation-planner agent for the plan. Don't implement anything.

My answers up front, so you don't have to stop and ask:

- `todo add <text> --priority <high|normal|low>`; without the option the priority is `normal`.
- `todo list` shows high first, then normal, then low; inside one priority the order stays as added. Done tasks are sorted the same way.
- The text output puts `!` before the text of high-priority tasks and changes nothing else. `--json` includes a `priority` field.
- An unknown priority prints `Priority must be high, normal or low`, exits with code 1 and saves nothing.
- Tasks saved before this feature have no priority and count as `normal`; the file is not rewritten just for that.
- Changing the priority of an existing task is out of scope.

Write the spec to `specs/SPEC-01-task-priority.md`. I approve it as soon as it is written without open questions, so set its status to approved yourself then. Then write the plan to `docs/plans/task-priority.md` for the single-agent mode; take the default of every recommendation. Finish with the two paths and a summary of at most five lines.
