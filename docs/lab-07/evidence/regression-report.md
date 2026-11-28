# Lab 7 Response Revision — Regression Report

## Environment and scope

- **Branch:** `feature/lab7-tdd`
- **Base/pre-change commit:** `86ec923b07fdc8266682a9f34cf7a7cfece750c6`
- **Implementation commit:** none; changes remain uncommitted.
- **Database:** dedicated local PostgreSQL `pastelpulse_test` at
  `127.0.0.1:5435`; no development, recovered, or production database was
  used.
- **Deployment, merge, or push:** none.

## Regression results

| Check | Command | Result |
|---|---|---|
| Revision API tests (TEST-13/14) | `npm run test --workspace=server -- --run src/test/submissionRevision.test.ts` | 6 passed, 0 failed, 0 skipped |
| Complete backend tests | `npm run test --workspace=server` | 5 files passed; 62 passed, 0 failed, 0 skipped |
| Complete Playwright suite | `npm run test:e2e -- --project=chromium` | 3 passed, 0 failed, 0 skipped |
| Backend build | `npm run server:build` | Passed (`tsc`) |
| Frontend build | `npm run client:build` | Passed (`tsc` and Vite production build; 43 modules transformed) |

The final backend suite included `sprint1.test.ts` (21 tests), preserving
TEST-08's one-row invariant under the approved amendment, plus form-feature,
UAT, health, and response-revision coverage. The health test that logs
`Connection refused` is an intentional negative-path test; it passed while
verifying the readiness endpoint returns `503` when the database is unavailable.

The final Playwright suite included the TEST-12 readiness check and full
respondent journey, along with TEST-15. TEST-12 verified first submission
still works, then verified a valid repeat submission receives update-success
feedback. The Playwright server ran at `127.0.0.1:5174`, with the API at
`127.0.0.1:4001`; both used the isolated PostgreSQL test database.

## Business-rule verification

| Rule | Evidence |
|---|---|
| First valid submission remains `201` | TEST-13 and TEST-12 |
| Valid open-campaign revision returns `200` and `updated: true` | TEST-13 |
| Revision keeps the original submission ID and only one row | TEST-13 and TEST-08 |
| Revision replaces answers and updates `submittedAt` | TEST-13 checks persisted answers and later timestamp |
| Invalid rating and unknown question return `400` without mutation | TEST-14 |
| Closed and expired campaigns reject with `422` without mutation | TEST-14 |
| Anonymous and Creator callers receive `401` and `403` | TEST-14 |
| Concurrent first submissions retain one row and return `409 SUBMISSION_CONFLICT` to the losing request | Supplemental TEST-14 case |
| Existing answers load into editable controls; UI confirms and persists revision | TEST-15 |
| No schema or migration change | `schema.prisma` and migrations were not modified; existing compound unique constraint remains |

## Existing E2E fixture corrections

The first full Playwright run exposed TEST-12 setup/selector
problems before reaching the revised submission path: it did not provide the
required closing deadline, added an unused second question with an empty
required prompt, and looked for a `Results` action where the current UI labels
the action `View Responses`. The E2E test was corrected to provide a future
deadline, use the existing initial question, and select the current action.
No application behavior was changed for these fixture corrections. The
isolated TEST-12 run and final complete Playwright suite then passed.

The supplemental concurrent-first-submission test also exposed an error-code
mismatch: the unique-constraint handler returned `DUPLICATE_SUBMISSION`
instead of the approved `SUBMISSION_CONFLICT`. The handler was corrected; the
final six-test revision API suite and 62-test backend suite passed.

## Limitations

- No client-side unit test files were present under `client/`; UI verification
  is through Playwright.
- No explicit concurrent-revision stress test was run. Answer replacement is
  performed as a nested Prisma transaction; the concurrent-first-submission
  race was tested against the existing database unique constraint.
- The expired-campaign API case was tested after its deadline; an exact
  millisecond equality case at `closesAt` was not separately exercised.
- The test database was isolated and disposable; these results do not replace
  a separately managed staging/production verification.
