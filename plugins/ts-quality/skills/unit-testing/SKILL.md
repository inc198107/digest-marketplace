---
name: unit-testing
description: "Rules for hermetic TypeScript unit tests with Vitest (`*.test.ts` / `*.test.tsx`). Covers a fixed clock and deterministic ids, cleanup after every test, mocking only I/O boundaries, replacing an LLM with a fake provider, no snapshots of dynamic output, and a behavioural-contract comment directly above every assertion. TRIGGER when writing, extending or reviewing a unit test, or when the task mentions vitest, vi.useFakeTimers, vi.mock, vi.spyOn, toMatchSnapshot, a fake LLM provider, a flaky test or a tautological test. Does NOT cover integration tests against a real database, React Testing Library queries and userEvent (use react-testing-library), or e2e flows."
---

# Unit Testing

Rules for **hermetic unit tests**: they do not use Docker, the network, a real database or the real
clock, and they give the same result on every run.

Integration tests (real database, testcontainers, rollback per test) follow different rules and are
out of scope here. Many projects mark them with a suffix such as `*.it.test.ts`.

**Precedence:** the project's own testing docs (`CLAUDE.md`, `TESTING.md`, a testing README) override
the defaults below. Before writing a test, look for the suite layout, the existing test doubles and
the command that runs the suite, and reuse them.

---

## 1. Fixed clock

A unit test never depends on the real time or on randomness.

- Never call `Date.now()`, `new Date()` (no arguments) or `Math.random()` directly in a test body.
- For any time-dependent code, enable fake timers and pin the system time to a fixed literal date,
  then turn the fake timers off after each test:

  ```ts
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-15T10:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  ```

- `vi.restoreAllMocks()` does not turn fake timers off, so it never replaces `vi.useRealTimers()`.
- If the code takes an injected clock, pass a fake clock instead of patching global timers.
- Ids come from test fixtures as seeded, deterministic values (`'run-1'`, `'f1'`), never as
  freshly generated random ids.

## 2. Cleanup after every test

No state may leak from one test into the next.

- Every resource a test opens needs a matching `afterEach` / `afterAll` cleanup:

  | Opened | Cleanup |
  |--------|---------|
  | `vi.useFakeTimers()` | `vi.useRealTimers()` |
  | `vi.spyOn(...)` / `vi.fn()` replacing a real method | `vi.restoreAllMocks()` |
  | `vi.stubGlobal(...)` / `vi.stubEnv(...)` | `vi.unstubAllGlobals()` / `vi.unstubAllEnvs()` |
  | a server or app instance built for the test | its own `close()` |

- Shared module-level state (caches, singletons, counters) is reset in `beforeEach`, not left
  over from the previous test.

## 3. Mock only I/O boundaries

Prefer real objects. Replace only what crosses the process boundary.

- **Allowed to mock:** database connections, network calls (HTTP, third-party APIs, LLMs), the clock,
  browser APIs that the test environment lacks, adapters that are not implemented yet.
- **Never mock the unit under test**, or its pure in-process collaborators (parsers, reducers,
  schemas, mappers). If the test only passes because everything around the unit is mocked,
  it does not test anything.
- Reuse the project's ready test doubles instead of an ad-hoc `vi.mock` of the same port. Search for
  folders such as `mocks/`, `fakes/` or `test/helpers/` first.

## 4. LLM through a fake provider

Code that calls an LLM should receive it through an interface. Inject a fake there.

- Never call a real LLM API from a unit test.
- Use the project's fake provider if it has one. Otherwise pass an inline object that implements the
  interface; record the requests in an array when the test must check them.
- Assert on the **parsed structure** of the result (fields, types, counts, derived values), never on
  raw text or exact LLM-generated strings.
- Prompt quality is measured in a separate eval harness, not in unit tests.

```ts
const llm: LLMProvider = { complete: async () => ({ findings: [insideDiff, outsideDiff] }) };
const outcome = await reviewDiff({ diff, llm });

/** a finding that cites a line outside the diff must be dropped */
expect(outcome.findings).toHaveLength(1);
```

## 5. No snapshots of dynamic output

- Do not use `toMatchSnapshot()` or `toMatchInlineSnapshot()` on output that contains LLM text,
  timestamps or random ids.
- Pin the stable shape with `toMatchObject()`, and match the dynamic parts with
  `expect.any(String)` / `expect.any(Number)`:

  ```ts
  /** a finished run exposes its id, status and finish time */
  expect(run).toMatchObject({
    id: expect.any(String),
    status: 'done',
    finishedAt: expect.any(String),
  });
  ```

## 6. A behavioural-contract comment directly above every assertion

This guards against tautological tests: tests that only restate what the code currently does.

- Put one JSDoc comment on the line directly above each `expect` that states the contract being
  checked, in terms of behaviour rather than implementation. A comment at the top of the test does
  not count once setup code sits between it and the `expect`, and with several `expect`s each gets
  its own:

  ```ts
  const input = { email: 'a@x.io' };
  await service.create(input);
  /** creating two users with the same email must fail */
  await expect(service.create(input)).rejects.toThrow();
  ```

- If the test comes from a spec with acceptance criteria, name the criterion in the test title or in
  the comment, for example `(AC-4)`.
- If the contract is unclear, do not assert the current behaviour. Write
  `/** TODO: contract unclear */` instead and report it.
- A bug you notice while writing the test goes in a `/** TODO: suspected bug: <description> */`
  comment above the test. The test does not fix production code.

---

## Checklist before finishing a unit test file

- [ ] No `Date.now()` / `new Date()` / `Math.random()` in test bodies; time is pinned with fake timers.
- [ ] Every fake timer, spy, stub and app has a matching `afterEach` / `afterAll` cleanup;
      `vi.useRealTimers()` turns fake timers off.
- [ ] Only I/O boundaries are replaced; the unit under test is real.
- [ ] The LLM is a fake provider; assertions check structure, not text.
- [ ] No snapshots of output that contains LLM text, timestamps or ids.
- [ ] Every `expect` has its own contract comment on the line directly above it (or a
      `TODO: contract unclear`).
