# ts-quality

TypeScript quality skills for any repository.

| Skill | Use it for |
|---|---|
| `typescript-expert` | Type-level programming, compiler performance, monorepos, migrations, tooling |
| `zod` | Schema definition, parsing, error handling and type inference with Zod |
| `unit-testing` | Hermetic Vitest unit tests: fixed clock, cleanup, mocks only at I/O boundaries, a contract comment above every assertion |
| `security` | Web security review based on the OWASP Top 10:2025, for React, Express, MongoDB and JWT |

Claude loads a skill when the task matches its description. To call one yourself, type for example
`/ts-quality:unit-testing`.

## Install

```sh
claude plugin marketplace add inc198107/digest-marketplace
claude plugin install ts-quality@digest-marketplace
```

## Evals

`evals/` holds three cases for `unit-testing`. They write tests and run Vitest, so they need the Bash
tool. On Windows run them under WSL2, because `claude plugin eval` has no sandbox there. Every run is a
real, billed model call.

## Licences

`typescript-expert` and `zod` come from other projects; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Versions

See [CHANGELOG.md](CHANGELOG.md) and [COMPATIBILITY.md](COMPATIBILITY.md).
