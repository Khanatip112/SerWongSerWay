# Requirements Traceability Matrix
## Project: Review, Feedback, and Survey System (PastelPulse)
- **Version:** 1.0
- **Purpose:** Maps every baseline requirement (`FR`, `BR`, `NFR`) to features, sprints, acceptance criteria, and automated tests.
- **Execution status:** Sprint 1 backend tests and the complete Chromium E2E
  suite passed on `feature/lab7-tdd`; exact commands, totals, build results,
  and limitations are in
  [the Lab 7 regression report](./lab-07/evidence/regression-report.md).

---

## 1. End-to-End Traceability Table

| Req ID | Requirement Summary | Feature / Responsibility | Planned Sprint | Sprint 1 Contract AC | Verification Test ID | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **FR-01** | Login, logout, current-user identity | F-01 Session Authentication & Role Identity | Sprint 1 | AC-01, AC-02, AC-03 | TEST-01, TEST-02, TEST-03 | Implemented; current backend regression suite passed |
| **FR-02** | Create review/survey campaign | F-02 Campaign Creation & Publishing | Sprint 1 | AC-04, AC-05 | TEST-04, TEST-05 | Implemented; current backend regression suite passed |
| **FR-03** | Publish & close campaign lifecycle | F-05 Campaign Lifecycle State Transitions | Sprint 2 | — (Deferred to Sprint 2) | — | Planned (Sprint 2) |
| **FR-04** | Browse available/owned campaigns | F-02 Campaign Creation & Publishing | Sprint 1 | AC-06 | TEST-06 | Implemented; current backend regression suite passed |
| **FR-05** | Submit feedback/survey response | F-03 Feedback & Survey Submission | Sprint 1 | AC-07 | TEST-07 | Implemented; current backend regression suite passed |
| **FR-06** | View persisted campaign results | F-04 Creator Results Dashboard | Sprint 1 | AC-10 | TEST-10 | Implemented; current backend regression suite passed |
| **FR-07** | View personal submission history | F-07 Respondent Submission History | Sprint 2 | — (Deferred to Sprint 2) | — | Planned (Sprint 2) |
| **FR-08** | Edit draft campaign | F-06 Draft Campaign Editor | Sprint 2 | — (Deferred to Sprint 2) | — | Planned (Sprint 2) |
| **FR-09** | Filter & search feedback results | F-08 Results Filtering & CSV Export | Sprint 3 | — (Deferred to Sprint 3) | — | Planned (Sprint 3) |
| **FR-10** | Export campaign summary (CSV) | F-08 Results Filtering & CSV Export | Sprint 3 | — (Deferred to Sprint 3) | — | Planned (Sprint 3) |
| **FR-11** | Revise existing feedback submission while campaign is open | F-03 Feedback & Survey Submission | Approved Lab 7 maintenance amendment to Sprint 1 | AC-13, AC-14, AC-15 | TEST-13, TEST-14, TEST-15 | Implemented and verified; see Lab 7 evidence reports |
| **BR-01** | Sprint 1 baseline rejected repeat submissions with `409`; one submission record per respondent/campaign | F-03 Feedback & Survey Submission | Sprint 1 baseline | AC-08 (historical baseline) | TEST-08 (historical baseline) | Historical `409` preserved in baseline documentation; current TEST-08 passed and verifies the unchanged one-row invariant under BR-06 |
| **BR-02** | Reject submission to non-open campaign | F-03 Feedback & Survey Submission | Sprint 1 | AC-09 | TEST-09 | Implemented; current backend regression suite passed |
| **BR-03** | Validate rating range (1–5) & required inputs | F-02, F-03 Validation Layer | Sprint 1 | AC-05, AC-09 | TEST-05, TEST-09 | Implemented; current backend regression suite passed |
| **BR-04** | Enforce Creator ownership on results/mutations | F-04 Creator Results Dashboard | Sprint 1 | AC-11 | TEST-11 | Implemented; current backend regression suite passed |
| **BR-05** | Lock questions after first submission | F-06 Draft Campaign Editor | Sprint 2 | — (Deferred to Sprint 2) | — | Planned (Sprint 2) |
| **BR-06** | Revise an existing response in place while the campaign is open | F-03 Feedback & Survey Submission | Approved Lab 7 maintenance amendment to Sprint 1 | AC-13, AC-14, AC-15 | TEST-13, TEST-14, TEST-15 | Implemented and verified; see Lab 7 evidence reports |
| **NFR-01** | Reject unauthenticated protected requests | F-01 Auth Middleware | Sprint 1 | AC-03, AC-14 | TEST-03, TEST-14 | Implemented; TEST-03/14 authorization checks passed in backend regression suite |
| **NFR-02** | Bcrypt password hashing & no secrets in Git | F-01 Auth & Repo Hygiene | Sprint 1 | AC-01 | TEST-01 | TEST-01 passed in backend regression suite; diff inspected, no separate secret scan claimed |
| **NFR-03** | Durable PostgreSQL persistence & integrity | F-02, F-03, F-04 Persistence | Sprint 1 | AC-07, AC-10, AC-13, AC-14, AC-15 | TEST-07, TEST-10, TEST-13, TEST-14, TEST-15 | Implemented; backend regression passed; revision persistence verified in TEST-13/14/15 |
| **NFR-04** | Pastel Pink (`#fadadd`) theme & UI states | `SYS-UI` Design System | Sprint 1 | AC-12 | TEST-12 | Implemented; current Playwright regression suite passed |
| **NFR-05** | Env-based config & `/api/ready` DB check | `SYS-OPS` Readiness Endpoint | Sprint 1 | AC-12 | TEST-12 | Implemented; current Playwright regression suite passed |

---

## 2. Coverage Gaps & Approved Changes
- **Coverage Gaps:** All baseline requirements remain mapped to a feature and target sprint. The approved Lab 7 requirements FR-11 and BR-06 are mapped to F-03, AC-13 through AC-15, and TEST-13 through TEST-15; the tests were implemented and executed. See the Lab 7 evidence reports for exact results and limitations.
- **Sprint 1 Scope Boundaries:** `FR-03`, `FR-07`, `FR-08`, `FR-09`, `FR-10`, and `BR-05` are intentionally scheduled for Sprints 2 and 3. In Sprint 1, newly created campaigns default to `PUBLISHED` status (with seeded `CLOSED` campaigns used to verify `BR-02` rejection behavior).
- **Accepted Sprint 1 Baseline Changes:** None (v1.0 initial baseline).
- **Approved Lab 7 Change:** FR-11 / BR-06 amend the duplicate-submission outcome while preserving the unique one-record invariant. The amendment was approved in PR #52, implemented on `feature/lab7-tdd`, and verified as recorded in `docs/lab-07/evidence/`.