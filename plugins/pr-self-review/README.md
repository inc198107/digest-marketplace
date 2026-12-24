# pr-self-review

Reviews every local change of a branch before a pull request is opened. Each changed file goes to the
skills that own it, one subagent per skill, next to typecheck, unit tests and architecture checks. The
result is a PASS or BLOCK verdict.

Run it with `/pr-self-review:pr-self-review`, and with `--incremental` after fixes. The skill is manual only.

## Install

```sh
claude plugin marketplace add https://github.com/inc198107/digest-marketplace.git
claude plugin install pr-self-review@digest-marketplace
```

`frontend-kit`, `backend-kit` and `ts-quality` are installed with it, because the reviewers load their skills.

## The gate

> **Note:** while the plugin is enabled, a hook stops Claude from running `gh pr create`, `gh pr merge` and
> `git push` in a repository that is set up for the review, until the branch has a fresh PASS.

The gate acts only in DevDigest checkouts and in repositories with `.claude/pr-self-review.json`. It does not
affect commands you run in your own terminal.

To use it elsewhere, add `.claude/pr-self-review.json` with your own lanes and checks. The format and the
rules are in the [README of the `pr-self-review` skill](skills/pr-self-review/README.md).

## DevDigest settings

The `onion-boundaries` check of a DevDigest checkout needs `.claude/onion-architecture.json`. Without the file
the check is skipped. Its content for DevDigest:

```json
{
  "backend": "server",
  "scan": ["src", "../reviewer-core/src", "../reviewer-core/test"],
  "core": ["../reviewer-core/src"],
  "coreAdapters": "../reviewer-core/src/llm",
  "contracts": ["server/src/vendor/shared", "client/src/vendor/shared"]
}
```

## Tests

`node --test tests/*.test.mjs` (needs git and Node 22 or later).

## Versions

See [CHANGELOG.md](CHANGELOG.md) and [COMPATIBILITY.md](COMPATIBILITY.md).
