# SerWongSerWay (PastelPulse) — Review, Feedback, and Survey System

**SerWongSerWay (PastelPulse)** is a full-stack Review, Feedback, and Survey Management System built for **CPE 334: Introduction to Software Engineering in the Age of AI Agents (Semester 1/2026)**. It enables authenticated **Creators** to author, publish, manage, and analyze surveys while allowing **Respondents** to submit and revise responses under strict business-rule and ownership-isolation guards.

- **Course:** CPE 334 Software Engineering (Semester 1/2026)
- **Team Members:**
  - `67070501008` Khanatip Nokkhunthot
  - `67070501080` Chetsada Kiatkamonwong
- **GitHub Repository:** https://github.com/Khanatip112/SerWongSerWay
- **Production Cloud Run URL:** https://serwongserway-868440106071.asia-southeast1.run.app

---

## Feature Summary (Sprints 1–3 + Lab 7)

### Creator Capabilities
- **Authentication & Role Guard (`FR-01`, `NFR-01`):** Cookie-based `HttpOnly` JWT session authentication (`CREATOR` vs `RESPONDENT`).
- **Campaign Authoring & Draft Editing (`FR-02`, `FR-08`, `BR-05`):** Create surveys with 1–5 star ratings, open-ended text, multiple-choice, grid, and multi-section routing; edit `DRAFT` campaigns (`PUT /api/campaigns/:id`) with post-submission question immutability (`409 CAMPAIGN_NOT_EDITABLE`).
- **Lifecycle Management (`FR-03`, `BR-02`):** Transition owned campaigns `DRAFT -> PUBLISHED` (`PATCH /api/campaigns/:id/publish`, requires `>= 1` question) and `PUBLISHED -> CLOSED` (`PATCH /api/campaigns/:id/close`).
- **Results Dashboard & Filtering (`FR-06`, `FR-09`, `BR-04`):** View total submissions, average star rating, and itemized responses strictly for owned campaigns (`403 FORBIDDEN_OWNER_ACCESS` for non-owners/respondents per `O-2`); filter by exact star rating (`?rating=1..5`) and case-insensitive keyword search (`?q=...`).

### Respondent Capabilities
- **Browse & Submit (`FR-04`, `FR-05`, `O-3`):** View active `PUBLISHED` surveys (with `creator.email` omitted from respondent-facing payloads per `O-3`) and submit validated responses (`BR-03`).
- **In-Place Response Revision (`FR-11`, `BR-06` — Lab 7):** Revise saved answers on an open `PUBLISHED` campaign (`200 OK` atomic in-place update preserving the one-submission-per-user invariant `BR-01`); closed campaigns remain strictly read-only (`422 CAMPAIGN_NOT_OPEN`).
- **Personal Submission History (`FR-07`):** Dedicated **"My Submissions"** tab (`GET /api/submissions/mine`) strictly isolated by `respondentId`.

---

## Architecture & Tech Stack

- **Frontend (`client/`):** React 18, TypeScript, Vite, React Router, CSS Variables (`#fadadd` Pastel Pink high-contrast theme).
- **Backend (`server/`):** Node.js 24, Express, TypeScript, Zod validation, Prisma ORM.
- **Database:** PostgreSQL 16 (`User`, `Campaign`, `Section`, `Question`, `ContentBlock`, `Submission`, `Answer`).
- **Testing:** Vitest + Supertest (backend & frontend unit/integration), Playwright (E2E), Bash/Python offline deploy script tests.
- **Infrastructure:** Docker, Docker Compose, GitHub Actions, Google Cloud Run, Cloud SQL (PostgreSQL), Artifact Registry, Secret Manager, Workload Identity Federation.

```text
├── client/                     # React 18 + TypeScript + Vite SPA
├── server/                     # Express + TypeScript + Prisma API
│   ├── prisma/                 # schema.prisma, migrations/, seed.ts
│   └── src/                    # routes/, middleware/, utils/, test/
├── deploy/                     # GCP deploy.sh, release.sh, teardown.sh, smoke_test.py, tests/
├── docs/                       # SRS, Feature Inventory, System SDS, Traceability, Sprint & Lab docs
├── .github/workflows/          # ci-docker.yml & deploy.yml
├── docker-compose.yml          # Local container orchestration
└── Dockerfile                  # Unified production container (port 3000)
```

---

## Reproducible Local Setup

### Prerequisites
- **Node.js:** v24+
- **npm:** v10+
- **Docker Desktop** (recommended for containerized PostgreSQL and full-stack run)

### Option A: Docker Compose (Recommended)
1. **Clone and enter the repository:**
   ```bash
   git clone https://github.com/Khanatip112/SerWongSerWay.git
   cd SerWongSerWay
   ```
2. **Create `.env` from template:**
   ```bash
   cp .env.example .env
   ```
   Update `SESSION_SECRET` and synthetic local passwords in `.env` (never commit `.env`).
3. **Build and start all containers:**
   ```bash
   docker compose up --build -d
   ```
   Docker Compose automatically starts PostgreSQL (`db` on host port `5436` by default), runs `npx prisma migrate deploy && npm run db:seed` (`migrate`), starts the API (`server` on port `3000`), and starts the Nginx frontend (`client` on port `5173`).
4. **Verify endpoints:**
   - **Frontend UI:** http://localhost:5173
   - **Backend API:** http://localhost:3000
   - **Liveness Check:** http://localhost:3000/api/health (`200 OK` `{"status":"ok"}`)
   - **DB Readiness Check:** http://localhost:3000/api/ready (`200 OK` `{"status":"ready","database":"connected"}`)
5. **Stop containers:**
   ```bash
   docker compose down
   ```

### Option B: Manual Local Development
1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure `server/.env`:**
   ```bash
   cp server/.env.example server/.env
   ```
   Ensure `DATABASE_URL` points to your running PostgreSQL 16 instance.
3. **Apply migrations and seed database:**
   ```bash
   cd server
   npx prisma generate
   npx prisma migrate deploy
   npm run db:seed
   cd ..
   ```
4. **Start dev servers:**
   ```bash
   # Terminal 1: Backend API (http://localhost:4000)
   npm run server:dev

   # Terminal 2: Frontend Vite dev server (http://localhost:5173)
   npm run client:dev
   ```

---

## Synthetic Test Accounts

The idempotent seed script (`server/prisma/seed.ts`) creates the following synthetic accounts for local development and grading. Passwords are read from `SEED_DEFAULT_PASSWORD` or per-account environment variables (`CREATOR1_PASSWORD`, `CREATOR2_PASSWORD`, `RESPONDENT1_PASSWORD`, `RESPONDENT2_PASSWORD`) defined in your local `.env` (never hardcoded in Git).

| Role | Email | Env Password Variable | Purpose |
| :--- | :--- | :--- | :--- |
| `CREATOR` | `creator1@example.com` | `CREATOR1_PASSWORD` / `SEED_DEFAULT_PASSWORD` | Primary survey author & owner |
| `CREATOR` | `creator2@example.com` | `CREATOR2_PASSWORD` / `SEED_DEFAULT_PASSWORD` | Cross-creator `403` ownership isolation tests |
| `RESPONDENT` | `respondent1@example.com` | `RESPONDENT1_PASSWORD` / `SEED_DEFAULT_PASSWORD` | Primary survey respondent & history/revision tests |
| `RESPONDENT` | `respondent2@example.com` | `RESPONDENT2_PASSWORD` / `SEED_DEFAULT_PASSWORD` | Secondary respondent for isolation & filtering tests |

---

## Running Automated & E2E Tests

### 1. Backend Vitest Suite (Isolated PostgreSQL on Port `5435`)
Start an isolated test PostgreSQL container (matching `.github/workflows/ci-docker.yml`):
```bash
docker run --rm -d --name pastelpulse-test-db \
  -e POSTGRES_USER=pastelpulse_test_user \
  -e POSTGRES_PASSWORD=pastelpulse_test_pass \
  -e POSTGRES_DB=pastelpulse_test \
  -p 5435:5432 postgres:16-alpine
```
Run migrations, seed, and Vitest:
```bash
cd server
DATABASE_URL="postgresql://pastelpulse_test_user:pastelpulse_test_pass@localhost:5435/pastelpulse_test?schema=public" \
TEST_DATABASE_URL="postgresql://pastelpulse_test_user:pastelpulse_test_pass@localhost:5435/pastelpulse_test?schema=public" \
SESSION_SECRET="local-test-secret" \
SEED_DEFAULT_PASSWORD="LocalTestPassword123!" \
npx prisma migrate deploy && npm run db:seed && npm test
```

### 2. Frontend Vitest Suite
```bash
cd client && npm test
```

### 3. Playwright E2E Tests
With the full stack running locally:
```bash
npx playwright test
```

### 4. Deploy Script Offline Unit Tests
```bash
bash -n deploy/deploy.sh deploy/teardown.sh deploy/release.sh
bash deploy/tests/test_deploy_stub.sh
bash deploy/tests/test_release_stub.sh
python3 -m unittest discover -s deploy/tests -p 'test_smoke.py'
```

---

## CI/CD & Google Cloud Run Deployment

- **CI Pipeline (`.github/workflows/ci-docker.yml`):** Triggered on PRs to `main` / `staging` and reused by `deploy.yml` (`test-and-docker`). Runs offline deploy-script tests, backend Prisma migrate + seed + Vitest against PostgreSQL `5435`, client Vitest + Vite build, and production Docker image build verification.
- **CD Pipeline (`.github/workflows/deploy.yml`):** Triggered on push to `main` (or manual `workflow_dispatch`). Authenticates to GCP via **Workload Identity Federation** (keyless OIDC, no JSON key files), pushes a commit-SHA-tagged image to Artifact Registry, runs `deploy/release.sh` (executes the Cloud Run migration job before updating the service), and runs `deploy/smoke_test.py` against the live Cloud Run URL.
- **Commit-SHA Rollback:** Trigger `Deploy demo` manually via `workflow_dispatch` with `image_tag` set to a previously built 40-character commit SHA; tests, build, and migration are skipped and Cloud Run traffic is pointed directly to the verified immutable image digest.

---

## Documentation Index
- [Software Requirements Specification (SRS)](./docs/srs.md)
- [Feature Inventory](./docs/features.md)
- [System-Level SDS](./docs/system-sds.md)
- [Requirements Traceability Matrix](./docs/traceability.md)
- [Sprint 1 Contracts](./docs/sprints/sprint-1/contracts.md) | [Sprint 2 Contracts](./docs/sprints/sprint-2/contracts.md) | [Sprint 3 Contracts](./docs/sprints/sprint-3/contracts.md)
- [Lab 7 Engineering Contract](./docs/lab-07/engineering-contract.md)
