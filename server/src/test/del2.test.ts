import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import {
  getTestPrisma,
  ensureDatabaseSeeded,
  cleanupTestRecords,
  loginAndGetCookie,
  SEED_ACCOUNTS,
} from './helpers.js';

describe('Deliverable 2 Integration Tests (TEST-15 to TEST-27)', () => {
  const app = createApp();
  const prisma = getTestPrisma();

  const futureDate = (days = 7) =>
    new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

  beforeAll(async () => {
    try {
      await ensureDatabaseSeeded();
    } catch (e) {
      console.warn('Database seed setup encountered error or DB not reachable:', e);
    }
  });

  beforeEach(async () => {
    try {
      await cleanupTestRecords();
    } catch {
      // Allow test assertions to proceed cleanly
    }
  });

  afterAll(async () => {
    try {
      await cleanupTestRecords();
      await prisma.$disconnect();
    } catch {
      // Ignore disconnect errors
    }
  });

  async function createCampaignAs(
    cookie: string,
    overrides: {
      title?: string;
      description?: string;
      status?: 'DRAFT' | 'PUBLISHED' | 'CLOSED';
      closesAt?: string;
      questions?: Array<{ prompt: string; type: 'RATING_5' | 'TEXT'; required: boolean }>;
    } = {}
  ) {
    return request(app)
      .post('/api/campaigns')
      .set('Cookie', cookie)
      .send({
        title: overrides.title ?? 'Deliverable 2 Test Campaign',
        description: overrides.description ?? 'Automated test campaign description',
        status: overrides.status ?? 'DRAFT',
        closesAt: overrides.closesAt ?? futureDate(14),
        questions: overrides.questions ?? [
          { prompt: 'Overall satisfaction', type: 'RATING_5', required: true },
          { prompt: 'Any feedback?', type: 'TEXT', required: false },
        ],
      });
  }

  // ============================================================================
  // Issue #43 (FR-03): Publish & Close Campaign Lifecycle (TEST-15 to TEST-17)
  // ============================================================================
  describe('Issue #43 (FR-03): Publish & Close Campaign Lifecycle', () => {
    it('TEST-15 (AC-15): owner CREATOR transitions DRAFT campaign (>= 1 question) to PUBLISHED and makes it visible to RESPONDENT', async () => {
      const { cookie: creatorCookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.creator1.email,
        SEED_ACCOUNTS.creator1.password
      );
      const { cookie: respondentCookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.respondent1.email,
        SEED_ACCOUNTS.respondent1.password
      );

      const createRes = await createCampaignAs(creatorCookie, {
        title: 'Lifecycle Publish Test',
        status: 'DRAFT',
      });
      expect(createRes.status).toBe(201);
      const campaignId = createRes.body.data.id;

      // Before publishing, respondent should not see DRAFT in GET /api/campaigns
      const beforeList = await request(app)
        .get('/api/campaigns')
        .set('Cookie', respondentCookie);
      expect(beforeList.status).toBe(200);
      expect(beforeList.body.data.some((c: { id: string }) => c.id === campaignId)).toBe(false);

      // Publish via PATCH /api/campaigns/:id/publish
      const publishRes = await request(app)
        .patch(`/api/campaigns/${campaignId}/publish`)
        .set('Cookie', creatorCookie);

      expect(publishRes.status).toBe(200);
      expect(publishRes.body.data.status).toBe('PUBLISHED');

      // After publishing, respondent sees it in GET /api/campaigns
      const afterList = await request(app)
        .get('/api/campaigns')
        .set('Cookie', respondentCookie);
      expect(afterList.status).toBe(200);
      expect(afterList.body.data.some((c: { id: string }) => c.id === campaignId)).toBe(true);
    });

    it('TEST-16 (AC-16): owner CREATOR transitions PUBLISHED campaign to CLOSED and subsequent submission returns 422', async () => {
      const { cookie: creatorCookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.creator1.email,
        SEED_ACCOUNTS.creator1.password
      );
      const { cookie: respondentCookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.respondent1.email,
        SEED_ACCOUNTS.respondent1.password
      );

      const createRes = await createCampaignAs(creatorCookie, {
        title: 'Lifecycle Close Test',
        status: 'PUBLISHED',
      });
      expect(createRes.status).toBe(201);
      const campaignId = createRes.body.data.id;
      const ratingQuestionId = createRes.body.data.questions[0].id;

      // Close via PATCH /api/campaigns/:id/close
      const closeRes = await request(app)
        .patch(`/api/campaigns/${campaignId}/close`)
        .set('Cookie', creatorCookie);

      expect(closeRes.status).toBe(200);
      expect(closeRes.body.data.status).toBe('CLOSED');

      // Subsequent submission attempt must be rejected with 422 (BR-02)
      const submitRes = await request(app)
        .post(`/api/campaigns/${campaignId}/submissions`)
        .set('Cookie', respondentCookie)
        .send({
          answers: [{ questionId: ratingQuestionId, ratingValue: 5 }],
        });

      expect(submitRes.status).toBe(422);
      expect(submitRes.body.error.code).toBe('CAMPAIGN_NOT_OPEN');
    });

    it('TEST-17 (AC-17): non-owner CREATOR or RESPONDENT attempting to publish or close receives 403 FORBIDDEN_OWNER_ACCESS', async () => {
      const { cookie: creator1Cookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.creator1.email,
        SEED_ACCOUNTS.creator1.password
      );
      const { cookie: creator2Cookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.creator2.email,
        SEED_ACCOUNTS.creator2.password
      );
      const { cookie: respondentCookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.respondent1.email,
        SEED_ACCOUNTS.respondent1.password
      );

      const draftRes = await createCampaignAs(creator1Cookie, {
        title: 'Ownership Lifecycle Draft',
        status: 'DRAFT',
      });
      const draftId = draftRes.body.data.id;

      const pubRes = await createCampaignAs(creator1Cookie, {
        title: 'Ownership Lifecycle Published',
        status: 'PUBLISHED',
      });
      const pubId = pubRes.body.data.id;

      // Non-owner creator2 attempts publish and close
      const c2Pub = await request(app)
        .patch(`/api/campaigns/${draftId}/publish`)
        .set('Cookie', creator2Cookie);
      expect(c2Pub.status).toBe(403);
      expect(c2Pub.body.error.code).toBe('FORBIDDEN_OWNER_ACCESS');

      const c2Close = await request(app)
        .patch(`/api/campaigns/${pubId}/close`)
        .set('Cookie', creator2Cookie);
      expect(c2Close.status).toBe(403);
      expect(c2Close.body.error.code).toBe('FORBIDDEN_OWNER_ACCESS');

      // Respondent attempts publish and close
      const r1Pub = await request(app)
        .patch(`/api/campaigns/${draftId}/publish`)
        .set('Cookie', respondentCookie);
      expect(r1Pub.status).toBe(403);
      expect(r1Pub.body.error.code).toBe('FORBIDDEN_OWNER_ACCESS');

      const r1Close = await request(app)
        .patch(`/api/campaigns/${pubId}/close`)
        .set('Cookie', respondentCookie);
      expect(r1Close.status).toBe(403);
      expect(r1Close.body.error.code).toBe('FORBIDDEN_OWNER_ACCESS');
    });
  });

  // ============================================================================
  // Issue #44 (FR-07): Respondent Personal Submission History (TEST-18 to TEST-19)
  // ============================================================================
  describe('Issue #44 (FR-07): Respondent Personal Submission History', () => {
    it('TEST-18 (AC-18): authenticated RESPONDENT retrieves persisted submission history via GET /api/submissions/mine', async () => {
      const { cookie: creatorCookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.creator1.email,
        SEED_ACCOUNTS.creator1.password
      );
      const { cookie: respondentCookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.respondent1.email,
        SEED_ACCOUNTS.respondent1.password
      );

      const createRes = await createCampaignAs(creatorCookie, {
        title: 'History Verification Survey',
        status: 'PUBLISHED',
      });
      const campaignId = createRes.body.data.id;
      const ratingQ = createRes.body.data.questions[0].id;
      const textQ = createRes.body.data.questions[1].id;

      const submitRes = await request(app)
        .post(`/api/campaigns/${campaignId}/submissions`)
        .set('Cookie', respondentCookie)
        .send({
          answers: [
            { questionId: ratingQ, ratingValue: 4 },
            { questionId: textQ, textValue: 'Helpful session overall' },
          ],
        });
      expect(submitRes.status).toBe(201);

      const historyRes = await request(app)
        .get('/api/submissions/mine')
        .set('Cookie', respondentCookie);

      expect(historyRes.status).toBe(200);
      expect(Array.isArray(historyRes.body.data)).toBe(true);
      expect(historyRes.body.data.length).toBe(1);

      const entry = historyRes.body.data[0];
      expect(entry.campaignId).toBe(campaignId);
      expect(entry.campaignTitle).toBe('History Verification Survey');
      expect(entry.submittedAt).toBeDefined();
      expect(entry.answers).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ ratingValue: 4 }),
          expect.objectContaining({ textValue: 'Helpful session overall' }),
        ])
      );
    });

    it('TEST-19 (AC-19): GET /api/submissions/mine strictly isolates by respondentId and rejects unauthenticated requests with 401', async () => {
      const { cookie: creatorCookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.creator1.email,
        SEED_ACCOUNTS.creator1.password
      );
      const { cookie: resp1Cookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.respondent1.email,
        SEED_ACCOUNTS.respondent1.password
      );
      const { cookie: resp2Cookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.respondent2.email,
        SEED_ACCOUNTS.respondent2.password
      );

      const createRes = await createCampaignAs(creatorCookie, {
        title: 'Isolation History Survey',
        status: 'PUBLISHED',
      });
      const campaignId = createRes.body.data.id;
      const ratingQ = createRes.body.data.questions[0].id;
      const textQ = createRes.body.data.questions[1].id;

      // Respondent 1 submits
      await request(app)
        .post(`/api/campaigns/${campaignId}/submissions`)
        .set('Cookie', resp1Cookie)
        .send({
          answers: [
            { questionId: ratingQ, ratingValue: 5 },
            { questionId: textQ, textValue: 'Resp1 private feedback' },
          ],
        });

      // Respondent 2 submits
      await request(app)
        .post(`/api/campaigns/${campaignId}/submissions`)
        .set('Cookie', resp2Cookie)
        .send({
          answers: [
            { questionId: ratingQ, ratingValue: 2 },
            { questionId: textQ, textValue: 'Resp2 private feedback' },
          ],
        });

      // Respondent 1 sees only Respondent 1's submission
      const resp1History = await request(app)
        .get('/api/submissions/mine')
        .set('Cookie', resp1Cookie);
      expect(resp1History.status).toBe(200);
      expect(resp1History.body.data.length).toBe(1);
      const serialized = JSON.stringify(resp1History.body.data);
      expect(serialized).toContain('Resp1 private feedback');
      expect(serialized).not.toContain('Resp2 private feedback');

      // Unauthenticated request returns 401
      const unauthRes = await request(app).get('/api/submissions/mine');
      expect(unauthRes.status).toBe(401);
    });
  });

  // ============================================================================
  // Issue #45 (FR-08 & BR-05): Edit Draft Campaign & Question Immutability (TEST-20 to TEST-22)
  // ============================================================================
  describe('Issue #45 (FR-08 & BR-05): Edit Draft Campaign & Post-Submission Immutability', () => {
    it('TEST-20 (AC-20): owner CREATOR updates title, description, closesAt, and questions of own DRAFT campaign', async () => {
      const { cookie: creatorCookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.creator1.email,
        SEED_ACCOUNTS.creator1.password
      );

      const createRes = await createCampaignAs(creatorCookie, {
        title: 'Original Draft Title',
        description: 'Original description',
        status: 'DRAFT',
      });
      expect(createRes.status).toBe(201);
      const campaignId = createRes.body.data.id;
      const newClosesAt = futureDate(30);

      const updateRes = await request(app)
        .put(`/api/campaigns/${campaignId}`)
        .set('Cookie', creatorCookie)
        .send({
          title: 'Updated Draft Title',
          description: 'Updated draft description',
          status: 'DRAFT',
          closesAt: newClosesAt,
          questions: [
            { prompt: 'Updated rating prompt', type: 'RATING_5', required: true },
            { prompt: 'Updated text prompt', type: 'TEXT', required: true },
            { prompt: 'Extra question', type: 'TEXT', required: false },
          ],
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.title).toBe('Updated Draft Title');
      expect(updateRes.body.data.description).toBe('Updated draft description');
      expect(updateRes.body.data.questions.length).toBe(3);

      // Verify persistence in PostgreSQL
      const dbCampaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
        include: { questions: true },
      });
      expect(dbCampaign?.title).toBe('Updated Draft Title');
      expect(dbCampaign?.questions.length).toBe(3);
    });

    it('TEST-21 (AC-21): editing questions on non-DRAFT campaign or campaign with >= 1 submission returns 409 CAMPAIGN_NOT_EDITABLE', async () => {
      const { cookie: creatorCookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.creator1.email,
        SEED_ACCOUNTS.creator1.password
      );
      const { cookie: respondentCookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.respondent1.email,
        SEED_ACCOUNTS.respondent1.password
      );

      const createRes = await createCampaignAs(creatorCookie, {
        title: 'Immutable After Publish',
        status: 'PUBLISHED',
      });
      const campaignId = createRes.body.data.id;
      const ratingQ = createRes.body.data.questions[0].id;

      // Attempt edit on PUBLISHED campaign (0 submissions)
      const editPublished = await request(app)
        .put(`/api/campaigns/${campaignId}`)
        .set('Cookie', creatorCookie)
        .send({
          title: 'Attempted Edit on Published',
          description: 'Should fail',
          status: 'PUBLISHED',
          closesAt: futureDate(14),
          questions: [{ prompt: 'Replaced question', type: 'TEXT', required: true }],
        });
      expect(editPublished.status).toBe(409);
      expect(editPublished.body.error.code).toBe('CAMPAIGN_NOT_EDITABLE');

      // Submit a response, then attempt edit again
      const submitRes = await request(app)
        .post(`/api/campaigns/${campaignId}/submissions`)
        .set('Cookie', respondentCookie)
        .send({ answers: [{ questionId: ratingQ, ratingValue: 5 }] });
      expect(submitRes.status).toBe(201);

      const editAfterSubmit = await request(app)
        .put(`/api/campaigns/${campaignId}`)
        .set('Cookie', creatorCookie)
        .send({
          title: 'Attempted Edit After Submission',
          description: 'Should fail',
          status: 'PUBLISHED',
          closesAt: futureDate(14),
          questions: [{ prompt: 'Replaced question', type: 'TEXT', required: true }],
        });
      expect(editAfterSubmit.status).toBe(409);
      expect(editAfterSubmit.body.error.code).toBe('CAMPAIGN_NOT_EDITABLE');
    });

    it('TEST-22 (AC-22): non-owner CREATOR or RESPONDENT attempting PUT /api/campaigns/:id receives 403', async () => {
      const { cookie: creator1Cookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.creator1.email,
        SEED_ACCOUNTS.creator1.password
      );
      const { cookie: creator2Cookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.creator2.email,
        SEED_ACCOUNTS.creator2.password
      );
      const { cookie: respondentCookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.respondent1.email,
        SEED_ACCOUNTS.respondent1.password
      );

      const createRes = await createCampaignAs(creator1Cookie, {
        title: 'Owner-Only Draft',
        status: 'DRAFT',
      });
      const campaignId = createRes.body.data.id;

      const payload = {
        title: 'Hijacked Draft',
        description: 'Unauthorized update',
        status: 'DRAFT',
        closesAt: futureDate(10),
        questions: [{ prompt: 'Hack', type: 'TEXT', required: true }],
      };

      const c2Res = await request(app)
        .put(`/api/campaigns/${campaignId}`)
        .set('Cookie', creator2Cookie)
        .send(payload);
      expect(c2Res.status).toBe(403);

      const r1Res = await request(app)
        .put(`/api/campaigns/${campaignId}`)
        .set('Cookie', respondentCookie)
        .send(payload);
      expect(r1Res.status).toBe(403);
    });
  });

  // ============================================================================
  // Issue #46 (O-2 & O-3): Lab 6 Deferred Fixes (TEST-23 to TEST-24)
  // ============================================================================
  describe('Issue #46 (O-2 & O-3): Lab 6 Deferred Fixes', () => {
    it('TEST-23 (AC-23 / O-2): unauthorized GET /api/campaigns/:id/results returns 403 with error.code === FORBIDDEN_OWNER_ACCESS', async () => {
      const { cookie: creator1Cookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.creator1.email,
        SEED_ACCOUNTS.creator1.password
      );
      const { cookie: creator2Cookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.creator2.email,
        SEED_ACCOUNTS.creator2.password
      );
      const { cookie: respondentCookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.respondent1.email,
        SEED_ACCOUNTS.respondent1.password
      );

      const createRes = await createCampaignAs(creator1Cookie, {
        title: 'O-2 Results Guard Campaign',
        status: 'PUBLISHED',
      });
      const campaignId = createRes.body.data.id;

      // Non-owner creator2
      const c2Res = await request(app)
        .get(`/api/campaigns/${campaignId}/results`)
        .set('Cookie', creator2Cookie);
      expect(c2Res.status).toBe(403);
      expect(c2Res.body.error.code).toBe('FORBIDDEN_OWNER_ACCESS');

      // Respondent1 (must also return FORBIDDEN_OWNER_ACCESS, not generic FORBIDDEN)
      const r1Res = await request(app)
        .get(`/api/campaigns/${campaignId}/results`)
        .set('Cookie', respondentCookie);
      expect(r1Res.status).toBe(403);
      expect(r1Res.body.error.code).toBe('FORBIDDEN_OWNER_ACCESS');
    });

    it('TEST-24 (AC-24 / O-3): GET /api/campaigns/:id omits creator.email for authenticated RESPONDENT', async () => {
      const { cookie: creatorCookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.creator1.email,
        SEED_ACCOUNTS.creator1.password
      );
      const { cookie: respondentCookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.respondent1.email,
        SEED_ACCOUNTS.respondent1.password
      );

      const createRes = await createCampaignAs(creatorCookie, {
        title: 'O-3 Payload Minimization Campaign',
        status: 'PUBLISHED',
      });
      const campaignId = createRes.body.data.id;

      const detailRes = await request(app)
        .get(`/api/campaigns/${campaignId}`)
        .set('Cookie', respondentCookie);

      expect(detailRes.status).toBe(200);
      expect(detailRes.body.data.creator?.email).toBeUndefined();
    });
  });

  // ============================================================================
  // Issue #47 (FR-09): Filter & Search Campaign Feedback Results (TEST-25 to TEST-27)
  // ============================================================================
  describe('Issue #47 (FR-09): Filter & Search Campaign Feedback Results', () => {
    it('TEST-25 (AC-25): owner CREATOR filters GET /api/campaigns/:id/results by rating and case-insensitive keyword q', async () => {
      const { cookie: creatorCookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.creator1.email,
        SEED_ACCOUNTS.creator1.password
      );
      const { cookie: resp1Cookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.respondent1.email,
        SEED_ACCOUNTS.respondent1.password
      );
      const { cookie: resp2Cookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.respondent2.email,
        SEED_ACCOUNTS.respondent2.password
      );

      const createRes = await createCampaignAs(creatorCookie, {
        title: 'Filterable Results Campaign',
        status: 'PUBLISHED',
      });
      const campaignId = createRes.body.data.id;
      const ratingQ = createRes.body.data.questions[0].id;
      const textQ = createRes.body.data.questions[1].id;

      // Respondent 1: rating 5, "Great workshop!"
      await request(app)
        .post(`/api/campaigns/${campaignId}/submissions`)
        .set('Cookie', resp1Cookie)
        .send({
          answers: [
            { questionId: ratingQ, ratingValue: 5 },
            { questionId: textQ, textValue: 'Great workshop!' },
          ],
        });

      // Respondent 2: rating 2, "Too fast"
      await request(app)
        .post(`/api/campaigns/${campaignId}/submissions`)
        .set('Cookie', resp2Cookie)
        .send({
          answers: [
            { questionId: ratingQ, ratingValue: 2 },
            { questionId: textQ, textValue: 'Too fast' },
          ],
        });

      // Filter by rating=5 and case-insensitive q=great
      const bothRes = await request(app)
        .get(`/api/campaigns/${campaignId}/results?rating=5&q=great`)
        .set('Cookie', creatorCookie);

      expect(bothRes.status).toBe(200);
      expect(bothRes.body.data.submissions.length).toBe(1);
      expect(bothRes.body.data.summary.filteredCount).toBe(1);
      expect(bothRes.body.data.submissions[0].answers).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ ratingValue: 5 }),
          expect.objectContaining({ textValue: 'Great workshop!' }),
        ])
      );

      // Filter by case-insensitive keyword only: q=FAST
      const keywordOnly = await request(app)
        .get(`/api/campaigns/${campaignId}/results?q=FAST`)
        .set('Cookie', creatorCookie);
      expect(keywordOnly.status).toBe(200);
      expect(keywordOnly.body.data.submissions.length).toBe(1);
      expect(keywordOnly.body.data.summary.filteredCount).toBe(1);
    });

    it('TEST-26 (AC-26): invalid filter query params (rating=0, rating=6, rating=abc) return 400 Bad Request', async () => {
      const { cookie: creatorCookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.creator1.email,
        SEED_ACCOUNTS.creator1.password
      );

      const createRes = await createCampaignAs(creatorCookie, {
        title: 'Filter Validation Campaign',
        status: 'PUBLISHED',
      });
      const campaignId = createRes.body.data.id;

      for (const invalidRating of ['0', '6', 'abc']) {
        const res = await request(app)
          .get(`/api/campaigns/${campaignId}/results?rating=${invalidRating}`)
          .set('Cookie', creatorCookie);
        expect(res.status).toBe(400);
      }
    });

    it('TEST-27 (AC-27): non-owner CREATOR or RESPONDENT querying filtered results receives 403 FORBIDDEN_OWNER_ACCESS', async () => {
      const { cookie: creator1Cookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.creator1.email,
        SEED_ACCOUNTS.creator1.password
      );
      const { cookie: creator2Cookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.creator2.email,
        SEED_ACCOUNTS.creator2.password
      );
      const { cookie: respondentCookie } = await loginAndGetCookie(
        app,
        SEED_ACCOUNTS.respondent1.email,
        SEED_ACCOUNTS.respondent1.password
      );

      const createRes = await createCampaignAs(creator1Cookie, {
        title: 'Filter Ownership Campaign',
        status: 'PUBLISHED',
      });
      const campaignId = createRes.body.data.id;

      const c2Res = await request(app)
        .get(`/api/campaigns/${campaignId}/results?rating=5&q=great`)
        .set('Cookie', creator2Cookie);
      expect(c2Res.status).toBe(403);
      expect(c2Res.body.error.code).toBe('FORBIDDEN_OWNER_ACCESS');

      const r1Res = await request(app)
        .get(`/api/campaigns/${campaignId}/results?rating=5&q=great`)
        .set('Cookie', respondentCookie);
      expect(r1Res.status).toBe(403);
      expect(r1Res.body.error.code).toBe('FORBIDDEN_OWNER_ACCESS');
    });
  });
});
