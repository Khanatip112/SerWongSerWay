# Requirements Traceability Matrix
## Project: Review, Feedback, and Survey System — SerWongSerWay (PastelPulse)
- **Version:** 1.2 (Final Integrated Release — Sprints 1–3 + Lab 7)
- **Purpose:** Maps every baseline requirement (`FR`, `BR`, `NFR`, `O-2`/`O-3`) to features, sprints, acceptance criteria, automated tests, and target code modules.
- **Execution Status:** Sprint 1, Deliverable 2 (`TEST-15`–`TEST-27`), and Lab 7 (`FR-11` / `BR-06`) automated suites integrated on `main`; see [the Lab 7 regression report](./lab-07/evidence/regression-report.md) for Lab 7 regression details.

---

## 1. End-to-End Traceability Table

| Req ID | Requirement Summary | Feature / Responsibility | Planned Sprint | Contract AC | Verification Test ID | Target Code Modules | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **FR-01** | Login, logout, current-user identity | F-01 Session Authentication & Role Identity | Sprint 1 | AC-01, AC-02, AC-03 | TEST-01, TEST-02, TEST-03 | `server/src/routes/auth.ts`, `server/src/middleware/auth.ts`, `client/src/pages/LoginPage.tsx` | Implemented (Sprint 1) |
| **FR-02** | Create review/survey campaign | F-02 Campaign Creation & Publishing | Sprint 1 | AC-04, AC-05 | TEST-04, TEST-05 | `server/src/routes/campaigns.ts`, `client/src/pages/BuilderPage.tsx` | Implemented (Sprint 1) |
| **FR-03** | Publish & close campaign lifecycle (`#43`) | F-05 Campaign Lifecycle State Transitions | Sprint 2 | AC-15, AC-16, AC-17 | TEST-15, TEST-16, TEST-17 | `server/src/routes/campaigns.ts` (`PATCH /:id/publish`, `PATCH /:id/close`), `client/src/pages/CampaignsPage.tsx`, `client/src/pages/ResultsPage.tsx` | Implemented (Deliverable 2) |
| **FR-04** | Browse available/owned campaigns | F-02 Campaign Creation & Publishing | Sprint 1 | AC-06 | TEST-06 | `server/src/routes/campaigns.ts`, `client/src/pages/CampaignsPage.tsx` | Implemented (Sprint 1) |
| **FR-05** | Submit feedback/survey response | F-03 Feedback & Survey Submission | Sprint 1 | AC-07 | TEST-07 | `server/src/routes/campaigns.ts`, `client/src/pages/RespondPage.tsx` | Implemented (Sprint 1) |
| **FR-06** | View persisted campaign results | F-04 Creator Results Dashboard | Sprint 1 | AC-10 | TEST-10 | `server/src/routes/campaigns.ts`, `client/src/pages/ResultsPage.tsx` | Implemented (Sprint 1) |
| **FR-07** | View personal submission history (`#44`) | F-07 Respondent Submission History | Sprint 2 | AC-18, AC-19 | TEST-18, TEST-19 | `server/src/routes/submissions.ts` (`GET /api/submissions/mine`), `client/src/pages/CampaignsPage.tsx` | Implemented (Deliverable 2) |
| **FR-08** | Edit draft campaign (`#45`) | F-06 Draft Campaign Editor | Sprint 2 | AC-20, AC-22 | TEST-20, TEST-22 | `server/src/routes/campaigns.ts` (`PUT /:id`), `client/src/pages/BuilderPage.tsx` | Implemented (Deliverable 2) |
| **FR-09** | Filter & search feedback results (`#47`) | F-08 Results Filtering & CSV Export | Sprint 3 | AC-25, AC-26, AC-27 | TEST-25, TEST-26, TEST-27 | `server/src/routes/campaigns.ts` (`GET /:id/results`), `client/src/pages/ResultsPage.tsx` | Implemented (Deliverable 2 — Sprint 3) |
| **FR-10** | Export campaign summary (CSV) (`#48`) | F-08 Results Filtering & CSV Export | Sprint 3 | AC-28, AC-29 | TEST-28, TEST-29 | `server/src/routes/campaigns.ts` (`GET /:id/export`), `client/src/pages/ResultsPage.tsx` | Contracted / Planned (Sprint 3) |
| **FR-11** | Revise existing feedback submission while campaign is open | F-03 Feedback & Survey Submission | Lab 7 (PR #52) | AC-13, AC-14, AC-15 (Lab 7) | TEST-13, TEST-14, TEST-15 (Lab 7) | `server/src/routes/campaigns.ts`, `client/src/pages/RespondPage.tsx` | Implemented (Lab 7) |
| **BR-01** | One submission record per respondent/campaign (Sprint 1 rejected repeat with `409`; amended by `BR-06`) | F-03 Feedback & Survey Submission | Sprint 1 / Lab 7 | AC-08 | TEST-08 | `server/src/routes/campaigns.ts`, `server/prisma/schema.prisma` | Implemented (One-row invariant preserved) |
| **BR-02** | Reject submission to non-open campaign | F-03 Feedback & Survey Submission | Sprint 1 | AC-09, AC-16 | TEST-09, TEST-16 | `server/src/routes/campaigns.ts` | Implemented (Sprint 1 & 2) |
| **BR-03** | Validate rating range (1–5) & required inputs | F-02, F-03 Validation Layer | Sprint 1 | AC-05, AC-09 | TEST-05, TEST-09 | `server/src/utils/validation.ts`, `server/src/routes/campaigns.ts` | Implemented (Sprint 1) |
| **BR-04** | Enforce Creator ownership on results/mutations | F-04 Creator Results Dashboard | Sprint 1–3 | AC-11, AC-17, AC-22, AC-23, AC-27, AC-29 | TEST-11, TEST-17, TEST-22, TEST-23, TEST-27, TEST-29 | `server/src/routes/campaigns.ts`, `server/src/middleware/auth.ts` | Implemented (Sprints 1–3) |
| **BR-05** | Lock questions after first submission (`#45`) | F-06 Draft Campaign Editor | Sprint 2 | AC-21 | TEST-21 | `server/src/routes/campaigns.ts` (`PUT /:id`), `client/src/pages/BuilderPage.tsx` | Implemented (Deliverable 2) |
| **BR-06** | Revise existing submission in place while campaign is open | F-03 Feedback & Survey Submission | Lab 7 (PR #52) | AC-13, AC-14, AC-15 (Lab 7) | TEST-13, TEST-14, TEST-15 (Lab 7) | `server/src/routes/campaigns.ts`, `client/src/pages/RespondPage.tsx` | Implemented (Lab 7) |
| **O-2** | Align `403 FORBIDDEN_OWNER_ACCESS` on results (`#46`) | F-04 / Lab 6 Triage Alignment | Sprint 2 | AC-23 | TEST-23 | `server/src/routes/campaigns.ts` (`GET /:id/results`) | Implemented (Deliverable 2) |
| **O-3** | Omit `creator.email` from `GET /api/campaigns/:id` (`#46`) | F-02 / Lab 6 Payload Minimization | Sprint 2 | AC-24 | TEST-24 | `server/src/routes/campaigns.ts` (`GET /:id`) | Implemented (Deliverable 2) |
| **NFR-01** | Reject unauthenticated protected requests | F-01 Auth Middleware | Sprint 1 | AC-03, AC-19 | TEST-03, TEST-19 | `server/src/middleware/auth.ts` | Implemented (Sprint 1 & 2) |
| **NFR-02** | Bcrypt password hashing & no secrets in Git | F-01 Auth & Repo Hygiene | Sprint 1 | AC-01 | TEST-01 | `server/src/routes/auth.ts`, `server/prisma/seed.ts` | Implemented (Sprint 1) |
| **NFR-03** | Durable PostgreSQL persistence & integrity | F-02, F-03, F-04 Persistence | Sprint 1–2 | AC-07, AC-10, AC-18, AC-20 | TEST-07, TEST-10, TEST-18, TEST-20 | `server/prisma/schema.prisma`, `server/src/db/prisma.ts` | Implemented (Sprints 1–2) |
| **NFR-04** | Pastel Pink (`#fadadd`) theme & UI states | `SYS-UI` Design System | Sprint 1 | AC-12 | TEST-12 | `client/src/index.css`, `client/src/components/` | Implemented (Sprint 1) |
| **NFR-05** | Env-based config & `/api/ready` DB check | `SYS-OPS` Readiness Endpoint | Sprint 1 | AC-12 | TEST-12 | `server/src/config/index.ts`, `server/src/routes/health.ts` | Implemented (Sprint 1) |

---

## 2. Coverage Gaps & Approved Changes
- **Coverage Gaps:** All baseline requirements (`FR-01`–`FR-11`, `BR-01`–`BR-06`, `O-2`, `O-3`, `NFR-01`–`NFR-05`) are mapped to features, acceptance criteria, and verification tests. `FR-10` (CSV export) is contracted in `docs/sprints/sprint-3/contracts.md` (`AC-28`–`AC-29`, `TEST-28`–`TEST-29`) as a planned Sprint 3 item.
- **Approved Lab 7 Change:** `FR-11` / `BR-06` amend the duplicate-submission outcome while preserving the unique one-record invariant. Approved in PR `#52`, implemented on `feature/lab7-tdd`, and verified in `docs/lab-07/evidence/`.
- **Deliverable 2 Integration:** Sprint 2 (`FR-03`, `FR-07`, `FR-08`, `BR-05`, `O-2`, `O-3`) and Sprint 3 (`FR-09`) contracts (`AC-15`–`AC-27`) and automated tests (`TEST-15`–`TEST-27`) are implemented and integrated on `main`.
