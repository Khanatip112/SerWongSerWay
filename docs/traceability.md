# Requirements Traceability Matrix
## Project: Review, Feedback, and Survey System (PastelPulse)
- **Version:** 1.1 (Updated for Deliverable 2 — Sprints 1–3 Baseline)
- **Purpose:** Maps every baseline requirement (`FR`, `BR`, `NFR`, `O-2`/`O-3`) to features, sprints, acceptance criteria, automated tests, and target code modules.

---

## 1. End-to-End Traceability Table

| Req ID | Requirement Summary | Feature / Responsibility | Planned Sprint | Contract AC | Verification Test ID | Target Code Modules | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **FR-01** | Login, logout, current-user identity | F-01 Session Authentication & Role Identity | Sprint 1 | AC-01, AC-02, AC-03 | TEST-01, TEST-02, TEST-03 | `server/src/routes/auth.ts`, `server/src/middleware/auth.ts`, `client/src/pages/LoginPage.tsx` | Implemented (Sprint 1) |
| **FR-02** | Create review/survey campaign | F-02 Campaign Creation & Publishing | Sprint 1 | AC-04, AC-05 | TEST-04, TEST-05 | `server/src/routes/campaigns.ts`, `client/src/pages/BuilderPage.tsx` | Implemented (Sprint 1) |
| **FR-03** | Publish & close campaign lifecycle (`#43`) | F-05 Campaign Lifecycle State Transitions | Sprint 2 | AC-15, AC-16, AC-17 | TEST-15, TEST-16, TEST-17 | `server/src/routes/campaigns.ts` (`PATCH /:id/publish`, `PATCH /:id/close`), `client/src/pages/CampaignsPage.tsx` | Contracted (Sprint 2) |
| **FR-04** | Browse available/owned campaigns | F-02 Campaign Creation & Publishing | Sprint 1 | AC-06 | TEST-06 | `server/src/routes/campaigns.ts`, `client/src/pages/CampaignsPage.tsx` | Implemented (Sprint 1) |
| **FR-05** | Submit feedback/survey response | F-03 Feedback & Survey Submission | Sprint 1 | AC-07 | TEST-07 | `server/src/routes/campaigns.ts`, `client/src/pages/RespondPage.tsx` | Implemented (Sprint 1) |
| **FR-06** | View persisted campaign results | F-04 Creator Results Dashboard | Sprint 1 | AC-10 | TEST-10 | `server/src/routes/campaigns.ts`, `client/src/pages/ResultsPage.tsx` | Implemented (Sprint 1) |
| **FR-07** | View personal submission history (`#44`) | F-07 Respondent Submission History | Sprint 2 | AC-18, AC-19 | TEST-18, TEST-19 | `server/src/routes/submissions.ts` (`GET /api/submissions/mine`), `client/src/pages/CampaignsPage.tsx` | Contracted (Sprint 2) |
| **FR-08** | Edit draft campaign (`#45`) | F-06 Draft Campaign Editor | Sprint 2 | AC-20, AC-22 | TEST-20, TEST-22 | `server/src/routes/campaigns.ts` (`PUT /:id`), `client/src/pages/BuilderPage.tsx` | Contracted (Sprint 2) |
| **FR-09** | Filter & search feedback results (`#47`) | F-08 Results Filtering & CSV Export | Sprint 3 | AC-25, AC-26, AC-27 | TEST-25, TEST-26, TEST-27 | `server/src/routes/campaigns.ts` (`GET /:id/results`), `client/src/pages/ResultsPage.tsx` | Implementing (Deliverable 2) |
| **FR-10** | Export campaign summary (CSV) (`#48`) | F-08 Results Filtering & CSV Export | Sprint 3 | AC-28, AC-29 | TEST-28, TEST-29 | `server/src/routes/campaigns.ts` (`GET /:id/export`), `client/src/pages/ResultsPage.tsx` | Planned (Final Delivery Dec 13) |
| **BR-01** | Prevent duplicate submission per user | F-03 Feedback & Survey Submission | Sprint 1 | AC-08 | TEST-08 | `server/src/routes/campaigns.ts`, `server/prisma/schema.prisma` | Implemented (Sprint 1) |
| **BR-02** | Reject submission to non-open campaign | F-03 Feedback & Survey Submission | Sprint 1 | AC-09, AC-16 | TEST-09, TEST-16 | `server/src/routes/campaigns.ts` | Implemented (Sprint 1) |
| **BR-03** | Validate rating range (1–5) & required inputs | F-02, F-03 Validation Layer | Sprint 1 | AC-05, AC-09 | TEST-05, TEST-09 | `server/src/utils/validation.ts`, `server/src/routes/campaigns.ts` | Implemented (Sprint 1) |
| **BR-04** | Enforce Creator ownership on results/mutations | F-04 Creator Results Dashboard | Sprint 1 | AC-11, AC-17, AC-22, AC-23, AC-27, AC-29 | TEST-11, TEST-17, TEST-22, TEST-23, TEST-27, TEST-29 | `server/src/routes/campaigns.ts`, `server/src/middleware/auth.ts` | Implemented (Sprint 1) / Extended (Sprints 2–3) |
| **BR-05** | Lock questions after first submission (`#45`) | F-06 Draft Campaign Editor | Sprint 2 | AC-21 | TEST-21 | `server/src/routes/campaigns.ts` (`PUT /:id`), `client/src/pages/BuilderPage.tsx` | Contracted (Sprint 2) |
| **O-2** | Align `403 FORBIDDEN_OWNER_ACCESS` on results (`#46`) | F-04 / Lab 6 Triage Alignment | Sprint 2 | AC-23 | TEST-23 | `server/src/routes/campaigns.ts` (`GET /:id/results`) | Contracted (Sprint 2) |
| **O-3** | Omit `creator.email` from `GET /api/campaigns/:id` (`#46`) | F-02 / Lab 6 Payload Minimization | Sprint 2 | AC-24 | TEST-24 | `server/src/routes/campaigns.ts` (`GET /:id`) | Contracted (Sprint 2) |
| **NFR-01** | Reject unauthenticated protected requests | F-01 Auth Middleware | Sprint 1 | AC-03, AC-19 | TEST-03, TEST-19 | `server/src/middleware/auth.ts` | Implemented (Sprint 1) |
| **NFR-02** | Bcrypt password hashing & no secrets in Git | F-01 Auth & Repo Hygiene | Sprint 1 | AC-01 | TEST-01 | `server/src/routes/auth.ts`, `server/prisma/seed.ts` | Implemented (Sprint 1) |
| **NFR-03** | Durable PostgreSQL persistence & integrity | F-02, F-03, F-04 Persistence | Sprint 1 | AC-07, AC-10, AC-18, AC-20 | TEST-07, TEST-10, TEST-18, TEST-20 | `server/prisma/schema.prisma`, `server/src/db/prisma.ts` | Implemented (Sprint 1) |
| **NFR-04** | Pastel Pink (`#fadadd`) theme & UI states | `SYS-UI` Design System | Sprint 1 | AC-12 | TEST-12 | `client/src/index.css`, `client/src/components/` | Implemented (Sprint 1) |
| **NFR-05** | Env-based config & `/api/ready` DB check | `SYS-OPS` Readiness Endpoint | Sprint 1 | AC-12 | TEST-12 | `server/src/config/index.ts`, `server/src/routes/health.ts` | Implemented (Sprint 1) |

---

## 2. Coverage Gaps & Approved Changes
- **Coverage Gaps:** All 10 Functional Requirements, 5 Business Rules, and 5 Non-Functional Requirements are mapped to a feature and target sprint. Zero requirements are orphaned.
- **Sprint 1 Scope Boundaries:** `FR-03`, `FR-07`, `FR-08`, `FR-09`, `FR-10`, and `BR-05` are intentionally scheduled for Sprints 2 and 3. In Sprint 1, newly created campaigns default to `PUBLISHED` status (with seeded `CLOSED` campaigns used to verify `BR-02` rejection behavior).
- **Approved Baseline Changes:** None (v1.0 initial baseline).