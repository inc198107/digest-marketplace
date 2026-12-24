# Changelog

All notable changes to `sdd-engineering`. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [SemVer](https://semver.org).

## 1.1.0 - 2026-12-24

### Added

- `spec-creator` does not finish a spec while a mandatory requirement has no acceptance criterion. It writes no file,
  asks how to make the requirement measurable and ends with the existing status `AWAITING-ANSWERS`. An instruction of
  the calling session to assume an answer does not lift the rule, only a decision of the user does.
- A report with open questions tells the calling session to show them to the user and not to answer them itself.
- A finished spec comes with a list that maps every mandatory requirement to its criteria.

## 1.0.1 - 2026-12-24

### Changed

- The instructions of `spec-creator` and `implementation-planner` are about a third shorter. Rules that were stated
  several times are now stated once. The phases, file formats and statuses are the same.
- `implementation-planner` and `implementer` choose stack skills by the descriptions of the skills instead of a list
  in each agent.

### Fixed

- The evals moved to `evals/sdd-engineering/` of the marketplace repository. `claude plugin eval` could not load the
  plugin without its dependencies.

## 1.0.0 - 2026-12-24

The plugin was called `sdd-workflow` before. If you have it, update the marketplace and install the new name once:
`claude plugin install sdd-engineering@digest-marketplace`. This also installs the two new dependencies.

### Changed

- **Breaking:** the scoped names start with `sdd-engineering:`, for example `/sdd-engineering:run-plan`.
- **Breaking:** `researcher` moved to the `research-tools` plugin and `architecture-reviewer` to the
  `architecture-review` plugin. Both are installed as dependencies.
- **Breaking:** `spec-creator` no longer uses the DevDigest MCP tools.
- All agents and skills work in any repository. They read its own docs and find its own test command.
- Agents load the stack skills on demand, only when the repository uses that stack.
- `plan-verifier` may run the usual test commands of npm, pnpm, yarn, bun, Node, Python, Go, Rust, .NET and make.
- Dependencies have version ranges.

### Added

- Optional settings in `.claude/sdd-engineering.json`: the folders for specs and plans, and the check commands.
- Defined behaviour when a repository has no test command.
- A spec template inside `spec-creator`, for repositories without one.
- Evals for one fixed scenario and one request that must not start the workflow.

### Fixed

- Older Claude Code versions could not read the header of `implementation-planner` and loaded it without its
  tool limits.

## 0.1.0 - 2026-12-23

First release, as `sdd-workflow`: eight agents and four skills for DevDigest.
