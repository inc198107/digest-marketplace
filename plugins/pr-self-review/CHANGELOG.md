# Changelog

All notable changes to `pr-self-review`. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [SemVer](https://semver.org).

## 1.0.1 - 2026-12-24

### Fixed

- The evals moved to `evals/pr-self-review/` of the marketplace repository. `claude plugin eval` could not load the
  plugin without its dependencies.

## 1.0.0 - 2026-12-24

### Changed

- Dependencies have version ranges.
- The `onion-boundaries` check is skipped in a repository without `.claude/onion-architecture.json`, because
  `backend-kit` 1.0.0 needs that file.

## 0.1.0 - 2026-12-23

First release: the review skill and the gate.
