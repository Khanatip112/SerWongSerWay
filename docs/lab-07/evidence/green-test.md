# Lab 7 Response Revision — GREEN Test Evidence

## Test context

- **Pre-change commit:** `86ec923b07fdc8266682a9f34cf7a7cfece750c6`
- **Branch:** `feature/lab7-tdd`
- **Implementation commit:** none; changes are uncommitted on the recorded
  pre-change commit.
- **Database:** isolated local PostgreSQL test database `pastelpulse_test` on
  `127.0.0.1:5435`.
- **Skipped tests:** 0.

The same API and Playwright test cases recorded in
[red-test.md](./red-test.md) were run after implementation. No API assertions
were weakened or removed.

## API GREEN — TEST-13 and TEST-14

**Command**

```powershell
npm run test --workspace=server -- --run src/test/submissionRevision.test.ts
```

**Result:** 1 test file passed; 6 tests passed, 0 failed, 0 skipped.

```text
✓ src/test/submissionRevision.test.ts (6 tests)
Test Files  1 passed (1)
Tests       6 passed (6)
```

TEST-13 confirms the first submission remains `201`, a valid revision returns
`200` with `updated: true`, the submission ID is retained, the latest
`submittedAt` is persisted, the complete answer set is replaced, and exactly
one submission row remains. TEST-14 confirms invalid, closed, expired,
unauthenticated, and non-respondent requests are rejected without changing
saved data. The supplemental TEST-14 concurrent-first-submission case confirms
the unique-row invariant and `409 SUBMISSION_CONFLICT` response.

## UI GREEN — TEST-15

**Command**

```powershell
npm run test:e2e -- --project=chromium --grep 'TEST-15'
```

**Result:** 1 test passed, 0 failed, 0 skipped.

```text
ok 1 [chromium] TEST-15 (AC-15): Respondent revises a saved response
1 passed (1.5s)
```

The test uses the real local API and isolated PostgreSQL database. It verifies
the saved answer is loaded into an editable control, the respondent receives
update-success feedback, and the revised answer is shown after reopening and
is present in the API response.

## Final full regression and builds

The final full backend suite, full Chromium Playwright suite, and both
production builds were rerun after the conflict-handler correction:

| Check | Result |
|---|---|
| `npm run test --workspace=server` | 5 files passed; 62 passed, 0 failed |
| `npm run test:e2e -- --project=chromium` | 3 passed, 0 failed |
| `npm run server:build` | Passed (`tsc`) |
| `npm run client:build` | Passed (`tsc`, Vite; 43 modules transformed) |
