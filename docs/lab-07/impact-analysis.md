# Lab 7 Impact Analysis — Response Revision

## Scope and baseline

This analysis covers the implemented FR-11 / BR-06 change to the existing Sprint 1
F-03 submission behavior. It changes what a second valid respondent submission
does while a campaign remains open. It preserves one submission row per
respondent/campaign and does not create a response-history subsystem.

**Implementation status:** Implemented in PR #38. Current test results and
environment limitations are recorded in the
[regression report](./evidence/regression-report.md) and
[UI report](./evidence/ui-regression-report.md).

**Accepted Sprint 1 baseline:** `bb3262914ad77f4692d21444dd5269efad368d89`
(PR #5 merge to `main`), containing Sprint 1 implementation
`64f3591aceed509714bcaf6df6dcf6e2e93daaa1`. The baseline requirements were
committed at `6de1b60`. No Sprint 1 tag exists.

**Actual pre-change tree:** `2e4dd235aa152e68d584d23018f3fb037efa5930`
(`HEAD`) immediately before this documentation change. PR #31 since
`d6b2fbb` did not alter the submission route, Prisma schema, or submission
tests.

## Impact by area

| Area | Impact |
|---|---|
| **Frontend / UI** | `RespondPage.tsx` uses `mySubmission` to prepopulate the editable form for open campaigns, reports update success, and keeps closed/expired submissions read-only. `FormRenderer.tsx` initializes answer state from saved answers. Focused UI cases are in `e2e/lab7-respond-revision.spec.ts`. |
| **Backend / API** | `POST /api/campaigns/:id/submissions` creates a first submission (`201`) or transactionally replaces answer rows for a later valid submission (`200`, same ID, `updated: true`). Authentication, campaign-open checks, and payload validation precede mutation; API tests assert rejected updates do not partially replace saved answers. |
| **Business logic** | The route implements create-or-revise behavior and reuses BR-02 campaign-open and BR-03 answer validation, including campaign question membership and conditional-section validation. |
| **Database and persistence** | `@@unique([campaignId, respondentId])` remains; the route updates the existing `Submission`, replaces its `Answer` rows, and sets `submittedAt` in a transaction. The schema is unchanged. Current PostgreSQL integration-test rerun is blocked because no database is listening at `localhost:5433`; see evidence before relying on prior successful runs. |
| **Authentication** | No authentication mechanism change. Missing/invalid session remains `401`; identity comes from the authenticated request, not a respondent ID supplied in the body. |
| **Authorization and ownership** | Only `RESPONDENT` may submit or revise. A creator still receives `403` on this endpoint. A respondent can only revise their own row because lookup/update is keyed by the authenticated user and campaign. Creator results remain restricted by existing BR-04 ownership guard. |
| **Historical data** | Existing rows and answers are not migrated. A successful future revision overwrites that respondent's prior answer set and `submittedAt`; no prior version/audit trail is retained. The creator results view consequently reports the latest answers while counting one response. This intentional loss of the previous answer version is called out in the contract. |
| **Database migration** | Not applicable: the existing schema has a unique compound key and cascading `Answer` relation suitable for in-place replacement. No new persistence field or table was added. |
| **Dependencies and callers** | The respondent form calls the existing POST route. `GET /api/campaigns/:id` returns `hasSubmitted` and `mySubmission`, which seed the editable form. The creator results endpoint reads the latest persisted answers. No route or external service was added. |
| **Regression behavior** | First submissions still return `201`; one row per respondent/campaign remains; invalid answers stay `400`; `DRAFT`, `CLOSED`, and expired campaigns remain `422`; authentication and role guards remain; respondent isolation and creator ownership remain; result counts remain one per respondent/campaign. |

## Traceability

| Requirement ID | Feature | SRS | SDS | AC | STS / Test ID | Code Module | Impact |
|---|---|---|---|---|---|---|---|
| FR-05 (baseline) | F-03 | Existing FR-05 | System SDS §1.2, §4.2 | AC-07 | TEST-07 | `server/src/routes/campaigns.ts`; `client/src/pages/RespondPage.tsx` | First valid submission remains create-and-persist (`201`). |
| BR-01 (baseline invariant) | F-03 | BR-01; original wording preserved in SRS §8 | System SDS §2.2 | AC-08 (historical) | TEST-08 (historical) | `server/prisma/schema.prisma`; `server/src/routes/campaigns.ts` | The old rejection outcome is replaced; unique one-row invariant is retained. |
| BR-02 | F-03 | BR-02 | System SDS §4.2, §4.4 | AC-09, AC-14 | TEST-09, TEST-14 | `server/src/routes/campaigns.ts` | Existing published/open requirement still gates first submissions and revisions. |
| BR-03 | F-03 | BR-03 | System SDS §1.2, §4.4 | AC-14 | TEST-14 | `server/src/utils/validation.ts`; `server/src/routes/campaigns.ts` | Existing validation applies before either create or replacement. |
| FR-11 (Lab 7 amendment) | F-03 | New FR-11 | System SDS §3.2, §4.4 | AC-13, AC-14 | TEST-13, TEST-14; TEST-UI-01, TEST-UI-02 | `client/src/pages/RespondPage.tsx`; `client/src/components/FormRenderer.tsx`; `server/src/routes/campaigns.ts` | Enables editing and replacing own saved answers while open. |
| BR-06 (Lab 7 amendment) | F-03 | New BR-06 | System SDS §1.2, §2.2, §4.4 | AC-13, AC-14 | TEST-13, TEST-14; TEST-UI-01, TEST-UI-02 | `server/src/routes/campaigns.ts`; `server/prisma/schema.prisma` (existing constraint retained) | Requires atomic answer replacement, stable submission ID, latest timestamp, and no extra row. |
| NFR-03 | F-03 / persistence | Existing NFR-03 | System SDS §1.2, §2.2 | AC-13, AC-14 | TEST-13, TEST-14 | Prisma transaction in `server/src/routes/campaigns.ts` | Confirms update durability and no partial answer replacement. |
| BR-04 (no change) | F-04 | Existing BR-04 | System SDS §1.2, §4.2 | AC-11 | TEST-11 | Results route in `server/src/routes/campaigns.ts` | Not applicable to revising a respondent's own response; result ownership guard remains unchanged and is regression-tested. |

## Regression risks and controls

1. **Old answers remain after revision.** TEST-13 compares the complete
   persisted answer set with the replacement payload; the latest local rerun
   needs PostgreSQL and is currently blocked by its absence.
2. **Partial data after validation or transaction failure.** TEST-14 compares
   saved answers and timestamp before and after a rejected update; the route
   uses one transaction.
3. **Duplicate rows under concurrent first requests.** The database unique
   constraint remains. A concurrent submission race is not separately covered
   by the current UI tests.
4. **Updates after deadline or closure.** The BR-02 guard and a closed-campaign
   UI test remain in place; backend persistence behavior requires the
   unavailable database for current rerun.
5. **Incorrect identity/ownership.** The respondent ID is not accepted from
   request payload; role middleware and results-owner checks are preserved.
6. **Changed analytics.** Creator results continue to use the latest saved
   answers and one submission record; current database verification is blocked.
7. **UI form state mismatch.** TEST-UI-01 and TEST-UI-02 cover answer hydration,
   edit payload, and update success; TEST-UI-03 covers the closed read-only
   state. Results of the current UI run are in the UI evidence report.

## Second-member review checklist

Reviewer: **Khanatip112** (GitHub ID `121042521`), distinct from PR author
`JKNIGHTSX` (GitHub ID `179080988`)
Review status: **Approved in PR #37** on commit
`bbf59890b5e6fcd85b062453f9dae4ae505a6ad2`, before implementation. The PR
diff includes the maintenance-change, impact-analysis, and engineering-contract
documents.

- [ ] Confirm the old and new behavior match the accepted Sprint 1 evidence.
- [ ] Confirm impact analysis covers frontend, API, business logic, persistence,
      authentication, authorization, historical data, migration, dependencies,
      and regression behavior.
- [ ] Review AC-13/AC-14 for measurable boundary and invalid-input behavior.
- [ ] Confirm TEST-13/TEST-14 can verify the response and persisted state.
- [ ] Identify any additional race, privacy, or regression risk.
- [ ] Record reviewer name, date, and actual comments below; do not mark
      approved without the reviewer's explicit decision.

### Actual review feedback

Formal review: **APPROVED**. Actual reviewer text: “Everything look goog JK u
can merge.” The reviewer also left no inline review threads. This is the full
feedback available; no detailed checklist-specific comments are attributed to
the reviewer. A separate PR comment by the author said “Thank na kub na.” No
additional reviewer feedback is recorded.
