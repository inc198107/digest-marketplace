# backend-kit

Backend skills for Fastify, Drizzle ORM and PostgreSQL, plus the onion architecture rules of
[DevDigest](https://github.com/ai-agentic-engineering-neo/dev-digest) with a checker.

| Skill | Use it for | Works in |
|---|---|---|
| `fastify-best-practices` | Routes, plugins, schemas, errors, performance, deployment | any repository |
| `drizzle-orm-patterns` | Schemas, queries, relations, transactions, migrations | any repository |
| `postgresql-table-design` | Data types, indexes, constraints, performance | any repository |
| `onion-architecture` | Which ring backend code belongs to and which way dependencies point | written for DevDigest; the rules carry over, the file map and the checker do not |

## Install

```sh
claude plugin marketplace add inc198107/digest-marketplace
claude plugin install backend-kit@digest-marketplace
```

## Commands and hook

While the plugin is enabled, Claude's Bash tool can run two commands inside a DevDigest checkout:

- `onion-check [--all]` checks dependency rings, conventions and the two copies of the shared contracts.
  It needs the dependencies of `server/` to be installed.
- `onion-new-module <name> [--entity <Name>]` scaffolds a server module by rings.

A `PostToolUse` hook runs the same checks after an edit to backend code and shows Claude new violations.
The hook does nothing unless the edited file belongs to a repository with `server/.onion-rings.cjs`.

## Evals

`evals/` holds four cases for `onion-architecture`. They ask about DevDigest code, so they need a DevDigest
checkout to read. Every run is a real, billed model call.

## Licences

Three skills come from other projects; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
