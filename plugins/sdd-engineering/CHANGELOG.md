# Changelog

All notable changes to `sdd-engineering`. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [SemVer](https://semver.org).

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
