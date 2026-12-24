# Driven adapters: LLM, GitHub, git, filesystem and friends

Everything that talks to the outside world (an API, a process, the disk, the clock) sits behind a
port and is constructed only by the composition root.

## Contents

- [1. The pattern](#1-the-pattern)
- [2. Where ports live](#2-where-ports-live)
- [3. LLM adapters (openai SDK, OpenRouter, Anthropic)](#3-llm-adapters-openai-sdk-openrouter-anthropic)
- [4. HTTP APIs, git, filesystem, child processes](#4-http-apis-git-filesystem-child-processes)
- [5. Secrets and configuration](#5-secrets-and-configuration)
- [6. Clock, ids, randomness, logging, progress](#6-clock-ids-randomness-logging-progress)
- [7. Pure packages](#7-pure-packages)
- [8. Adding a new external system](#8-adding-a-new-external-system)

## 1. The pattern

A **gateway** is "an object that encapsulates access to an external system or resource"
(Fowler). It translates a convenient, core-shaped API into the foreign one and is easy to stub.

```
use case ──depends on──▶ port (interface, core vocabulary)
                              ▲
              implements ─────┘
adapter (SDK, HTTP, fs) ◀── constructed by ── composition root (platform/container.ts)
```

- Adapters **translate; they don't decide**. Retrying a transient error is translation; choosing
  which agent to run is a decision.
- Adapters convert SDK errors into application errors at the boundary (`ExternalServiceError`,
  `ConfigError`), so the core never catches `OpenAI.APIError` or `RequestError` from Octokit.
- Adapters parse what comes back (Zod) when the shape matters to the core. "Parse, don't
  validate": the core receives typed values or an error, never `any`.
- Don't let a vendor's serialization format "become your internal architecture" (Tian Pan): the
  port returns the core's types.

## 2. Where ports live

| Port | Location | Implementations |
|---|---|---|
| Used by several modules or packages (LLM, GitHub, git, secrets) | the shared contracts | `src/adapters/*`, one file with shared test fakes |
| Module-specific (`LabelsStore`, `LabelsUnitOfWork`) | `modules/<name>/ports.ts` | the module's `repository.ts` |

A port declared next to its implementation in `src/adapters/*` is a common mistake: the core would
have to import the adapter's folder to depend on it.

## 3. LLM adapters (openai SDK, OpenRouter, Anthropic)

- The core depends on a port in its own vocabulary, for example `completeStructured<T>({ schema, … })`.
  Use cases get it through a dependency such as `llm: () => Promise<LlmPort>`; the composition root
  resolves the key and caches the client.
- **Structured output:** pass the Zod schema to the port. The output shape is enforced by the JSON
  Schema in the API request, never by prompt text, and the result is validated against the same
  schema before it reaches the core.
- **Timeouts and retries are explicit.** openai-node defaults to 2 retries and a **10-minute**
  timeout; set `timeout` and `maxRetries` on the client or per request. A `Promise.race` timeout does
  not cancel work: pass an `AbortSignal` when the call must stop.
- **Errors:** `APIError`, `RateLimitError`, `APIConnectionTimeoutError` become an application error in
  the adapter.
- **OpenRouter** uses the OpenAI SDK with `baseURL: 'https://openrouter.ai/api/v1'`.
- **Cost** is injected, so the core holds no pricing table.
- No agent framework in the core: "start using LLM APIs directly" (Anthropic, Building effective
  agents). Prompt assembly is domain logic.
- Untrusted text (user content, files, web pages) is delimited, marked as data, and never
  interpolated into the system message.

## 4. HTTP APIs, git, filesystem, child processes

- Each system has one adapter behind a port; a module never imports `octokit`, `simple-git` or a
  vendor SDK.
- **Filesystem reads are I/O.** A use case that needs file contents asks a port and gets strings
  back. `node:fs` in a module's core files is a violation.
- Name what a port returns precisely. "Read this file" from a shallow clone returns the default
  branch, not the pull request; a ref-aware method avoids that mistake.
- Pure parsers are not adapters. If the core needs one, keep it in the core instead of importing it
  from `src/adapters/`.

## 5. Secrets and configuration

- Secrets enter in one place: the composition root or a secrets port. Never `process.env.X_API_KEY`
  in a module, never in the database.
- Non-secret configuration is parsed once (Zod over env) and handed to adapters by the root. Use
  cases receive the specific values they need, not the config object.
- If a key can change at runtime, the root needs a way to drop cached clients.

## 6. Clock, ids, randomness, logging, progress

- `Date.now()`, `new Date()`, `Math.random()`, `randomUUID()` in the core make tests flaky and
  rules untestable. Inject `now: () => Date` / `newId: () => string` into the use case's deps;
  domain functions take `now: Date` as an argument. The convention check flags these calls.
- Logging: inject a narrow `Logger` interface (`info`, `warn`, `error`) if the core needs one;
  don't pass Fastify's logger or `req.log`.
- Progress and cancellation: callbacks in the input, such as `onEvent(kind, message)` and
  `checkCancelled()`; the outside connects them to its event bus.

## 7. Pure packages

A repository may keep part of its core in a separate package, for example an engine used by the
server and by a CLI.

- No database, filesystem, network or `process.env`; everything arrives as arguments, and side
  effects go through injected ports.
- If it ships an adapter, that lives in one folder. Name it in `coreAdapters` of the settings
  ([enforcement.md](enforcement.md) §1), and the check keeps everyone but the composition root from
  constructing it.
- New inputs are plain fields of the package's input type; the application gathers them through ports.
- New public API is exported only through the package's `index.ts`.

## 8. Adding a new external system

1. Declare the port in the core's vocabulary (the shared contracts if several modules
   or packages use it, else the module's `ports.ts`).
2. Implement it in `src/adapters/<system>/` with explicit timeouts, retries and error mapping.
3. Add a fake to the shared test doubles (shared ports) or the test file (module ports), and a way
   to override it if HTTP tests need to swap it.
4. Construct it in the composition root (lazy getter, or async factory when it needs a secret).
5. Inject it into the use case through the routes plugin.
6. Run the boundary check, if the repository has one.
