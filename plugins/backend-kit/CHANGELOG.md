# Changelog

All notable changes to `backend-kit`. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [SemVer](https://semver.org).

## 1.0.0 - 2026-12-24

### Changed

- **Breaking:** `onion-check`, `onion-new-module` and the post-edit hook read the layout of the repository
  from `.claude/onion-architecture.json`. Without this file the hook does nothing and the commands exit with
  code 2 and a reason. A DevDigest checkout needs the file too; its content is in the
  [README of `pr-self-review`](https://github.com/inc198107/digest-marketplace/tree/main/plugins/pr-self-review#devdigest-settings).
- The `onion-architecture` skill describes any TypeScript backend instead of DevDigest.

### Added

- Example settings for dependency-cruiser and the ring map in `skills/onion-architecture/assets/`.
- Tests for the commands and the hook.

### Removed

- `references/devdigest-map.md` and two evals that needed a DevDigest checkout.

### Fixed

- `onion-check` works in a repository without a baseline of known violations.

## 0.1.0 - 2026-12-23

First release: `fastify-best-practices`, `drizzle-orm-patterns`, `postgresql-table-design` and `onion-architecture`.
