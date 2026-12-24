# pr-self-review

**Version:** 1.2.0 (`metadata.version` in [SKILL.md](SKILL.md)) · **Updated:** 2026-12-23

A skill that reviews **every local change of the branch before a pull request is opened**:
commits since `main` plus staged, unstaged and untracked files. Each changed file goes to the
project skills that own it (UI skills on `client/`, architecture skills on `server/` and
`reviewer-core/`), one subagent per skill, next to deterministic checks. The result is a PASS or
BLOCK verdict; while a critical finding is open, hooks block opening, merging and pushing.

## Scope

| Covered here | Covered elsewhere |
|---|---|
| Collecting the change set and fingerprinting it | The review rules themselves → the routed skills (`onion-architecture`, `frontend-ui-architecture`, `security`, …) |
| Routing files to skills (`routing.json`), detecting skills with no routing | Project rules → root and module `CLAUDE.md` (read by the `project-rules` lane) |
| Running onion checks, typecheck and hermetic unit tests of touched packages | CI (`.github/workflows/`) still runs the full suites, integration and e2e |
| Severity rubric, verification of critical findings, waivers | Watching a PR after it is open → `/steward`, `/ship` |
| Gate: Claude Code PreToolUse hook | GitHub branch protection (not configured by this skill) |

## How it works

```
/pr-self-review:pr-self-review
  plan.mjs        diff vs merge-base(HEAD, origin/main) + untracked → routing.json → lanes, checks, blob fingerprint
  run-checks.mjs  onion-check · typecheck · unit tests of touched packages (background)
  subagents       one general-purpose agent per lane, each loads its skill, returns {filesReviewed, coverage, findings}
  check-lane.mjs  rejects a lane reply that does not cover every file of the lane (re-run once)
  main agent      dedupe, verify every critical finding against the code
  record.mjs      findings + failed checks → verdict (<git-dir>/pr-self-review/verdicts/<branch>.json) + report.md

gate.mjs --claude-hook   PreToolUse (Bash|PowerShell): gh pr create|new, gh pr merge, gh api pulls[/N/merge];
                         git push, unless the repository has its own pre-push hook that runs the gate
```

The gate compares the blob of every file the pushed or proposed commit changes (against the
merge-base) with the blob the review saw. A file edited after the review, or one the review
never saw, makes the verdict stale. Uncommitted leftovers do not matter: only what goes into the
PR is checked. Critical findings in files that are not part of the commit do not block it.

## Files

| File | Contents |
|---|---|
| [SKILL.md](SKILL.md) | Hard rules, workflow (plan, checks and lanes, merge and verify, record, report, waivers), gate messages |
| [routing.json](routing.json) | Lanes (skill → include/exclude globs, chunk size), ignored skills, excluded files, checks with triggers |
| [references/reviewer-prompt.md](references/reviewer-prompt.md) | Subagent prompt template and the finding schema |
| [references/severity.md](references/severity.md) | Severity rubric; what is critical per lane |
| [references/project-rules.md](references/project-rules.md) | The built-in lane that checks the `CLAUDE.md` rules |
| [scripts/plan.mjs](scripts/plan.mjs) | Change set, fingerprint, lanes, checks; `--base`, `--incremental` |
| [scripts/run-checks.mjs](scripts/run-checks.mjs) | Runs the selected checks into `checks.json` |
| [scripts/check-lane.mjs](scripts/check-lane.mjs) | Checks one lane reply against the lane's files, stores its findings in `lanes/` |
| [scripts/record.mjs](scripts/record.mjs) | Validates findings and waivers, refuses if the tree changed, writes verdict and `report.md` |
| [scripts/gate.mjs](scripts/gate.mjs) | Hook entry point |
| `scripts/lib/` | opt-in and routing config, glob matcher, git helpers, skill discovery, routing, command detection, verdicts, runs |
| `tests/` (plugin root) | `node --test`: glob, command detection, routing, and the plan → record → gate flow on a temp repo |
| [`evals/pr-self-review/`](https://github.com/inc198107/digest-marketplace/tree/main/evals) of the marketplace repository | Three cases in the `claude plugin eval` layout |

The hook itself is registered in `hooks/hooks.json` of the plugin.

## Where it applies

The plugin hook runs in every project where the plugin is enabled, so the gate acts only on
repositories that are set up for it:

- **DevDigest** checkouts (they have `server/.onion-rings.cjs` and `reviewer-core/package.json`) use the
  bundled `routing.json`.
- **Any other repository** opts in with `.claude/pr-self-review.json`. The file has the format of
  `routing.json`; `{}` opts in with the bundled routing. A lane with `"plugin": "ts-quality"` uses a
  plugin skill, a lane without `plugin` uses a skill from the project's `.claude/skills`. `checks`
  run commands from this file, so review it like any other script before you run a self-review.

## Usage

- **Manual only:** `/pr-self-review:pr-self-review` (optionally `--base <ref>`, `--incremental` after fixes).
- **Re-review after fixes:** always `--incremental`. Only lanes whose files changed since the last
  verdict get a subagent; the rest are listed under `incremental.skipped` with their carried
  findings and are not re-run. Reviewers run at most 5 at a time.
  `disable-model-invocation: true` keeps Claude from loading the skill on its own: the user
  types the command.
- **Gate:** the hooks block `gh pr create` / `gh pr merge` / `git push` without a fresh PASS
  and tell Claude to ask the user to run the skill.
- **Waive:** only on the user's explicit request, through `waivers.json` in the run folder
  (SKILL.md §6). The user can always run the blocked command in their own terminal.
- **New skill:** add it to `routing.json` (`lanes` or `ignore`). A skill with `paths`
  frontmatter is routed by those globs automatically; any other unrouted skill is reported.
- **Tests:** `node --test tests/*.test.mjs` from the plugin root (hermetic; needs git and Node ≥ 22).
- **Eval:** with Claude Code v2.1.269+ run `claude plugin eval .`
  from the root of the marketplace repository. These are real, billed model runs.
- Run data: `$(git rev-parse --git-path pr-self-review)` keeps the last 10 runs and one verdict
  per branch. It lives in `.git` and is never committed.

## Limits

- Claude Code only: the gate sees commands that Claude runs. A push from your own terminal or a PR
  opened in the GitHub UI is not checked. Branch protection with a required status
  is the next step if that matters.
- `gh pr merge` resolves the PR head with `gh pr view`; without network or authentication the
  merge is blocked.
- Unit tests that already fail on `main` block too; waive them with a reason
  (`"skill": "check:<id>"`).

## Versioning

SemVer in `metadata.version`.

- **MAJOR:** the verdict or gate starts blocking something it accepted, or a rule changes meaning.
- **MINOR:** a new lane, check, rule, script option or eval.
- **PATCH:** wording, routing globs that do not change which skill reviews existing files.

Every change bumps the version and adds a changelog entry.

## Changelog

### 1.2.1 — 2026-12-24

- The `onion-boundaries` check needs `.claude/onion-architecture.json` and is skipped without it.

### 1.2.0 — 2026-12-23

- Moved into a plugin. Lanes name the plugin that ships their skill (`skillRef`).
- The gate acts only on DevDigest checkouts and repositories with `.claude/pr-self-review.json`.
- Dropped the installer of the git pre-push hook: the plugin path changes with every version.
  `git push` is gated by the PreToolUse hook.
- Removed the `next-best-practices` lane; that skill is not part of the marketplace.

### 1.1.0 — 2026-11-25

- SKILL.md §8 "When to stop fixing": one fix round and one incremental re-review, then fix only
  critical findings and regressions from your own fixes; no flip-flopping between lanes that
  contradict each other; ask the user before a third round. Added after the first real use,
  where three rounds found 19 → 9 → 5 issues and two lanes gave opposite advice about who opens
  the transaction in `replaceSkills`.

### 1.0.0 — 2026-11-25

- Initial version: change set over merge-base + worktree + untracked; routing of 11 skills and
  the built-in `project-rules` lane; 8 deterministic checks; one subagent per lane; severity
  rubric; verdict per branch with blob fingerprints; incremental re-review; waivers by the user.
- Gate: PreToolUse hook for Bash and PowerShell (`gh pr create|new|merge`, `gh api` pulls) and a
  versioned pre-push hook; quoted text and here-documents are not parsed as commands.
- 25 hermetic tests.

## Sources

- [Claude Code hooks](https://code.claude.com/docs/en/hooks): PreToolUse input (`tool_input.command`, `cwd`), matcher syntax, exit code 2 blocks the call and feeds stderr to Claude.
- [Claude Code skills](https://code.claude.com/docs/en/skills) and [Skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices): frontmatter, `paths`, progressive disclosure.
- [githooks: pre-push](https://git-scm.com/docs/githooks#_pre_push): stdin format `<local ref> <local sha> <remote ref> <remote sha>`, non-zero exit aborts the push, `--no-verify` skips it.
- [git config core.hooksPath](https://git-scm.com/docs/git-config#Documentation/git-config.txt-corehooksPath), [git hash-object](https://git-scm.com/docs/git-hash-object) (filters applied by path, so the hash equals the committed blob), [git diff --raw](https://git-scm.com/docs/git-diff#_raw_output_format).
- [gh pr create](https://cli.github.com/manual/gh_pr_create), [gh pr merge](https://cli.github.com/manual/gh_pr_merge), [gh pr view](https://cli.github.com/manual/gh_pr_view).
- [Node.js test runner](https://nodejs.org/api/test.html).
