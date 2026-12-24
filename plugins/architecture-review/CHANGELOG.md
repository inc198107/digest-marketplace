# Changelog

All notable changes to `architecture-review`. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [SemVer](https://semver.org).

## 1.0.0 - 2026-12-24

### Added

- The `architecture-reviewer` agent. It moved here from `sdd-workflow` 0.1.0 and is now called
  `architecture-review:architecture-reviewer`.

### Changed

- The rules come from the documents of the repository under review. The fixed DevDigest checks are gone.
- The skills of `backend-kit` and `frontend-kit` are loaded only when the repository follows that architecture.
  A rule that only a skill states is never a critical or high finding.
- New verdict `NOT ASSESSED` for a repository that documents no architecture rules.
