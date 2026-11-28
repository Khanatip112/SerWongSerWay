import { Router, Request, Response } from 'express';
import { UserRole } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { formatAnswer } from '../utils/formatAnswer.js';
import type { QuestionData } from '../types/survey.js';

const router = Router();

// ============================================================================
// GET /api/submissions/mine (RESPONDENT only: personal submission history)
// ============================================================================
router.get(
  '/mine',
  requireAuth,
  requireRole([UserRole.RESPONDENT]),
  async (req: Request, res: Response): Promise<void> => {
    const user = req.user!;

    try {
      const submissions = await prisma.submission.findMany({
        where: { respondentId: user.id },
        include: {
          campaign: {
            select: {
              id: true,
              title: true,
              description: true,
              status: true,
            },
          },
          answers: {
            include: {
              question: true,
            },
          },
        },
        orderBy: { submittedAt: 'desc' },
      });

      const formatted = submissions.map((sub) => {
        const sortedAnswers = [...sub.answers].sort(
          (a, b) => a.question.orderIndex - b.question.orderIndex
        );

        return {
          submissionId: sub.id,
          campaignId: sub.campaign.id,
          campaignTitle: sub.campaign.title,
          campaignDescription: sub.campaign.description,
          campaignStatus: sub.campaign.status,
          submittedAt: sub.submittedAt,
          answers: sortedAnswers.map((ans) => {
            const question: QuestionData = {
              id: ans.question.id,
              campaignId: ans.question.campaignId,
              sectionId: ans.question.sectionId,
              prompt: ans.question.prompt,
              description: ans.question.description,
              type: ans.question.type as QuestionData['type'],
              required: ans.question.required,
              orderIndex: ans.question.orderIndex,
              config: (ans.question.config as QuestionData['config']) ?? null,
              image: (ans.question.image as QuestionData['image']) ?? null,
            };
            return {
              questionId: ans.questionId,
              questionPrompt: ans.question.prompt,
              questionType: ans.question.type,
              ratingValue: ans.ratingValue,
              textValue: ans.textValue,
              jsonValue: ans.jsonValue,
              formattedAnswer: formatAnswer(question, {
                ratingValue: ans.ratingValue,
                textValue: ans.textValue,
                jsonValue: ans.jsonValue,
              }),
            };
          }),
        };
      });

      res.status(200).json({ data: formatted });
    } catch (error) {
      console.error('Error fetching personal submission history:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to retrieve submission history.',
        },
      });
    }
  }
);

export default router;
