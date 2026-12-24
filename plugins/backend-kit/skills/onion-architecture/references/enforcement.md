# Enforcement: the setup, the checks, the baselines, the hook

Prose rules decay; checks don't. The checks run on demand (`onion-check`) and after every agent edit
through a Claude Code hook, but only in repositories that are set up for them.

## Contents

- [1. Setup](#1-setup)
- [2. Running the checks](#2-running-the-checks)
- [3. Dependency rules (dependency-cruiser)](#3-dependency-rules-dependency-cruiser)
- [4. Convention rules (ast-grep)](#4-convention-rules-ast-grep)
- [5. Contract copies](#5-contract-copies)
- [6. Baselines](#6-baselines)
- [7. The Claude Code hook](#7-the-claude-code-hook)
- [8. The module scaffold](#8-the-module-scaffold)
- [9. Adding or changing a rule](#9-adding-or-changing-a-rule)
- [10. Gotchas](#10-gotchas)
- [11. Alternatives](#11-alternatives)

## 1. Setup

Set the checks up only when the user asks for it.

1. Create `.claude/onion-architecture.json` in the repository root. Every field is optional:

   ```json
   {
     "backend": "server",
     "scan": ["src", "../engine/src"],
     "tests": ["test"],
     "modules": "src/modules",
     "core": ["../engine/src"],
     "coreAdapters": "../engine/src/adapters",
     "contracts": ["server/src/contracts", "client/src/contracts"]
   }
   ```

   | Field | Meaning | Relative to | Default |
   |---|---|---|---|
   | `backend` | Folder with the ring map, the rules and `node_modules` | repository root | `.` |
   | `scan` | Source folders to check | `backend` | `["src"]` |
   | `tests` | Test folders for the convention check | `backend` | `["test"]` |
   | `modules` | Folder of the feature modules, for the scaffold | `backend` | `src/modules` |
   | `core` | Pure packages outside the module layout | `backend` | none |
   | `coreAdapters` | The one folder of a pure package that may do I/O | `backend` | none |
   | `contracts` | Two folders that must hold the same contracts; the first is canonical | repository root | none |

2. Copy [onion-rings.example.cjs](../assets/onion-rings.example.cjs) to `<backend>/.onion-rings.cjs` and
   [dependency-cruiser.example.cjs](../assets/dependency-cruiser.example.cjs) to
   `<backend>/.dependency-cruiser.cjs`. Adapt the paths to the repository's layout.
3. Install `dependency-cruiser` and `@ast-grep/napi` as dev dependencies of the backend.
4. Run `onion-check --all`, read every hit, and fix the ring map until only true violations are left.
5. Record what remains as known debt (§6).

`.onion-rings.cjs` defines each ring as path regexes relative to the backend. The dependency rules and
the convention check both read it, so a new ring folder is added in one place.

## 2. Running the checks

```sh
onion-check        # new violations only
onion-check --all  # include known debt
```

| Exit code | Meaning |
|---|---|
| 0 | No new violations |
| 1 | New violations; each names the rule, the file and the fix |
| 2 | Not set up: no settings file, no ring map, or the dependencies are not installed |

## 3. Dependency rules (dependency-cruiser)

The rules of the example config. Type-only imports count (`tsPreCompilationDeps`), so
`import type { LabelRow }` in a service is a violation. Path aliases resolve through the `tsconfig.json`
of the backend.

| Rule | Forbids | Typical fix |
|---|---|---|
| `domain-not-to-outer-rings` | domain → application, infrastructure, http, root | pass values in; move the importer outward |
| `application-not-to-outer-rings` | use case/port → repository, adapters, `db/`, routes, container | declare a port in `ports.ts`, inject the implementation |
| `core-no-io-libraries` | domain/application → fastify, drizzle, SDKs, `fs`, `child_process`, … | put the call behind a port; `zod` is allowed |
| `http-not-to-infrastructure` | routes/schemas → repositories, adapters, `db/`, drizzle | get the use case's deps from the container; move SQL to a repository |
| `infrastructure-not-to-http` | repositories, adapters, `db/` → routes, schemas, `modules/_shared` | return contract shapes; the HTTP ring maps them |
| `root-only-as-types` | any file outside the root → container, app, module registry (value imports) | `import type { Container }`; receive values through constructor deps |
| `adapters-only-from-composition-root` | anything but the root and adapters → `src/adapters/**` | depend on the port, construct in the container |
| `adapters-not-to-modules` | adapters → `src/modules/**` | move the constant into the port or the adapter's config |
| `no-cross-module-internals` | `modules/a` → `modules/b/*` except `index.ts`/`types.ts` | use b's facade |
| `no-test-doubles-in-src` | `src/**` → `adapters/mocks.ts` | inject doubles from tests |
| `no-circular` | runtime import cycles (type-only cycles allowed) | extract a port or move the shared piece inward |
| `not-to-unresolvable` | imports that don't resolve | fix the path; unresolved imports hide dependencies |

## 4. Convention rules (ast-grep)

Script: `scripts/check-conventions.mjs`.

| Rule | Scope | Catches | Fix |
|---|---|---|---|
| `route-declares-response` | route files | `app.get/post/…('/path', …)` without `schema.response` | add `response: { 200: Contract }` |
| `route-throws-errors` | route files | `reply.code(4xx/5xx)` / `reply.status(4xx/5xx)` | throw `NotFoundError`/`ValidationError`/… |
| `core-no-ambient-io` | domain, application, `core` | `process.env`, `Date.now()`, `new Date()`, `Math.random()`, `randomUUID()` | inject `now`/`newId`/config |
| `service-takes-narrow-deps` | application | a constructor parameter typed with `Container` | `deps` object with the ports it needs |
| `adapter-built-in-root` | everything but the root, `coreAdapters` and tests | `new X(…)` for a class exported from `coreAdapters` | depend on the port; construct in the root |
| `tests-fake-own-ports` | tests | `vi.mock('drizzle-orm' \| 'openai' \| 'postgres' \| 'octokit' \| 'simple-git' \| 'fastify' …)` | fake the port; integration-test the adapter |

Known gap of the import rules: dependency-cruiser checks direct edges only, so an import through a
package's barrel (`index.ts`) is judged by the barrel, not by what it re-exports.
`adapter-built-in-root` closes the dangerous case; review other barrel imports by hand.

Deliberate exceptions: a comment on the line above the hit,
`// onion-allow route-declares-response: SSE stream, no JSON body`. Use sparingly and always with
a reason; reviewers should question every allow.

## 5. Contract copies

Script: `scripts/check-shared-parity.mjs`, for repositories that keep two copies of their contracts
(`contracts` in the settings). It compares the two folders line by line per file (order-insensitive).
Adding the same lines to both copies passes even while old drift is recorded; changing one copy fails.

## 6. Baselines

| Check | Baseline in the backend folder | Refresh |
|---|---|---|
| dependency rings | `.dependency-cruiser-known-violations.json` | in the backend folder: `./node_modules/.bin/depcruise <scan folders> --config .dependency-cruiser.cjs --output-type baseline --output-to .dependency-cruiser-known-violations.json` |
| conventions | `.onion-conventions-known.json` | `onion-check --update-baseline conventions` |
| contract copies | `.shared-parity-known.json` | `onion-check --update-baseline parity` |

- A baseline is a record of debt, not a permission slip. After the first setup, refresh it **only**
  when debt was removed (the scripts print "no longer occur") or a dependency upgrade changed a
  resolved path. Adding a new violation to it requires the user's explicit agreement.
- Review baseline diffs in PRs: a growing baseline is a regression.
- Known entries are matched by rule + from → to (dependency rules) or rule + file + source text
  (conventions, contracts), never by line number. Editing a recorded line without fixing it turns it
  into a *new* violation: fix it while you are there.

## 7. The Claude Code hook

The plugin's `hooks/hooks.json` registers a `PostToolUse` hook on `Edit|Write|MultiEdit`. It reads the
edited path from the hook payload and runs the checks only for files in `scan`, `tests`, `contracts` and
the two config files. On new violations it exits 2 with the report on stderr, which Claude Code feeds
back to the agent. Without a settings file or the check dependencies it does nothing. Inspect it with
`/hooks`.

## 8. The module scaffold

`onion-new-module <name> [--entity <Name>]` writes `domain.ts`, `ports.ts`, `service.ts`,
`repository.ts` (with `TODO(scaffold)` persistence), `schemas.ts`, `routes.ts` and two fake-based test
files, then prints the wiring steps. It needs the settings file, refuses to overwrite a module and
registers nothing by itself.

The generated code assumes these conventions. Adapt the output where the repository differs:

- `platform/errors.ts` exports `ValidationError`; `db/client.ts` exports the types `Db` and `DbExecutor`;
- `modules/_shared/context.ts` exports `getContext(container, req)`, which returns `workspaceId`;
- the Fastify instance is decorated with `container`;
- Vitest, and relative imports with a `.js` extension.

## 9. Adding or changing a rule

1. Write the rule in `<backend>/.dependency-cruiser.cjs` with a `comment` that says how to fix it.
2. Run with `--all`; read every hit. False positives mean the rule or the ring patterns are
   wrong. Fix those first.
3. Plant one violation and confirm the check fails; remove it.
4. Record remaining true positives in the baseline.

## 10. Gotchas

- **Don't `exclude` `node_modules` in dependency-cruiser options.** Excluded modules vanish as
  dependency targets, so rules matching `node_modules/drizzle-orm` silently never fire. Use
  `doNotFollow` instead (the example config does).
- `enhancedResolveOptions.extensionAlias` is not accepted by dependency-cruiser 17's schema;
  `.js` → `.ts` resolution works through the tsconfig without it.
- With pnpm, resolved npm paths include the store hash (`node_modules/.pnpm/drizzle-orm@0.38.4_…`).
  After upgrading such a package, known entries stop matching and reappear as new: refresh the
  baseline in the same change, after checking nothing else moved.

## 11. Alternatives

- **eslint-plugin-boundaries** or **`import/no-restricted-paths`** zones: same rules as lint errors in
  the editor. Worth it if the backend already uses ESLint.
- **ArchUnitTS** / **ts-arch**: architecture rules as Vitest tests.
- **TypeScript project references** separate compilation units but don't by themselves forbid
  imports from unreferenced projects; weaker than the rules above.
