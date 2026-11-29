import { randomUUID } from 'node:crypto';
import { CampaignStatus, QuestionType } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import {
  cleanupTestRecords,
  ensureDatabaseSeeded,
  getTestPrisma,
  loginAndGetCookie,
  SEED_ACCOUNTS,
} from './helpers.js';

/**
 * TEST-16: CLOSED campaign read-only access for respondents with submissions.
 *
 * AC-16a: A RESPONDENT with an existing submission can GET a CLOSED campaign
 *         and receives their own saved answers in the response.
 * AC-16b: A RESPONDENT without a submission receives 403.
 * AC-16c: A RESPONDENT cannot retrieve another respondent's answers.
 * AC-16d: POST submission to a CLOSED campaign still returns 422.
 * AC-16e: Existing PUBLISHED campaign behavior remains unchanged.
 */
describe('TEST-16 (AC-16): CLOSED campaign read-only access', () => {
  const app = createApp();
  const prisma = getTestPrisma();
  let closedCampaignId = '';
  let publishedCampaignId = '';
  let ratingQuestionId = '';
  let textQuestionId = '';
  let respondent1Cookie = '';
  let respondent2Cookie = '';
  let creatorCookie = '';

  beforeAll(async () => {
    await ensureDatabaseSeeded();
    const r1Login = await loginAndGetCookie(app, SEED_ACCOUNTS.respondent1.email, SEED_ACCOUNTS.respondent1.password);
    const r2Login = await loginAndGetCookie(app, SEED_ACCOUNTS.respondent2.email, SEED_ACCOUNTS.respondent2.password);
    const cLogin = await loginAndGetCookie(app, SEED_ACCOUNTS.creator1.email, SEED_ACCOUNTS.creator1.password);
    expect(r1Login.response.status).toBe(200);
    expect(r2Login.response.status).toBe(200);
    expect(cLogin.response.status).toBe(200);
    respondent1Cookie = r1Login.cookie;
    respondent2Cookie = r2Login.cookie;
    creatorCookie = cLogin.cookie;
  });

  beforeEach(async () => {
    await cleanupTestRecords();
    const creator = await prisma.user.findUniqueOrThrow({
      where: { email: SEED_ACCOUNTS.creator1.email },
    });

    // Create a PUBLISHED campaign so we can submit, then close it.
    const campaign = await prisma.campaign.create({
      data: {
        creatorId: creator.id,
        title: `Closed campaign test ${randomUUID()}`,
        description: 'Read-only access test',
        status: CampaignStatus.PUBLISHED,
        closesAt: new Date(Date.now() + 60 * 60 * 1000),
        questions: {
          create: [
            {
              prompt: 'Overall rating',
              type: QuestionType.RATING_5,
              required: true,
              orderIndex: 0,
            },
            {
              prompt: 'Optional comment',
              type: QuestionType.TEXT,
              required: false,
              orderIndex: 1,
            },
          ],
        },
      },
      include: { questions: true },
    });
    closedCampaignId = campaign.id;
    ratingQuestionId = campaign.questions[0].id;
    textQuestionId = campaign.questions[1].id;

    // Create a separate published campaign for unchanged-behavior checks.
    const pub = await prisma.campaign.create({
      data: {
        creatorId: creator.id,
        title: `Published campaign test ${randomUUID()}`,
        description: 'Published behavior test',
        status: CampaignStatus.PUBLISHED,
        closesAt: new Date(Date.now() + 60 * 60 * 1000),
        questions: {
          create: [
            {
              prompt: 'Rate this survey',
              type: QuestionType.RATING_5,
              required: true,
              orderIndex: 0,
            },
          ],
        },
      },
      include: { questions: true },
    });
    publishedCampaignId = pub.id;
  });

  afterAll(async () => {
    await cleanupTestRecords();
    await prisma.$disconnect();
  });

  describe('AC-16a: Respondent with submission can GET a CLOSED campaign', () => {
    it('returns 200 with the campaign data and their own saved answers', async () => {
      // 1. Submit while campaign is still PUBLISHED.
      const submitRes = await request(app)
        .post(`/api/campaigns/${closedCampaignId}/submissions`)
        .set('Cookie', respondent1Cookie)
        .send({
          answers: [
            { questionId: ratingQuestionId, ratingValue: 4 },
            { questionId: textQuestionId, textValue: 'Great survey' },
          ],
        });
      expect(submitRes.status).toBe(201);

      // 2. Close the campaign.
      await prisma.campaign.update({
        where: { id: closedCampaignId },
        data: { status: CampaignStatus.CLOSED },
      });

      // 3. GET the closed campaign as the same respondent.
      const getRes = await request(app)
        .get(`/api/campaigns/${closedCampaignId}`)
        .set('Cookie', respondent1Cookie);
      expect(getRes.status).toBe(200);

      const data = getRes.body.data;
      expect(data.id).toBe(closedCampaignId);
      expect(data.status).toBe('CLOSED');
      expect(data.hasSubmitted).toBe(true);
      expect(data.mySubmission).not.toBeNull();
      expect(data.mySubmission.answers).toHaveLength(2);

      // Verify that the saved answers are present.
      const ratingAns = data.mySubmission.answers.find(
        (a: { questionId: string }) => a.questionId === ratingQuestionId,
      );
      const textAns = data.mySubmission.answers.find(
        (a: { questionId: string }) => a.questionId === textQuestionId,
      );
      expect(ratingAns).toBeDefined();
      expect(ratingAns.ratingValue).toBe(4);
      expect(textAns).toBeDefined();
      expect(textAns.textValue).toBe('Great survey');
    });
  });

  describe('AC-16b: Respondent without a submission receives 403 on a CLOSED campaign', () => {
    it('returns 403 when no submission exists', async () => {
      // Close the campaign without anyone submitting.
      await prisma.campaign.update({
        where: { id: closedCampaignId },
        data: { status: CampaignStatus.CLOSED },
      });

      const getRes = await request(app)
        .get(`/api/campaigns/${closedCampaignId}`)
        .set('Cookie', respondent1Cookie);
      expect(getRes.status).toBe(403);
      expect(getRes.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe("AC-16c: A respondent cannot retrieve another respondent's answers", () => {
    it('returns 403 for respondent2 when only respondent1 has submitted', async () => {
      // respondent1 submits while PUBLISHED.
      const submitRes = await request(app)
        .post(`/api/campaigns/${closedCampaignId}/submissions`)
        .set('Cookie', respondent1Cookie)
        .send({
          answers: [{ questionId: ratingQuestionId, ratingValue: 3 }],
        });
      expect(submitRes.status).toBe(201);

      // Close the campaign.
      await prisma.campaign.update({
        where: { id: closedCampaignId },
        data: { status: CampaignStatus.CLOSED },
      });

      // respondent1 can access.
      const r1Res = await request(app)
        .get(`/api/campaigns/${closedCampaignId}`)
        .set('Cookie', respondent1Cookie);
      expect(r1Res.status).toBe(200);
      expect(r1Res.body.data.mySubmission.answers).toHaveLength(1);
      expect(r1Res.body.data.mySubmission.answers[0].ratingValue).toBe(3);

      // respondent2 has no submission — must receive 403.
      const r2Res = await request(app)
        .get(`/api/campaigns/${closedCampaignId}`)
        .set('Cookie', respondent2Cookie);
      expect(r2Res.status).toBe(403);
      expect(r2Res.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('AC-16d: POST to a CLOSED campaign still returns 422', () => {
    it('rejects submissions to a closed campaign with 422 CAMPAIGN_NOT_OPEN', async () => {
      // respondent1 submits while PUBLISHED.
      const submitFirst = await request(app)
        .post(`/api/campaigns/${closedCampaignId}/submissions`)
        .set('Cookie', respondent1Cookie)
        .send({ answers: [{ questionId: ratingQuestionId, ratingValue: 5 }] });
      expect(submitFirst.status).toBe(201);

      // Close the campaign.
      await prisma.campaign.update({
        where: { id: closedCampaignId },
        data: { status: CampaignStatus.CLOSED },
      });

      // POST to closed campaign must still return 422.
      const closedPost = await request(app)
        .post(`/api/campaigns/${closedCampaignId}/submissions`)
        .set('Cookie', respondent1Cookie)
        .send({ answers: [{ questionId: ratingQuestionId, ratingValue: 2 }] });
      expect(closedPost.status).toBe(422);
      expect(closedPost.body.error.code).toBe('CAMPAIGN_NOT_OPEN');
    });

    it('rejects submissions even for respondents without prior submission', async () => {
      // Close without submitting.
      await prisma.campaign.update({
        where: { id: closedCampaignId },
        data: { status: CampaignStatus.CLOSED },
      });

      const closedPost = await request(app)
        .post(`/api/campaigns/${closedCampaignId}/submissions`)
        .set('Cookie', respondent1Cookie)
        .send({ answers: [{ questionId: ratingQuestionId, ratingValue: 2 }] });
      expect(closedPost.status).toBe(422);
      expect(closedPost.body.error.code).toBe('CAMPAIGN_NOT_OPEN');
    });
  });

  describe('AC-16e: Existing PUBLISHED campaign behavior is unchanged', () => {
    it('returns 200 for a respondent accessing a published campaign without a submission', async () => {
      const getRes = await request(app)
        .get(`/api/campaigns/${publishedCampaignId}`)
        .set('Cookie', respondent1Cookie);
      expect(getRes.status).toBe(200);
      expect(getRes.body.data.status).toBe('PUBLISHED');
      expect(getRes.body.data.hasSubmitted).toBe(false);
      expect(getRes.body.data.mySubmission).toBeNull();
    });

    it('returns 200 with mySubmission after submitting to a published campaign', async () => {
      const pubQuestion = await prisma.question.findFirst({
        where: { campaignId: publishedCampaignId },
      });
      expect(pubQuestion).not.toBeNull();

      const submitRes = await request(app)
        .post(`/api/campaigns/${publishedCampaignId}/submissions`)
        .set('Cookie', respondent1Cookie)
        .send({ answers: [{ questionId: pubQuestion!.id, ratingValue: 5 }] });
      expect(submitRes.status).toBe(201);

      const getRes = await request(app)
        .get(`/api/campaigns/${publishedCampaignId}`)
        .set('Cookie', respondent1Cookie);
      expect(getRes.status).toBe(200);
      expect(getRes.body.data.hasSubmitted).toBe(true);
      expect(getRes.body.data.mySubmission).not.toBeNull();
    });
  });
});
