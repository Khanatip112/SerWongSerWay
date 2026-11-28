# Lab 7 Regression Verification Report

## Current verification run

**Date:** 2026-11-28
**Branch:** `feature/lab7-TDD-Regression`
**Database prerequisite:** PostgreSQL test database at `localhost:5433`

### Results

| Check | Command | Result |
|---|---|---|
| Prisma client generation | `npm run db:generate --workspace=server` | Passed |
| Backend build | `npm run build --workspace=server` | Passed |
| Frontend build | `npm run build --workspace=client` | Passed; TypeScript and Vite production build |
| Frontend unit tests | `npm test --workspace=client -- --reporter=verbose` | Passed: 1 file, 4 tests |
| Lab 7 UI regression | `.\node_modules\.bin\playwright.cmd test --grep TEST-UI` | Passed: 4 tests; API responses were mocked for UI isolation. See [UI report](./ui-regression-report.md). |
| Backend unit and API suite | `npm test --workspace=server -- --reporter=verbose` | Blocked by database unavailability; details below |
| Existing full-stack Playwright E2E | `npm run test:e2e` | Not run; the full-stack API/database services were unavailable |

### Backend suite limitation

The backend suite initialized and ran, but its PostgreSQL-backed cases could
not complete because no server was listening at `localhost:5433`
(`Can't reach database server`). The Docker CLI was present, but its Docker
Desktop Linux engine was not running, and no local PostgreSQL service or
`psql`/`pg_ctl` executable was available.

Actual Vitest summary:

```text
Test Files  2 failed | 1 passed (3)
Tests       20 failed | 32 passed | 6 skipped (58)
Errors      10 errors
```

`src/routes/health.test.ts` passed. The `formFeatures.test.ts` and
`sprint1.test.ts` suites depend on the missing database for seeding and
persistence assertions. Their failures do not establish an application
regression, but they also do not verify current API persistence, authorization,
closed-campaign rejection, or revision behavior. Those checks remain
unverified in this run.

The earlier targeted TEST-13/TEST-14 GREEN execution is retained in
[green-test.md](./green-test.md) with its tested implementation SHA and
database setup. It is historical evidence, not a substitute for the current
rerun.

## Regression scope and findings

- The four new UI cases verify saved-answer hydration, edit submission and
  update-success feedback, closed-campaign read-only behavior, and the original
  first-submission flow.
- UI tests mock API responses; they verify the request payload but do not
  directly prove database persistence. API/DB persistence is covered by
  TEST-13/TEST-14, whose current rerun is blocked as described above.
- The previous end-to-end journey still expected a duplicate-submission `409`.
  It was updated to exercise an open-campaign revision instead. The complete
  full-stack E2E journey was not run because its API/database prerequisites
  were unavailable.
- No production implementation defect was identified in this quality pass.
- No schema, deployment configuration, or production infrastructure was
  changed.
