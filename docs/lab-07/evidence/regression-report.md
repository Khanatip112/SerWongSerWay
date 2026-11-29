# Lab 7 Response Revision — Regression Report

## Environment and scope

- **Branch:** `feature/lab7-tdd`
- **Base/pre-change commit:** `86ec923b07fdc8266682a9f34cf7a7cfece750c6`
- **Original implementation commit:** `13b5a852bcb3ae20fbef249e03c0de295db72dd8` (TDD Implementation & Regression Testing)
- **CLOSED campaign authorization fix:** `bf53c2043a3a6d7a46d9f970722b035b8ac645e1`
- **Previous evidence update:** `dbe82f850b8b4c1551887a4f0b1413fb8c6945a0`
- **Updated E2E & evidence commit:** `697dd5ba0edce6e1783192c822412d9aed1f44ba`
- **Final application/test commit:** `f0c6043d5e26e9ed4b4ab5f55de80284c0f1d8f4` (Docker database config & E2E credentials fix)
- **Database:** dedicated local PostgreSQL `pastelpulse_test` at
  `127.0.0.1:5435`; no development, recovered, or production database was
  used.
- **Deployment or merge:** none.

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

## PR #53 follow-up verification runs (2026-11-29 +07:00)

The following checks were executed on `feature/lab7-tdd` (on top of `13b5a852bcb3ae20fbef249e03c0de295db72dd8`, with the PR #53 closed-campaign read-only access fix and tests):

| Check | Working Directory | Command | Start (`+07:00`) | End (`+07:00`) | Result |
|---|---|---|---|---|---|
| Server build | `server/` | `npm run build` | `2026-11-29T14:47:36+07:00` | `2026-11-29T14:48:11+07:00` | Passed (`tsc`, exit 0) |
| Closed campaign API tests | `.` | `npm run test --workspace=server -- --run src/test/closedCampaignAccess.test.ts` | `2026-11-29T14:49:39+07:00` | `2026-11-29T14:50:04+07:00` | Failed suite (7 skipped, 0 passed, 0 failed assertions): `Can't reach database server at 127.0.0.1:5435` |
| Client Vitest | `client/` | `npm test` | `2026-11-29T14:52:52+07:00` | `2026-11-29T14:53:00+07:00` | Passed: 1 test file passed, 4 passed, 0 failed, 0 skipped |
| Client build | `client/` | `npm run build` | `2026-11-29T14:56:06+07:00` | `2026-11-29T14:56:19+07:00` | Passed (`tsc && vite build`, 43 modules transformed, exit 0) |
| Prisma migrate status | `server/` | `npx prisma migrate status` | `2026-11-29T14:56:20+07:00` | `2026-11-29T14:56:26+07:00` | Failed (exit 1): `P1012: Environment variable not found: DATABASE_URL` (no PostgreSQL listener on ports 5432–5435 in this environment) |

## PR #53 blocked verification rerun (disposable PostgreSQL 16 container, `bf53c2043a3a6d7a46d9f970722b035b8ac645e1`)

A disposable `postgres:16-alpine` Docker container (`pastelpulse-lab7-test-db`) was started on `127.0.0.1:5435` (`pastelpulse_test` / `pastelpulse_test_user`), verified healthy via `pg_isready`, and used to rerun the previously blocked database and API checks:

| Check | Working Directory | Command | Start (`+07:00`) | End (`+07:00`) | Result |
|---|---|---|---|---|---|
| Prisma migrate deploy & status | `server/` | `npx prisma migrate deploy; npx prisma migrate status` | `2026-11-29T15:05:40+07:00` | `2026-11-29T15:06:15+07:00` | Passed (exit 0): 2 migrations applied (`20261120000000_init`, `20261125085752_form_builder`); `Database schema is up to date!` |
| Closed campaign API tests | `.` | `npm run test --workspace=server -- --run src/test/closedCampaignAccess.test.ts` | `2026-11-29T15:07:20+07:00` | `2026-11-29T15:07:23+07:00` | Passed (exit 0): 1 test file passed; 7 passed, 0 failed, 0 skipped |
| Complete server regression suite | `.` | `npm run test --workspace=server` | `2026-11-29T15:07:48+07:00` | `2026-11-29T15:08:05+07:00` | Passed (exit 0): 6 test files passed (`formFeatures`, `sprint1`, `closedCampaignAccess`, `submissionRevision`, `uat-swsw-01`, `health`); 69 passed, 0 failed, 0 skipped |

## Final CLOSED Campaign E2E Verification (`f0c6043d5e26e9ed4b4ab5f55de80284c0f1d8f4`)

| Check | Working Directory | Command | Start (`+07:00`) | End (`+07:00`) | Result |
|---|---|---|---|---|---|
| CLOSED campaign E2E | `.` | `npx playwright test e2e/lab7-closed-campaign.spec.ts` (with `.env` loaded) | `2026-11-29 16:33:41 +07:00` | `2026-11-29 16:33:51 +07:00` | Passed (exit 0): 1 passed (`7.6s`), 0 failed, 0 skipped |

> [!NOTE]
> `f0c6043d5e26e9ed4b4ab5f55de80284c0f1d8f4` is the final application/test commit being verified. Subsequent updates to `docs/lab-07/evidence/` are docs-only, do not modify application code, tests, or runtime configuration, and do not require another application/test commit SHA update.
| Lab 7 Playwright E2E (TEST-15 & TEST-16) | `.` | `npx playwright test e2e/lab7-closed-campaign.spec.ts e2e/lab7-response-revision.spec.ts --project=chromium` | `2026-11-29T15:25:41+07:00` | `2026-11-29T15:25:57+07:00` | Passed (exit 0): 2 passed, 0 failed, 0 skipped (TEST-16 genuinely closes campaign via `closesAt` and verifies read-only view, no Submit button, no editable input) |
