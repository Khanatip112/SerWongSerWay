# Lab 7 Response Revision — RED Test Evidence

## Test context

- **Pre-change commit:** `86ec923b07fdc8266682a9f34cf7a7cfece750c6`
- **Subsequent implementation commit:** `13b5a852bcb3ae20fbef249e03c0de295db72dd8` (TDD Implementation & Regression Testing, committed at `2026-11-29 04:15:01 +07:00`)
- **CLOSED campaign authorization fix:** `bf53c2043a3a6d7a46d9f970722b035b8ac645e1` (read-only access to closed campaign submissions)
- **Previous evidence update:** `dbe82f850b8b4c1551887a4f0b1413fb8c6945a0` (Prisma migration & API test verification evidence)
- **Updated E2E & evidence commit:** `697dd5ba0edce6e1783192c822412d9aed1f44ba` (closed campaign read-only E2E test & evidence)
- **Final application/test commit:** `f0c6043d5e26e9ed4b4ab5f55de80284c0f1d8f4` (Docker database config & E2E credentials fix)
- **Branch:** `feature/lab7-tdd`
- **Application implementation:** unchanged during these runs (run on `86ec923b07fdc8266682a9f34cf7a7cfece750c6` prior to `13b5a852bcb3ae20fbef249e03c0de295db72dd8`).
- **Execution window (`+07:00`):** Exact start/end timestamps in `YYYY-MM-DD HH:MM:SS +07:00` for the historical pre-change RED runs on `86ec923b07fdc8266682a9f34cf7a7cfece750c6` could not be recovered from local logs; they completed prior to `2026-11-29 04:15:01 +07:00` (commit `13b5a852bcb3ae20fbef249e03c0de295db72dd8`).
- **Database:** isolated local PostgreSQL test database `pastelpulse_test` on
  `127.0.0.1:5435`; no development, recovered, or production database was used.
- **Tests:** TEST-13 and TEST-14 API/PostgreSQL integration tests; TEST-15
  Playwright end-to-end UI test.

The test-mode startup guard requires the dedicated test database URL and
rejects unsafe database fallbacks. The API tests also verify the connected
database identity before seeding or cleanup.

## API RED — TEST-13 and TEST-14

**Command**

```powershell
npm run test --workspace=server -- --run src/test/submissionRevision.test.ts
```

**Result:** 3 failed, 2 passed, 0 skipped (5 total).

```text
TEST-13 (AC-13): Valid in-place response revision
  expected 409 to be 200

TEST-14 (AC-14): rejects an out-of-range rating without changing the existing submission
  expected 409 to be 400

TEST-14 (AC-14): rejects an answer for a question outside the campaign without changing saved data
  expected 409 to be 400

TEST-14 (AC-14): rejects revisions to closed and expired campaigns without changing saved data — passed
TEST-14 (AC-14): rejects unauthenticated and non-respondent callers without changing saved data — passed

Test Files  1 failed (1)
Tests       3 failed | 2 passed (5)
```

These are behavior failures, not compilation or fixture failures. The valid
revision request is rejected as a duplicate instead of updating the existing
submission. The invalid replacement payloads are likewise rejected by the
duplicate check before the API can return the contract-required validation
error. The closed/expired and authentication/role protections already behave
as expected.

## UI RED — TEST-15

**Command**

```powershell
npm run test:e2e -- --project=chromium --grep 'TEST-15'
```

**Result:** 1 failed, 0 passed, 0 skipped (1 total).

```text
TEST-15 (AC-15): Respondent revises a saved response
  expect(locator).toBeVisible() failed
  Locator: getByPlaceholder('Your answer')
  Expected: visible
  Error: element(s) not found

1 failed
```

The E2E run successfully logged in, created an open campaign, submitted the
initial response, and opened the respondent page. It failed when asserting
that the saved answer was available in an editable control. This confirms the
current UI does not support editing the existing response.

## RED conclusion

The five API cases and one UI case above were run against the recorded
pre-change application code before changing the submission route or respondent
UI. The failures directly identify the missing revision behavior and
saved-answer editing specified by AC-13 through AC-15. Those cases and
assertions were retained for the GREEN run. A supplemental concurrent-create
case was added later to verify the approved `SUBMISSION_CONFLICT` code; its
error-code mismatch and correction are noted in the regression report.
