# Test architecture: rules for the tests themselves

Gates trust the tests. A test that touches I/O, depends on the clock, asserts nothing or is skipped can be
green while checking nothing, or red at random, and an agent "fixes" it by weakening it. These rules are
architecture tests over the test code: `tests/architecture/test-architecture.test.mjs` (`just arch`). They run in `just check` like the production
architecture tests; the change policy blocks edits to them (gate configuration).

| Rule | What is enforced |
|---|---|
| Mirror | `x.spec.ts` sits next to `x.ts` and imports `./x` (a spec for every source file: conventions test) |
| Isolation | unit specs: no `fetch`, `XMLHttpRequest`, `WebSocket`, `node:` modules; `provideHttpClient()` only with `provideHttpClientTesting()`; `model/` specs without `TestBed` |
| Determinism | no `setTimeout`/`setInterval`/`Date.now()`/`new Date()`/`Math.random()` unless `vi.useFakeTimers()`; e2e: no `waitForTimeout` |
| Assertions | every `it()`/`test()` calls `expect()` |
| No skips | no `.skip`/`.only`/`.todo`/`.fixme`, `xit`, `fit` |

Unit tests are the fast inner loop: no database, network, file system, real clock or sleeps, only the
production code of the inner layers and in-memory fakes. Everything that needs I/O is an integration or e2e
test, with its own rules above. A rule that blocks a legitimate test is changed by a human (and becomes part
of this document), never bypassed in the test.
