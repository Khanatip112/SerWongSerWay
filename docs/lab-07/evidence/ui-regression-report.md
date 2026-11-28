# Lab 7 UI Regression Test Report

## Execution

- **Date:** 2026-11-28
- **Command:** `.\node_modules\.bin\playwright.cmd test --grep TEST-UI`
- **Browser:** Chromium
- **Result:** 4 passed
- **Test file:** `e2e/lab7-respond-revision.spec.ts`
- **Setup:** Vite dev server served the client on `127.0.0.1:5173`. API
  responses were mocked to keep the browser tests deterministic and isolated.

```text
Running 4 tests using 1 worker
TEST-UI-01: loads and displays previously submitted answers — passed
TEST-UI-02: submits revised answers and reports a successful update — passed
TEST-UI-03: closed campaign answers are read-only and cannot be submitted — passed
TEST-UI-04: a respondent without a prior response can submit a new response — passed
4 passed
```

## Coverage and limitations

- **TEST-UI-01:** Confirms saved rating and text answers appear in the editable
  form for an open campaign.
- **TEST-UI-02:** Changes both answers, verifies the submitted payload contains
  the replacements, and verifies the update-success state.
- **TEST-UI-03:** Confirms a closed campaign displays saved answers read-only,
  with no edit/submit controls and no submission request.
- **TEST-UI-04:** Confirms a respondent without a prior submission can submit
  new answers and sees the original submission-success state.

These are UI-level tests with mocked API responses. They do not prove
database persistence. Backend TEST-13/TEST-14 provide that API/DB assertion,
but their current rerun could not reach PostgreSQL at `localhost:5433`; see
the [regression report](./regression-report.md).
