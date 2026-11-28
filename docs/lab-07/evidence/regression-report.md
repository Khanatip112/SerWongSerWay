# Lab 7 Regression Verification Report

## Current verification run

- **Date:** 2026-11-28
- **Branch:** `feature/lab7-TDD-Regression`

### PostgreSQL test database

- **Database:** `pastelpulse` on `127.0.0.1:5433` (PostgreSQL 16; test-only
  volume `serwongserway_postgres_data`).
- The existing database initially had no application tables or migration
  history. No database reset was run; the backend test helper cleaned only
  synthetic fixtures created during testing.
- Applied the repository migrations with
  `npm run db:migrate:deploy --workspace=server`; a follow-up
  `npm exec --workspace=server -- prisma migrate status` reported the schema
  up to date (2 migrations).
- The prior test container was detached from its Compose network and had a
  conflicting 5432 host-port binding. The unrelated service occupying 5432
  was left untouched. PostgreSQL was restored using the same image and
  preserved test volume, published on loopback only at 5433. No Compose or
  deployment configuration was changed.

### Results

| Check | Command | Result |
|---|---|---|
| Migration deployment | `npm run db:migrate:deploy --workspace=server` | Passed: 2 migrations applied |
| Migration status | `npm exec --workspace=server -- prisma migrate status` | Passed: database schema is up to date |
| Backend unit and API tests | `npm test --workspace=server -- --reporter=verbose` | Passed: 3 files, 58 tests; 0 failed, 0 skipped, 0 errors |
| Frontend unit tests | `npm test --workspace=client -- --reporter=verbose` | Passed: 1 file, 4 tests |
| Browser and full-stack E2E | `npm run test:e2e -- --reporter=list` | Passed: 6 tests (4 Lab 7 UI cases, readiness check, full-stack journey) |
| Backend build | `npm run build --workspace=server` | Passed |
| Frontend build | `npm run build --workspace=client` | Passed: TypeScript and Vite production build |
| Diff whitespace check | `git diff --check` | Passed |

### Regression coverage and findings

- Backend TEST-07 verifies a new response is persisted. TEST-13 verifies a
  revision replaces the saved answers, updates the existing submission, and
  leaves one submission. TEST-14 verifies invalid and closed/expired
  revisions are rejected without changing the saved response and checks
  authentication, role, and respondent isolation.
- The full-stack browser journey submitted a new response, revised it, then
  loaded the live results page. It verified exactly one submission and the
  revised rating (`4`), covering persistence and the original submission
  flow. The four Lab 7 UI-specific cases use mocked APIs by design; see the
  [UI regression report](./ui-regression-report.md).
- The first full-stack run exposed stale test setup: it omitted the required
  closing deadline and added an unnecessary blank question. After correcting
  that, the journey also exposed an outdated “Results” link selector. The
  test now supplies a future deadline, uses the default question, follows
  “View Responses,” and asserts one persisted submission with the revised
  value. No production implementation defect was identified.
- The configured Playwright project covers Chromium only. Existing Vite and
  Node deprecation warnings appeared during verification; they did not cause
  test or build failures.
