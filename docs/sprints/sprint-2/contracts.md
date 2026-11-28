# Sprint 2 Engineering Contracts
## Project: Review, Feedback, and Survey System (PastelPulse)
- **Version:** 1.0 (Pre-Implementation Contract — Deliverable 2)
- **Included Features:** `F-05`, `F-06`, `F-07`, and Lab 6 Deferred Observations (`O-2`, `O-3`)
- **Linked GitHub Issues:** `#43`, `#44`, `#45`, `#46`
- **Acceptance Criteria Range:** `AC-15` through `AC-24`
- **Verification Test Range:** `TEST-15` through `TEST-24`

---

## 0. Data Layer & Schema Note (Sprint 2)
- **No Prisma schema changes or new migrations are required** for Sprint 2.
- All Sprint 2 workflows (`DRAFT` / `PUBLISHED` / `CLOSED` lifecycle transitions, draft editing, post-submission question immutability, respondent submission history, and payload/error-code alignment) are fully supported by the existing `User`, `Campaign`, `Section`, `Question`, `ContentBlock`, `Submission`, and `Answer` models in `server/prisma/schema.prisma`.

---

## Contract 1 (Issue #43): `F-05` Publish & Close Campaign Lifecycle
- **Linked Requirements:** `FR-03`, `BR-02`, `BR-04`, `NFR-03`
- **Dependencies:** `F-01`, `F-02`, PostgreSQL `Campaign` and `Question` tables.

### Feature SDS & Workflow State Transitions
- **State Machine:**
  ```
  [DRAFT] --(PATCH /publish, >=1 question)--> [PUBLISHED] --(PATCH /close or closesAt elapsed)--> [CLOSED]
  ```
  - `DRAFT -> PUBLISHED`: Allowed only by the owning `CREATOR` when the campaign has at least 1 `Question` (or valid form item) and valid `closesAt` (if set, must be in the future).
  - `PUBLISHED -> CLOSED`: Allowed only by the owning `CREATOR` (or automatically via `closeExpiredCampaigns()` when `closesAt <= now()`).
  - Invalid transitions (e.g., publishing an already `CLOSED` campaign, closing a `DRAFT` campaign, or publishing a `DRAFT` with 0 questions) are rejected with `400 Bad Request` or `409 Conflict` (`INVALID_STATUS_TRANSITION`).

### API & UI Specification
1. **`PATCH /api/campaigns/:id/publish`** (`CREATOR` owner only)
   - Guards:
     1. Require authenticated `CREATOR` (`401` if unauthenticated, `403` if `RESPONDENT`).
     2. Fetch campaign by `:id` (`404 NOT_FOUND` if missing).
     3. Verify `campaign.creatorId === req.user.id` (else `403 Forbidden`, code `FORBIDDEN_OWNER_ACCESS` — `BR-04`).
     4. Verify `campaign.status === "DRAFT"` (else `409 Conflict`, code `INVALID_STATUS_TRANSITION`).
     5. Verify campaign has `>= 1` question (else `400 Bad Request`, code `VALIDATION_ERROR`).
   - Success (`200 OK`): Updates `status` to `"PUBLISHED"` and returns `{ "data": { "id": "uuid", "status": "PUBLISHED", ... } }`.

2. **`PATCH /api/campaigns/:id/close`** (`CREATOR` owner only)
   - Guards:
     1. Require authenticated `CREATOR` (`401` if unauthenticated, `403` if `RESPONDENT`).
     2. Fetch campaign by `:id` (`404 NOT_FOUND` if missing).
     3. Verify `campaign.creatorId === req.user.id` (else `403 Forbidden`, code `FORBIDDEN_OWNER_ACCESS` — `BR-04`).
     4. Verify `campaign.status === "PUBLISHED"` (else `409 Conflict`, code `INVALID_STATUS_TRANSITION`).
   - Success (`200 OK`): Updates `status` to `"CLOSED"` and returns `{ "data": { "id": "uuid", "status": "CLOSED", ... } }`.
   - Post-condition (`BR-02`): Any subsequent `POST /api/campaigns/:id/submissions` returns `422 Unprocessable Entity` (`CAMPAIGN_NOT_OPEN`).

3. **UI Controls (`CampaignsPage` / `BuilderPage`):**
   - `DRAFT` campaign cards display a `"Publish"` button (`#1a1a1a` / `#fadadd` primary action) alongside `"Edit Draft"`.
   - `PUBLISHED` campaign cards display a `"Close Campaign"` button (warning/secondary action) with confirmation before closing.
   - `CLOSED` campaign cards display a `"Closed"` badge (`#d97706`) and hide `"Publish"` / `"Close"` actions.

### Acceptance Criteria (`Issue #43` / `F-05`)
- **AC-15 (Publish Draft Campaign):** An owning `CREATOR` calling `PATCH /api/campaigns/:id/publish` on a `DRAFT` campaign with `>= 1` question receives HTTP `200`, the campaign transitions to `PUBLISHED`, and it becomes visible in `RESPONDENT` listings (`GET /api/campaigns`).
- **AC-16 (Close Published Campaign & Reject Late Submissions):** An owning `CREATOR` calling `PATCH /api/campaigns/:id/close` on a `PUBLISHED` campaign receives HTTP `200`, the campaign transitions to `CLOSED`, and subsequent submission attempts via `POST /api/campaigns/:id/submissions` are rejected with HTTP `422 Unprocessable Entity` (`CAMPAIGN_NOT_OPEN`).
- **AC-17 (Enforce Ownership on Lifecycle Transitions):** A non-owning `CREATOR` (`creator2`) or any `RESPONDENT` calling `PATCH /api/campaigns/:id/publish` or `PATCH /api/campaigns/:id/close` receives HTTP `403 Forbidden` (`FORBIDDEN_OWNER_ACCESS`) without mutating campaign status.

---

## Contract 2 (Issue #44): `F-07` Respondent Personal Submission History
- **Linked Requirements:** `FR-07`, `NFR-01`, `NFR-03`, `NFR-04`
- **Dependencies:** `F-01`, `F-03`, PostgreSQL `Submission`, `Answer`, `Campaign`, and `Question` tables.

### Feature SDS & API Specification
1. **`GET /api/submissions/mine`** (`RESPONDENT` only)
   - Guards:
     1. Require authenticated user (`401 UNAUTHENTICATED` if missing).
     2. Require `req.user.role === "RESPONDENT"` (else `403 Forbidden`, code `FORBIDDEN`).
   - Query: Fetch all `Submission` records where `respondentId === req.user.id`, ordered by `submittedAt` descending, including `campaign` (`id`, `title`, `description`, `status`) and `answers` joined with `question` (`id`, `prompt`, `type`, `orderIndex`).
   - Success (`200 OK`):
         {
           "data": [
             {
               "submissionId": "sub-uuid",
               "campaignId": "camp-uuid",
               "campaignTitle": "CPE 334 Course Experience Survey",
               "campaignStatus": "PUBLISHED",
               "submittedAt": "2026-11-28T10:00:00Z",
               "answers": [
                 {
                   "questionId": "q-uuid-1",
                   "questionPrompt": "Overall satisfaction",
                   "questionType": "RATING_5",
                   "ratingValue": 5,
                   "textValue": null
                 },
                 {
                   "questionId": "q-uuid-2",
                   "questionPrompt": "What can we improve?",
                   "questionType": "TEXT",
                   "ratingValue": null,
                   "textValue": "Very clear instructions!"
                 }
               ]
             }
           ]
         }

2. **UI View (`CampaignsPage` — `"My Submissions"` Tab):**
   - Authenticated `RESPONDENT` users see a `"My Submissions"` tab alongside `"All Open Surveys"` on `/campaigns` (using `#ffffff` card surfaces and `#fadadd` active tab highlight).
   - Displays each submitted campaign's title, submission timestamp, and read-only ratings/text answers.
   - Empty state: `"You have not submitted any feedback yet."`

### Acceptance Criteria (`Issue #44` / `F-07`)
- **AC-18 (Retrieve Persisted Personal Submission History):** An authenticated `RESPONDENT` calling `GET /api/submissions/mine` (and viewing the `"My Submissions"` tab) receives HTTP `200` with all of their persisted submissions, including campaign metadata, `submittedAt` timestamp, numeric ratings, and text answers.
- **AC-19 (Strict Respondent Isolation):** `GET /api/submissions/mine` strictly filters by `respondentId === req.user.id`; `respondent1` never receives submissions belonging to `respondent2`, and unauthenticated requests return `401 Unauthorized`.

---

## Contract 3 (Issue #45): `F-06` Edit Draft Campaign & Post-Submission Question Immutability
- **Linked Requirements:** `FR-08`, `BR-04`, `BR-05`, `NFR-03`
- **Dependencies:** `F-02`, `F-03`, `F-05`, PostgreSQL `Campaign`, `Question`, and `Submission` tables.

### Feature SDS & Domain Rule Specification
1. **`PUT /api/campaigns/:id`** (`CREATOR` owner only)
   - Guards & Execution Order:
     1. Require authenticated `CREATOR` (`401` if unauthenticated, `403` if `RESPONDENT`).
     2. Validate request body with `campaignSchema` (`400 Bad Request` on invalid title, empty questions, or invalid deadline).
     3. Fetch campaign by `:id` including `_count.submissions` (`404 NOT_FOUND` if missing).
     4. Verify `campaign.creatorId === req.user.id` (else `403 Forbidden`, code `FORBIDDEN_OWNER_ACCESS` — `BR-04`).
     5. Enforce `BR-05` & Draft-only editing: If `campaign.status !== "DRAFT"` OR `submissionCount > 0`, reject with `409 Conflict` and error code `CAMPAIGN_NOT_EDITABLE` (`"Only DRAFT campaigns with zero submissions can be edited."`).
     6. Update `title`, `description`, `closesAt`, and replace `sections`/`questions`/`contentBlocks` atomically inside a Prisma `$transaction`.
   - Success (`200 OK`): Returns `{ "data": { "id": "uuid", "status": "DRAFT", ... } }`.

2. **UI Controls (`BuilderPage`):**
   - `DRAFT` campaigns open in editable mode where the Creator can modify `title`, `description`, `closesAt`, and add/remove/reorder questions and click `"Save Draft"`.
   - Once a campaign is `PUBLISHED` or `CLOSED` (or has `>= 1` submission), edit controls for questions are locked/disabled with a clear notice (`BR-05`).

### Acceptance Criteria (`Issue #45` / `F-06`)
- **AC-20 (Edit Draft Campaign):** An owning `CREATOR` sending a valid `PUT /api/campaigns/:id` for a `DRAFT` campaign with zero submissions receives HTTP `200`, and updated `title`, `description`, `closesAt`, and `questions` persist in PostgreSQL.
- **AC-21 (Enforce Post-Submission & Non-Draft Question Immutability — `BR-05`):** Calling `PUT /api/campaigns/:id` on a campaign whose `status !== "DRAFT"` or that has `>= 1` recorded submission is rejected with HTTP `409 Conflict` (`CAMPAIGN_NOT_EDITABLE`) and leaves existing questions and answers untouched.
- **AC-22 (Enforce Ownership on Draft Edits):** A non-owning `CREATOR` (`creator2`) or any `RESPONDENT` calling `PUT /api/campaigns/:id` receives HTTP `403 Forbidden` (`FORBIDDEN_OWNER_ACCESS`).

---

## Contract 4 (Issue #46): Lab 6 Deferred Minor Limitations (`O-2` & `O-3`)
- **Linked Requirements:** `BR-04`, `NFR-01`, Lab 6 UAT Observations `O-2` and `O-3`
- **Dependencies:** `F-01`, `F-02`, `F-04`.

### API & Security Alignment Specification
1. **Observation `O-2` — Consistent `FORBIDDEN_OWNER_ACCESS` Error Code on `GET /api/campaigns/:id/results`:**
   - Previously, `requireRole([UserRole.CREATOR])` returned `{ "error": { "code": "FORBIDDEN", ... } }` when a `RESPONDENT` called `GET /api/campaigns/:id/results`, whereas non-owning `CREATOR` received `FORBIDDEN_OWNER_ACCESS`.
   - **Contract:** Both `RESPONDENT` users and non-owning `CREATOR` users calling `GET /api/campaigns/:id/results` MUST receive HTTP `403 Forbidden` with `{ "error": { "code": "FORBIDDEN_OWNER_ACCESS", "message": "..." } }` and zero private submission records.
2. **Observation `O-3` — Payload Minimization on `GET /api/campaigns/:id`:**
   - Previously, `GET /api/campaigns/:id` included `creator: { id, fullName, email }` in the campaign detail payload visible to respondents.
   - **Contract:** `GET /api/campaigns/:id` MUST omit `creator.email` from the respondent-facing payload (returning only `{ id, fullName }` or omitting `email` from the `creator` select projection).

### Acceptance Criteria (`Issue #46` / `O-2`, `O-3`)
- **AC-23 (Aligned `403 FORBIDDEN_OWNER_ACCESS` on Results Endpoint — `O-2`):** Any non-owner (`RESPONDENT` or non-owning `CREATOR`) calling `GET /api/campaigns/:id/results` receives HTTP `403 Forbidden` with `error.code === "FORBIDDEN_OWNER_ACCESS"`.
- **AC-24 (Omit `creator.email` from Respondent Campaign Detail — `O-3`):** Calling `GET /api/campaigns/:id` as an authenticated `RESPONDENT` returns HTTP `200` with campaign details and questions, and `data.creator.email` is `undefined` / omitted from the JSON response.

---

## Software Test Specification (STS) — Sprint 2 (`TEST-15` to `TEST-24`)

| Test ID | Linked AC | Test Level | Preconditions & Input | Action | Expected Result |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TEST-15** | AC-15 | API / DB Integration | `creator1` owns a `DRAFT` campaign `:id` with `>= 1` question. | Send `PATCH /api/campaigns/:id/publish` as `creator1`, then `GET /api/campaigns` as `respondent1`. | `PATCH` returns `200` with `status: "PUBLISHED"`; campaign appears in `respondent1`'s `GET /api/campaigns` list. |
| **TEST-16** | AC-16 | API / DB Integration | `creator1` owns a `PUBLISHED` campaign `:id`. | Send `PATCH /api/campaigns/:id/close` as `creator1`, then `POST /api/campaigns/:id/submissions` as `respondent1`. | `PATCH` returns `200` with `status: "CLOSED"`; subsequent submission is rejected with `422` (`CAMPAIGN_NOT_OPEN`). |
| **TEST-17** | AC-17 | API Integration | `creator1` owns campaign `:id`; `creator2` and `respondent1` are authenticated. | Send `PATCH /api/campaigns/:id/publish` and `PATCH /api/campaigns/:id/close` as `creator2` and `respondent1`. | All unauthorized calls return `403 Forbidden` (`FORBIDDEN_OWNER_ACCESS`); campaign status in DB is unchanged. |
| **TEST-18** | AC-18 | API / DB Integration | `respondent1` has submitted ratings and text answers to campaign `:id`. | Send `GET /api/submissions/mine` authenticated as `respondent1`. | Returns `200 OK` containing `submissionId`, `campaignTitle`, `submittedAt`, and all persisted `ratingValue`/`textValue` answers. |
| **TEST-19** | AC-19 | API / DB Integration | Both `respondent1` and `respondent2` have submitted responses. | Send `GET /api/submissions/mine` as `respondent1` and unauthenticated. | `respondent1` receives only their own submissions (`respondent2`'s records excluded); unauthenticated returns `401`. |
| **TEST-20** | AC-20 | API / DB Integration | `creator1` owns a `DRAFT` campaign `:id` with 0 submissions. | Send `PUT /api/campaigns/:id` with updated `title`, `description`, `closesAt`, and `questions`. | Returns `200 OK`; PostgreSQL reflects updated metadata and questions. |
| **TEST-21** | AC-21 | Unit + API / DB Integration | Campaign `:id` is `PUBLISHED` (or `DRAFT` with `>= 1` submission). | Send `PUT /api/campaigns/:id` as `creator1` attempting to modify questions. | Rejected with `409 Conflict` (`CAMPAIGN_NOT_EDITABLE`); existing questions and answers remain intact. |
| **TEST-22** | AC-22 | API Integration | `creator1` owns `DRAFT` campaign `:id`. | Send `PUT /api/campaigns/:id` as `creator2` and as `respondent1`. | Rejected with `403 Forbidden` (`FORBIDDEN_OWNER_ACCESS`). |
| **TEST-23** | AC-23 | API Integration | `creator1` owns campaign `:id`. | Send `GET /api/campaigns/:id/results` as `respondent1` and as `creator2`. | Both return `403 Forbidden` with `error.code === "FORBIDDEN_OWNER_ACCESS"` and zero submission data. |
| **TEST-24** | AC-24 | API Integration | `PUBLISHED` campaign `:id` owned by `creator1` (`email` set in DB). | Send `GET /api/campaigns/:id` as `respondent1`. | Returns `200 OK`; `data.creator` does not contain `email` (`data.creator?.email === undefined`). |

---

## Sprint 2 Definition of Done (DoD)
1. **Contracts Reviewed First:** `docs/sprints/sprint-2/contracts.md` is reviewed and committed before Sprint 2 implementation begins.
2. **Lifecycle & Immutability Enforced:** `DRAFT -> PUBLISHED -> CLOSED` transitions (`FR-03`), draft editing (`FR-08`), and post-submission question lock (`BR-05`) are enforced on the backend API and reflected in UI controls.
3. **Respondent History & Privacy:** `GET /api/submissions/mine` (`FR-07`) returns strictly isolated respondent history, and `O-2`/`O-3` (`FORBIDDEN_OWNER_ACCESS` alignment and `creator.email` omission) are resolved.
4. **Automated Verification:** All Sprint 1 regression tests (`TEST-01`–`TEST-12`) and Sprint 2 tests (`TEST-15`–`TEST-24`) pass in CI/local Vitest runs without skipped assertions.
5. **No Unintended Schema Drift:** Zero Prisma migrations added for Sprint 2; all changes are verified against the existing schema.
