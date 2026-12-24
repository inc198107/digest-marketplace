# frontend-kit

Skills for React and Next.js projects. They work in any repository; nothing here depends on DevDigest.

| Skill | Use it for |
|---|---|
| `frontend-ui-architecture` | Where frontend code lives and how it is split: folders, components, data layer, constants, types, import boundaries |
| `react-best-practices` | Writing and reviewing components, hooks and state, with a severity per rule |
| `react-testing-library` | Component and hook tests with React Testing Library and Vitest |

Claude loads a skill when the task matches its description. To call one yourself, type for example
`/frontend-kit:frontend-ui-architecture`.

## Install

```sh
claude plugin marketplace add inc198107/digest-marketplace
claude plugin install frontend-kit@digest-marketplace
```

## Evals

`evals/` holds two cases for `frontend-ui-architecture`. Run `claude plugin eval .` from this folder. Every
run is a real, billed model call.

## Versions

See [CHANGELOG.md](CHANGELOG.md) and [COMPATIBILITY.md](COMPATIBILITY.md).
