# Sprint 3 Engineering Contracts
## Project: Review, Feedback, and Survey System (PastelPulse)
- **Version:** 1.0 (Pre-Implementation Contract — Deliverable 2 & Final Release Baseline)
- **Included Features:** `F-08` (Results Filtering & Search + CSV Export)
- **Linked GitHub Issues:** `#47`, `#48`
- **Acceptance Criteria Range:** `AC-25` through `AC-29`
- **Verification Test Range:** `TEST-25` through `TEST-29`

---

## Contract 1 (Issue #47): `FR-09` Filter & Search Campaign Feedback Results
- **Implementation Status:** `IN_PROGRESS / IMPLEMENTING IN DELIVERABLE 2`
- **Linked Requirements:** `FR-09`, `BR-04`, `NFR-01`, `NFR-04`
- **Dependencies:** `F-04` (`GET /api/campaigns/:id/results`), `O-2` (`FORBIDDEN_OWNER_ACCESS` alignment).

### Feature SDS & API Specification
1. **`GET /api/campaigns/:id/results?rating=<1..5>&q=<keyword>`** (`CREATOR` owner only)
   - Guards:
     1. Require authenticated user (`401 UNAUTHENTICATED` if missing).
     2. Fetch campaign by `:id` (`404 NOT_FOUND` if missing).
     3. Verify `req.user.role === "CREATOR"` AND `campaign.creatorId === req.user.id` (else `403 Forbidden`, code `FORBIDDEN_OWNER_ACCESS` — `BR-04`).
     4. Validate query parameters with Zod:
        - `rating` (optional): If provided, must parse as an integer `1 <= rating <= 5` (else `400 Bad Request`, code `VALIDATION_ERROR`).
        - `q` (optional): Trimmed string keyword (empty string treated as omitted).
   - Filtering Semantics:
     - When `rating` is provided: Include only submissions that contain at least one numeric rating answer (`RATING_5`, `RATING`, `LINEAR_SCALE`) whose `ratingValue === rating`.
     - When `q` is provided: Include only submissions that contain at least one `textValue` (case-insensitive substring match) OR `respondentName` matching `q`.
     - When both `rating` and `q` are provided: Apply logical `AND` (submission must satisfy both conditions).
   - Success (`200 OK`):
     - Returns the standard results envelope with `summary.totalSubmissions` (overall or total count), `summary.filteredCount` (number of matching submissions returned), `summary.averageRating`, and the filtered `submissions` array.

2. **UI Filter Bar Design (`ResultsPage`):**
   - Positioned above the itemized feedback list on `#ffffff` card surface with `#e5d0d3` border:
     - **Star Rating Filter:** Dropdown or pill selector (`All Ratings`, `5 ★`, `4 ★`, `3 ★`, `2 ★`, `1 ★`) highlighted with `#fadadd` when active.
     - **Keyword Search Input:** Text input (`placeholder="Search feedback comments..."`) that triggers filtered `GET /api/campaigns/:id/results?rating=...&q=...` queries.
     - **Clear Filters Button:** Resets `rating` and `q` to empty.
     - **Empty Filtered State:** Clear message `"No submissions match the selected filters."` with a `"Clear Filters"` action.

### Acceptance Criteria (`Issue #47` / `FR-09`)
- **AC-25 (Filter & Search Campaign Results):** An owning `CREATOR` calling `GET /api/campaigns/:id/results` with `rating=1..5` and/or `q=<keyword>` (case-insensitive) receives HTTP `200` with only matching submissions and an accurate filtered count.
- **AC-26 (Reject Invalid Filter Query Parameters):** Calling `GET /api/campaigns/:id/results?rating=0` or `?rating=6` (or non-integer `rating=abc`) returns HTTP `400 Bad Request` (`VALIDATION_ERROR`).
- **AC-27 (Enforce Ownership on Filtered Results):** A non-owning `CREATOR` (`creator2`) or any `RESPONDENT` calling `GET /api/campaigns/:id/results` with filter parameters receives HTTP `403 Forbidden` (`FORBIDDEN_OWNER_ACCESS`).

---

## Contract 2 (Issue #48): `FR-10` Export Campaign Summary CSV
- **Implementation Status:** `PLANNED FOR FINAL DELIVERY DEC 13`
- **Linked Requirements:** `FR-10`, `BR-04`, `NFR-01`
- **Dependencies:** `F-04`, `F-08` (`FR-09` optional filter parity).

### Feature SDS & API / UI Specification
1. **`GET /api/campaigns/:id/export`** (`CREATOR` owner only)
   - Guards:
     1. Require authenticated user (`401 UNAUTHENTICATED` if missing).
     2. Fetch campaign by `:id` (`404 NOT_FOUND` if missing).
     3. Verify `req.user.role === "CREATOR"` AND `campaign.creatorId === req.user.id` (else `403 Forbidden`, code `FORBIDDEN_OWNER_ACCESS` — `BR-04`).
   - Response Headers & Body (`200 OK`):
     - `Content-Type: text/csv; charset=utf-8`
     - `Content-Disposition: attachment; filename="campaign-<id>-results.csv"`
     - Columns: `Submission ID`, `Respondent Name`, `Submitted At`, followed by one column per ordered question prompt.
     - **CSV Injection Sanitization:** Any cell value starting with `=`, `+`, `-`, or `@` is prefixed with a single quote (`'`) and properly RFC-4180 quoted.
2. **UI Control (`ResultsPage`):**
   - `"Export CSV"` button (`#1a1a1a` / `#fadadd` action) in the `ResultsPage` header triggers download from `/api/campaigns/:id/export`.

### Acceptance Criteria (`Issue #48` / `FR-10`)
- **AC-28 (Export Owned Campaign Results as CSV):** An owning `CREATOR` calling `GET /api/campaigns/:id/export` receives HTTP `200` with `Content-Type: text/csv`, `Content-Disposition: attachment`, and sanitized CSV rows matching all persisted submissions.
- **AC-29 (Enforce Ownership on CSV Export):** A non-owning `CREATOR` (`creator2`) or any `RESPONDENT` calling `GET /api/campaigns/:id/export` receives HTTP `403 Forbidden` (`FORBIDDEN_OWNER_ACCESS`) with zero exported data.

---

## Software Test Specification (STS) — Sprint 3 (`TEST-25` to `TEST-29`)

| Test ID | Linked AC | Test Level | Preconditions & Input | Action | Expected Result |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TEST-25** | AC-25 | API / DB Integration | `creator1` owns campaign `:id` with submissions rated `5` (`"Great lab"`) and `2` (`"Too fast"`). | Send `GET /api/campaigns/:id/results?rating=5`, `?q=GREAT`, and `?rating=2&q=fast` as `creator1`. | Each query returns `200 OK` with only the matching submission(s) and accurate filtered count. |
| **TEST-26** | AC-26 | API Integration | `creator1` owns campaign `:id`. | Send `GET /api/campaigns/:id/results?rating=0` and `?rating=6` as `creator1`. | Both requests return `400 Bad Request` (`VALIDATION_ERROR`). |
| **TEST-27** | AC-27 | API Integration | `creator1` owns campaign `:id`. | Send `GET /api/campaigns/:id/results?rating=5` as `creator2` and as `respondent1`. | Both requests return `403 Forbidden` (`FORBIDDEN_OWNER_ACCESS`). |
| **TEST-28** | AC-28 | API / DB Integration | `creator1` owns campaign `:id` with persisted submissions (including formula-prefixed text like `=SUM(A1)`). | Send `GET /api/campaigns/:id/export` as `creator1`. | Returns `200 OK`, `Content-Type: text/csv`, `Content-Disposition: attachment`, and sanitized CSV content. |
| **TEST-29** | AC-29 | API Integration | `creator1` owns campaign `:id`. | Send `GET /api/campaigns/:id/export` as `creator2` and as `respondent1`. | Both requests return `403 Forbidden` (`FORBIDDEN_OWNER_ACCESS`). |

---

## Sprint 3 Definition of Done (DoD)
1. **Deliverable 2 Scope (`Issue #47` / `FR-09`):** Filter & search backend query handling, Zod validation, UI filter bar on `ResultsPage`, and automated tests `TEST-25`–`TEST-27` are implemented and passing.
2. **Final Delivery Scope (`Issue #48` / `FR-10`):** CSV export endpoint (`GET /api/campaigns/:id/export`), CSV formula-injection sanitization, UI export button, and automated tests `TEST-28`–`TEST-29` are implemented and passing by Final Delivery (Dec 13).
3. **Zero Regressions:** All Sprint 1 (`TEST-01`–`TEST-12`) and Sprint 2 (`TEST-15`–`TEST-24`) tests continue to pass.
