# backend-kit

Backend skills for Fastify, Drizzle ORM and PostgreSQL, plus onion architecture rules with a checker. They
work in any TypeScript repository.

| Skill | Use it for |
|---|---|
| `fastify-best-practices` | Routes, plugins, schemas, errors, performance, deployment |
| `drizzle-orm-patterns` | Schemas, queries, relations, transactions, migrations |
| `postgresql-table-design` | Data types, indexes, constraints, performance |
| `onion-architecture` | Which ring backend code belongs to and which way dependencies point |

## Install

```sh
claude plugin marketplace add inc198107/digest-marketplace
claude plugin install backend-kit@digest-marketplace
```

## Commands and hook

These are off until you add `.claude/onion-architecture.json` to a repository. The
[setup](skills/onion-architecture/references/enforcement.md#1-setup) has five steps.

- `onion-check [--all]` checks dependency rings, conventions and copies of shared contracts.
- `onion-new-module <name> [--entity <Name>]` creates a module with one file per ring.
- A `PostToolUse` hook runs the same checks after an edit and shows Claude new violations.

Claude runs the commands in its Bash tool while the plugin is enabled. They are not on the PATH of your own
terminal.

> **Note:** the checks load `.onion-rings.cjs` and `.dependency-cruiser.cjs` from your repository, and those
> files are code. Set them up only in repositories you trust.

## Tests and evals

Run the tests with `node --test tests/*.test.mjs`. `evals/` holds two cases for `onion-architecture`; run them
with `claude plugin eval .`. Every run is a real, billed model call.

## Licences

Three skills come from other projects; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Versions

See [CHANGELOG.md](CHANGELOG.md) and [COMPATIBILITY.md](COMPATIBILITY.md).
