import { expect, test, type Page } from '@playwright/test';

const campaignId = 'lab7-response-revision';
const ratingQuestionId = 'lab7-rating-question';
const textQuestionId = 'lab7-text-question';

const existingAnswers = [
  {
    questionId: ratingQuestionId,
    ratingValue: 3,
    jsonValue: 3,
  },
  {
    questionId: textQuestionId,
    textValue: 'Previously saved feedback',
    jsonValue: 'Previously saved feedback',
  },
];

function campaignFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: campaignId,
    creatorId: 'creator-1',
    title: 'Lab 7 response revision survey',
    description: 'Regression test campaign',
    status: 'PUBLISHED',
    closesAt: '2099-12-31T23:59:59.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    questions: [
      {
        id: ratingQuestionId,
        prompt: 'Overall rating',
        type: 'RATING_5',
        required: true,
        orderIndex: 0,
        config: { rating: { maxRating: 5, icon: 'STAR' } },
      },
      {
        id: textQuestionId,
        prompt: 'What should we improve?',
        type: 'TEXT',
        required: false,
        orderIndex: 1,
      },
    ],
    hasSubmitted: false,
    mySubmission: null,
    ...overrides,
  };
}

async function mockRespondentSession(page: Page) {
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          id: 'respondent-1',
          email: 'respondent@example.test',
          fullName: 'Test Respondent',
          role: 'RESPONDENT',
        },
      }),
    })
  );
}

async function mockCampaign(page: Page, fixture: ReturnType<typeof campaignFixture>) {
  await page.route(`**/api/campaigns/${campaignId}`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: fixture }),
    })
  );
}

async function openRespondPage(page: Page) {
  await page.goto(`/campaigns/${campaignId}/respond`);
  await expect(
    page.getByRole('heading', { name: 'Lab 7 response revision survey' }).first()
  ).toBeVisible();
}

test.describe('Lab 7 respondent response revision UI', () => {
  test('TEST-UI-01: loads and displays previously submitted answers', async ({ page }) => {
    await mockRespondentSession(page);
    await mockCampaign(
      page,
      campaignFixture({
        hasSubmitted: true,
        mySubmission: {
          id: 'submission-1',
          submittedAt: '2026-01-01T12:00:00.000Z',
          answers: existingAnswers,
        },
      })
    );

    await openRespondPage(page);

    await expect(page.getByRole('heading', { name: 'Revise Your Responses' })).toBeVisible();
    await expect(page.getByPlaceholder('Your answer')).toHaveValue('Previously saved feedback');
    await expect(page.locator('button[data-rating="3"]')).toHaveCSS(
      'background-color',
      'rgb(255, 251, 235)'
    );
  });

  test('TEST-UI-02: submits revised answers and reports a successful update', async ({ page }) => {
    await mockRespondentSession(page);
    await mockCampaign(
      page,
      campaignFixture({
        hasSubmitted: true,
        mySubmission: {
          id: 'submission-1',
          submittedAt: '2026-01-01T12:00:00.000Z',
          answers: existingAnswers,
        },
      })
    );

    let submittedPayload: { answers: Array<Record<string, unknown>> } | undefined;
    await page.route(`**/api/campaigns/${campaignId}/submissions`, async (route) => {
      submittedPayload = route.request().postDataJSON();
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            submissionId: 'submission-1',
            campaignId,
            submittedAt: '2026-01-02T12:00:00.000Z',
            updated: true,
          },
        }),
      });
    });

    await openRespondPage(page);
    await page.locator('button[data-rating="5"]').click();
    await page.getByPlaceholder('Your answer').fill('Revised feedback');
    await page.getByRole('button', { name: 'Submit' }).click();

    await expect(
      page.getByText('Your response has been updated successfully. Thank you for your feedback.')
    ).toBeVisible();
    expect(submittedPayload).toEqual({
      answers: [
        { questionId: ratingQuestionId, ratingValue: 5, textValue: null, jsonValue: 5 },
        {
          questionId: textQuestionId,
          ratingValue: null,
          textValue: 'Revised feedback',
          jsonValue: 'Revised feedback',
        },
      ],
    });
  });

  test('TEST-UI-03: closed campaign answers are read-only and cannot be submitted', async ({ page }) => {
    await mockRespondentSession(page);
    await mockCampaign(
      page,
      campaignFixture({
        status: 'CLOSED',
        hasSubmitted: true,
        mySubmission: {
          id: 'submission-1',
          submittedAt: '2026-01-01T12:00:00.000Z',
          answers: existingAnswers,
        },
      })
    );

    let submissionRequestCount = 0;
    await page.route(`**/api/campaigns/${campaignId}/submissions`, async (route) => {
      submissionRequestCount += 1;
      await route.fulfill({ status: 500, body: 'Unexpected submission request' });
    });

    await openRespondPage(page);

    await expect(page.getByRole('heading', { name: 'Your Submitted Responses' })).toBeVisible();
    await expect(page.getByText('Previously saved feedback')).toBeVisible();
    await expect(page.getByText('3 / 5')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Submit' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Revise Your Responses' })).toHaveCount(0);
    expect(submissionRequestCount).toBe(0);
  });

  test('TEST-UI-04: a respondent without a prior response can submit a new response', async ({ page }) => {
    await mockRespondentSession(page);
    await mockCampaign(page, campaignFixture());

    let submittedPayload: { answers: Array<Record<string, unknown>> } | undefined;
    await page.route(`**/api/campaigns/${campaignId}/submissions`, async (route) => {
      submittedPayload = route.request().postDataJSON();
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            submissionId: 'submission-new',
            campaignId,
            submittedAt: '2026-01-02T12:00:00.000Z',
          },
        }),
      });
    });

    await openRespondPage(page);
    await page.locator('button[data-rating="4"]').click();
    await page.getByPlaceholder('Your answer').fill('First-time feedback');
    await page.getByRole('button', { name: 'Submit' }).click();

    await expect(
      page.getByText('Your response has been submitted successfully! Thank you for your feedback.')
    ).toBeVisible();
    expect(submittedPayload?.answers).toEqual([
      { questionId: ratingQuestionId, ratingValue: 4, textValue: null, jsonValue: 4 },
      {
        questionId: textQuestionId,
        ratingValue: null,
        textValue: 'First-time feedback',
        jsonValue: 'First-time feedback',
      },
    ]);
  });
});
