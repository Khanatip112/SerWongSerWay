# Lab 7 Impact Analysis — Response Revision

## Scope and baseline

This analysis covers the approved FR-11 / BR-06 amendment to the existing Sprint 1
F-03 submission behavior. It changes what a second valid respondent submission
does while a campaign remains open. It preserves one submission row per
respondent/campaign and does not create a response-history subsystem.

**Accepted Sprint 1 baseline:** `bb3262914ad77f4692d21444dd5269efad368d89`
(PR #5 merge to `main`), containing Sprint 1 implementation
`64f3591aceed509714bcaf6df6dcf6e2e93daaa1`. The baseline requirements were
committed at `6de1b60f560c82e5c89648af933da11ebd7c4a30`. No Sprint 1 tag
exists.

**Actual pre-amendment tree:** `2e4dd235aa152e68d584d23018f3fb037efa5930`,
the parent of proposal commit `bbf59890b5e6fcd85b062453f9dae4ae505a6ad2`.
This is the code state before the maintenance proposal, not the current
checkout's `HEAD`. The requirement history is evidenced by baseline
specification commit `6de1b60`, Sprint 1 test commit `903d3fa`, and
implementation commit `64f3591`; the implementation was included in the
accepted Sprint 1 merge `bb326291`. Intervening integration/maintenance
history includes PRs #26 and #27, a `main` sync, and PR #31. The route and
schema at the pre-amendment tree still enforce duplicate rejection and TEST-08
still verifies it; those intervening changes did not introduce revision
behavior.

**Amendment status:** PR #52 contains the second-member approval and the
approved documentation baseline. FR-11 / BR-06 is implemented on
`feature/lab7-tdd`; actual RED, GREEN, regression, and build results are in
[evidence/](./evidence/).

## Old-to-new behavior

| Case | Accepted Sprint 1 behavior | Approved FR-11 / BR-06 behavior |
|---|---|---|
| First valid submission | Create one `Submission` and its answers; return `201 Created`. | Unchanged: create one row and return `201 Created`. |
| Repeat valid submission while campaign is open | Return `409 DUPLICATE_SUBMISSION`; leave the original row and answers unchanged. | Validate the replacement, update the existing row and replace its answers atomically; preserve its ID, update `submittedAt`, return `200 OK` with `updated: true`. |
| Invalid answers, closed/expired campaign, or unauthorized request | Reject under the existing validation, open-campaign, and auth rules. | Same rejection rules and statuses; a rejected revision must not mutate the existing response. |
| Response count and answer history | At most one response row; no revision history. | Still at most one response row; latest answers replace the saved set and previous answer versions are not retained. |

## Maintenance Change Impact Matrix (MCIM)

The AC and TEST entries below are contract mappings. “No migration” is an
explicit design assessment: the existing compound unique constraint and
submission-answer relation support the approved behavior without a schema
change. Test execution is reported separately in [evidence/](./evidence/).

**Dependencies and callers:** `GET /api/campaigns/:id` already returns
`hasSubmitted` and `mySubmission`; `RespondPage` can use that payload to
hydrate `FormRenderer`. The existing `POST /api/campaigns/:id/submissions`
remains the only write endpoint, and the creator results handler reads the
same submission/answer rows. Submission business logic currently lives in the
route handler; no separate submission service or new subsystem is identified.

| Requirement ID | Feature | Affected specification sections | Acceptance criteria / STS IDs | Code modules | UI / API effects | Authorization and ownership | Persistence, history, and migration | Regression risks / preserved behavior |
|---|---|---|---|---|---|---|---|---|
| **FR-05 (Sprint 1 baseline)** | F-03 submission | SRS §4 FR-05; system SDS §§1.2, 4.2, 4.4; Sprint 1 contract | AC-07 / TEST-07 | `server/src/routes/campaigns.ts`; `client/src/pages/RespondPage.tsx`; `server/prisma/schema.prisma`; `e2e/sprint1.spec.ts` | First valid POST remains `201 Created`; UI's first-submit flow is unchanged. | Existing `requireAuth` and respondent-role guard remain; respondent identity is taken from the session. | Creates one submission and its answers transactionally. Existing data is untouched. No migration: this is the current schema path. | A revision change must not break first submission. Preserve payload validation, ID association, and existing first-submit success. |
| **BR-01 (Sprint 1 baseline)** | F-03 / one response per respondent | SRS §5 BR-01 and §8 requirement history; system SDS §2.2; Sprint 1 contracts and STS | AC-08 / TEST-08 (historical baseline) | `server/src/routes/campaigns.ts`; `server/prisma/schema.prisma`; `server/src/test/sprint1.test.ts`; `e2e/sprint1.spec.ts` | At the accepted baseline, a repeat was `409 DUPLICATE_SUBMISSION` and prior answers were read-only. Approved BR-06 changes only the repeated-request outcome for valid open-campaign revisions; current UI allows editing while open. | Existing session identity prevents a caller from naming another respondent; role guard remains. | `@@unique([campaignId, respondentId])` enforces the one-row invariant. Historical rows are not migrated. No migration: constraint remains. | Preserve the baseline behavior in requirement history. TEST-08 now checks the unchanged one-row invariant under the amendment; TEST-13/14 verify revision and rejection behavior. |
| **BR-02 (preserved)** | F-03 campaign eligibility | SRS §5 BR-02; system SDS §§1.2, 4.2, 4.4; Sprint 1 STS | AC-09, AC-14 / TEST-09, TEST-14 | `server/src/routes/campaigns.ts`; `client/src/pages/RespondPage.tsx` | Only `PUBLISHED` campaigns before `closesAt` accept submissions or revisions; closed, draft, or expired requests return `422 CAMPAIGN_NOT_OPEN`. UI must not expose an editable revision state when the campaign is not open. | Applies after authenticated respondent-role check; creator ownership policy is unchanged. | Rejection must occur before mutation and preserve saved answers, ID, count, and timestamp. No migration: campaign fields already encode status/deadline. | Boundary at `closesAt` and closed status are regression risks. Preserve existing deadline semantics and first-submission rejection. |
| **BR-03 (preserved)** | F-03 answer validation | SRS §5 BR-03; system SDS §§1.2, 4.4; Sprint 1 STS | AC-14 / TEST-14 | `server/src/routes/campaigns.ts`; `server/src/utils/validation.ts` | Validate request shape, question membership, required answers, answer types, and rating bounds before create or replacement; invalid payload returns `400`. UI validation remains feedback only, not a security boundary. | Validation does not change role or ownership rules; server validates the authenticated respondent's request. | Validate the complete replacement before mutation; invalid input leaves previous answers and `submittedAt` unchanged. No migration: validation uses existing question and answer fields. | Avoid partial answer replacement, stale answers, or accepting answers for another campaign. Preserve all existing validation and conditional-section behavior. |
| **FR-11 (approved)** | F-03 respondent revision | SRS §3.1, §4 FR-11, §8; system SDS §§3.2, 4.4; Lab 7 engineering contract | AC-13, AC-14, AC-15 / TEST-13, TEST-14, TEST-15 | `client/src/pages/RespondPage.tsx`; `client/src/components/FormRenderer.tsx`; `server/src/routes/campaigns.ts`; `server/src/test/formFeatures.test.ts` (existing detail payload) | On open campaigns, hydrate editable controls from `mySubmission`; use the existing POST route; show update-success feedback after `200`. Preserve the existing read-only/restriction state when revisions are not permitted. | Revision is only for the authenticated `RESPONDENT`'s own response; caller cannot submit a respondent ID. Creator remains denied by the route role guard. | Replace the answer set on the same row; previous answer versions are intentionally not retained. No migration: existing `mySubmission` response supplies the answers. | Risk of missing/incorrect form hydration, stale values, or enabling edits after closure. Preserve campaign access restrictions and first-submit UX. |
| **BR-06 (approved)** | F-03 in-place answer replacement | SRS §5 BR-06, §8; system SDS §§1.2, 2.2, 4.4; Lab 7 engineering contract | AC-13, AC-14, AC-15 / TEST-13, TEST-14, TEST-15 | `server/src/routes/campaigns.ts`; `server/prisma/schema.prisma` (existing constraint/relation); `server/src/utils/validation.ts` | Existing endpoint branches between create (`201`) and valid revision (`200`, `updated: true`); revision returns the same submission ID and latest timestamp. | Lookup/update keyed by campaign plus authenticated respondent ID. Do not trust a body-supplied identity. | Delete/replace answers and update `submittedAt` in one transaction, retaining the submission ID and one row. No migration: reuse `@@unique([campaignId, respondentId])` and existing answer relation. Revision history/audit storage is out of scope. | Failed validation/transaction must leave old data intact. Concurrent first creates remain protected by uniqueness; concurrent revisions must not produce mixed answers. Preserve data integrity and duplicate-count invariant. |
| **BR-04 (unchanged)** | F-04 creator results ownership | SRS §5 BR-04; system SDS §§1.2, 4.2; Sprint 1 STS | AC-11 / TEST-11 | Results handler in `server/src/routes/campaigns.ts`; `server/src/test/sprint1.test.ts` | No UI/API change to creator results; results display the latest answer set after a successful revision. | Campaign-owner check remains mandatory; a revision must not relax creator results access. A respondent cannot access another respondent's private creator-only results. | Results continue to count one submission per respondent/campaign. No migration: ownership and aggregate inputs use existing rows. | Recompute displayed aggregates from the current answers while preserving cross-creator `403` behavior and one-response counts. |
| **NFR-03 (preserved)** | F-03 persistence integrity | SRS §6 NFR-03; system SDS §§1.2, 2.2; Lab 7 engineering contract | AC-13, AC-14, AC-15 / TEST-13, TEST-14, TEST-15 | Prisma transaction in `server/src/routes/campaigns.ts`; `server/prisma/schema.prisma`; `e2e/sprint1.spec.ts` | API success is returned only after the transaction succeeds; UI success feedback follows the successful response. | Transaction is scoped to the authenticated respondent's own submission. | Verify durable complete replacement, stable ID, and no partial answer set. No migration: existing foreign keys, uniqueness, and transaction facilities suffice. | A database failure must not be reported as success or partially mutate data. Preserve PostgreSQL referential integrity and the original submission on rejection. |

## Regression risks and controls

1. **Old answers remain after revision.** Require TEST-13 to compare the
   complete persisted answer set with the replacement payload, not merely
   check that the new value appears.
2. **Partial data after validation or transaction failure.** TEST-14 compares
   saved answers and timestamp before and after a rejected update; implementation
   must use one transaction.
3. **Duplicate rows under concurrent first requests.** Retain the database
   unique constraint; verify a concurrency case if the implementation uses
   separate read-then-create logic.
4. **Updates after deadline or closure.** Reuse the existing BR-02 guard and
   verify rejected revisions leave the stored response unchanged.
5. **Incorrect identity/ownership.** Do not accept `respondentId` from request
   payload. Preserve role middleware and results-owner checks.
6. **Changed analytics.** Creator results should still count one submission and
   recompute rating averages from the latest answers.
7. **UI form state mismatch.** Load prior answers into the live form and test
   that revision does not render the read-only state while the campaign is
   open.

## Second-member review checklist

Reviewer: **Second-member reviewer recorded on PR #52.**
Review status: **Approved in PR #52 before implementation.** The local
documentation does not reproduce the reviewer's identity or detailed comments;
the PR review is the source record.

- [x] Confirm the old and new behavior match the accepted Sprint 1 evidence.
- [x] Confirm impact analysis covers frontend, API, business logic, persistence,
      authentication, authorization, historical data, migration, dependencies,
      and regression behavior.
- [x] Review AC-13/AC-14 for measurable boundary and invalid-input behavior,
      and AC-15 for respondent-facing UI behavior.
- [x] Confirm TEST-13/TEST-14 verify API and persisted state, and TEST-15
      verifies answer hydration, revision submission, and success feedback.
- [x] Identify any additional race, privacy, or regression risk.
- [x] Record reviewer name, date, and actual comments below; do not mark
      approved without the reviewer's explicit decision.

### Actual review feedback

- **Reviewer:** `@Khanatip112`
- **PR:** #52 (merged at `86ec923b07fdc8266682a9f34cf7a7cfece750c6`)
- **Approval status:** Approved in PR #52. (GitHub API `/pulls/52/reviews` lists `user: "Khanatip112"` with `submitted_at: null`; no additional inline reviewer comments are present.)
