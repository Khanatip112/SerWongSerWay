import { randomUUID } from 'node:crypto';
import { CampaignStatus, QuestionType } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { prisma as appPrisma } from '../db/prisma.js';
import {
  cleanupTestRecords,
  ensureDatabaseSeeded,
  getTestPrisma,
  loginAndGetCookie,
  SEED_ACCOUNTS,
} from './helpers.js';

let forceMissingSubmissionLookup = false;
appPrisma.$use(async (params, next) => {
  if (
    forceMissingSubmissionLookup &&
    params.model === 'Submission' &&
    params.action === 'findUnique'
  ) {
    return null;
  }
  return next(params);
});

describe('Lab 7 response revision API', () => {
  const app = createApp();
  const prisma = getTestPrisma();
  let campaignId = '';
  let ratingQuestionId = '';
  let textQuestionId = '';
  let respondentCookie = '';
  let creatorCookie = '';

  const submit = (answers: Array<Record<string, unknown>>, cookie = respondentCookie) =>
    request(app)
      .post(`/api/campaigns/${campaignId}/submissions`)
      .set('Cookie', cookie)
      .send({ answers });

  const readSubmission = async () => {
    const respondent = await prisma.user.findUniqueOrThrow({
      where: { email: SEED_ACCOUNTS.respondent1.email },
    });
    return prisma.submission.findUnique({
      where: {
        campaignId_respondentId: {
          campaignId,
          respondentId: respondent.id,
        },
      },
      include: { answers: true },
    });
  };

  const snapshot = async () => {
    const submission = await readSubmission();
    expect(submission).not.toBeNull();
    return {
      id: submission!.id,
      submittedAt: submission!.submittedAt.toISOString(),
      answers: submission!.answers
        .map(({ questionId, ratingValue, textValue }) => ({ questionId, ratingValue, textValue }))
        .sort((a, b) => a.questionId.localeCompare(b.questionId)),
    };
  };

  beforeAll(async () => {
    await ensureDatabaseSeeded();
    const respondentLogin = await loginAndGetCookie(
      app,
      SEED_ACCOUNTS.respondent1.email,
      SEED_ACCOUNTS.respondent1.password
    );
    const creatorLogin = await loginAndGetCookie(
      app,
      SEED_ACCOUNTS.creator1.email,
      SEED_ACCOUNTS.creator1.password
    );
    expect(respondentLogin.response.status).toBe(200);
    expect(creatorLogin.response.status).toBe(200);
    respondentCookie = respondentLogin.cookie;
    creatorCookie = creatorLogin.cookie;
  });

  beforeEach(async () => {
    await cleanupTestRecords();
    const creator = await prisma.user.findUniqueOrThrow({
      where: { email: SEED_ACCOUNTS.creator1.email },
    });
    const campaign = await prisma.campaign.create({
      data: {
        creatorId: creator.id,
        title: `Lab 7 revision ${randomUUID()}`,
        description: 'API test campaign',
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
    campaignId = campaign.id;
    ratingQuestionId = campaign.questions[0].id;
    textQuestionId = campaign.questions[1].id;
  });

  afterAll(async () => {
    await cleanupTestRecords();
    await prisma.$disconnect();
  });

  describe('TEST-13 (AC-13): Valid in-place response revision', () => {
    it('keeps the submission ID, replaces the complete answer set, updates submittedAt, and retains one row', async () => {
      const firstResponse = await submit([
        { questionId: ratingQuestionId, ratingValue: 5 },
        { questionId: textQuestionId, textValue: 'Original comment' },
      ]);
      expect(firstResponse.status).toBe(201);
      const originalId = firstResponse.body.data.submissionId as string;
      const originalSubmittedAt = new Date(firstResponse.body.data.submittedAt as string);

      await new Promise((resolve) => setTimeout(resolve, 25));
      const revisionResponse = await submit([{ questionId: ratingQuestionId, ratingValue: 3 }]);

      expect(revisionResponse.status).toBe(200);
      expect(revisionResponse.body.data).toMatchObject({
        submissionId: originalId,
        campaignId,
        updated: true,
      });
      expect(new Date(revisionResponse.body.data.submittedAt as string).getTime()).toBeGreaterThan(
        originalSubmittedAt.getTime()
      );

      const persisted = await readSubmission();
      expect(persisted).not.toBeNull();
      expect(persisted!.id).toBe(originalId);
      expect(persisted!.answers).toHaveLength(1);
      expect(persisted!.answers[0]).toMatchObject({
        questionId: ratingQuestionId,
        ratingValue: 3,
      });
      expect(
        await prisma.submission.count({
          where: {
            campaignId,
            respondentId: persisted!.respondentId,
          },
        })
      ).toBe(1);
    });
  });

  describe('TEST-14 (AC-14): Concurrent first responses', () => {
    it('returns a submission conflict and keeps one row when two requests race', async () => {
      forceMissingSubmissionLookup = true;
      try {
        const responses = await Promise.all([
          submit([{ questionId: ratingQuestionId, ratingValue: 5 }]),
          submit([{ questionId: ratingQuestionId, ratingValue: 3 }]),
        ]);

        expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
        const conflict = responses.find((response) => response.status === 409);
        expect(conflict?.body.error.code).toBe('SUBMISSION_CONFLICT');
        expect(await prisma.submission.count({ where: { campaignId } })).toBe(1);
      } finally {
        forceMissingSubmissionLookup = false;
      }
    });
  });

  describe('TEST-14 (AC-14): Rejected revisions preserve saved data', () => {
    beforeEach(async () => {
      const initialResponse = await submit([
        { questionId: ratingQuestionId, ratingValue: 4 },
        { questionId: textQuestionId, textValue: 'Keep this answer' },
      ]);
      expect(initialResponse.status).toBe(201);
    });

    it('rejects an out-of-range rating without changing the existing submission', async () => {
      const before = await snapshot();
      const response = await submit([{ questionId: ratingQuestionId, ratingValue: 6 }]);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('BAD_REQUEST');
      expect(await snapshot()).toEqual(before);
    });

    it('rejects an answer for a question outside the campaign without changing saved data', async () => {
      const before = await snapshot();
      const response = await submit([{ questionId: randomUUID(), ratingValue: 4 }]);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('BAD_REQUEST');
      expect(await snapshot()).toEqual(before);
    });

    it('rejects revisions to closed and expired campaigns without changing saved data', async () => {
      const before = await snapshot();
      await prisma.campaign.update({
        where: { id: campaignId },
        data: { status: CampaignStatus.CLOSED },
      });
      const closedResponse = await submit([{ questionId: ratingQuestionId, ratingValue: 2 }]);
      expect(closedResponse.status).toBe(422);
      expect(closedResponse.body.error.code).toBe('CAMPAIGN_NOT_OPEN');
      expect(await snapshot()).toEqual(before);

      await prisma.campaign.update({
        where: { id: campaignId },
        data: {
          status: CampaignStatus.PUBLISHED,
          closesAt: new Date(Date.now() - 1000),
        },
      });
      const expiredResponse = await submit([{ questionId: ratingQuestionId, ratingValue: 2 }]);
      expect(expiredResponse.status).toBe(422);
      expect(expiredResponse.body.error.code).toBe('CAMPAIGN_NOT_OPEN');
      expect(await snapshot()).toEqual(before);
    });

    it('rejects unauthenticated and non-respondent callers without changing saved data', async () => {
      const before = await snapshot();
      const unauthenticatedResponse = await request(app)
        .post(`/api/campaigns/${campaignId}/submissions`)
        .send({ answers: [{ questionId: ratingQuestionId, ratingValue: 2 }] });
      expect(unauthenticatedResponse.status).toBe(401);
      expect(await snapshot()).toEqual(before);

      const creatorResponse = await submit(
        [{ questionId: ratingQuestionId, ratingValue: 2 }],
        creatorCookie
      );
      expect(creatorResponse.status).toBe(403);
      expect(await snapshot()).toEqual(before);
    });
  });
});
