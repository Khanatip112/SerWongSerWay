import { test, expect } from '@playwright/test';

test.describe('TEST-15 (AC-15): Respondent revises a saved response', () => {
  test('loads saved answers as editable controls and persists a revision', async ({ page, playwright }) => {
    const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:5173';
    const creatorApi = await playwright.request.newContext({ baseURL });
    const respondentApi = await playwright.request.newContext({ baseURL });
    const creator = { email: 'creator1@example.com', password: 'Password123!' };
    const respondent = { email: 'respondent1@example.com', password: 'Password123!' };

    try {
      const creatorLogin = await creatorApi.post('/api/auth/login', { data: creator });
      expect(creatorLogin.status()).toBe(200);
      const campaignResponse = await creatorApi.post('/api/campaigns', {
        data: {
          title: `Lab 7 revision E2E ${Date.now()}`,
          description: 'Response revision UI regression',
          status: 'PUBLISHED',
          closesAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
          questions: [
            {
              prompt: 'Revision comment',
              type: 'TEXT',
              required: true,
              orderIndex: 0,
            },
          ],
        },
      });
      expect(campaignResponse.status()).toBe(201);
      const campaign = (await campaignResponse.json()).data;
      const questionId = campaign.questions[0].id as string;

      const respondentLogin = await respondentApi.post('/api/auth/login', { data: respondent });
      expect(respondentLogin.status()).toBe(200);
      const firstResponse = await respondentApi.post(`/api/campaigns/${campaign.id}/submissions`, {
        data: {
          answers: [{ questionId, textValue: 'Original response' }],
        },
      });
      expect(firstResponse.status()).toBe(201);

      await page.goto('/login');
      await page.fill('input[type="email"], input[name="email"]', respondent.email);
      await page.fill('input[type="password"], input[name="password"]', respondent.password);
      await page.click('button[type="submit"]');
      await expect(page).toHaveURL(/\/campaigns/);
      await page.goto(`/campaigns/${campaign.id}/respond`);

      const answerInput = page.getByPlaceholder('Your answer');
      await expect(answerInput).toBeVisible();
      await expect(answerInput).toHaveValue('Original response');
      await answerInput.fill('Revised response');
      await page.locator('button[type="submit"]').click();

      await expect(page.getByText('Your response has been updated successfully.')).toBeVisible();
      await page.goto(`/campaigns/${campaign.id}/respond`);
      await expect(page.getByPlaceholder('Your answer')).toHaveValue('Revised response');

      const persistedResponse = await respondentApi.get(`/api/campaigns/${campaign.id}`);
      expect(persistedResponse.status()).toBe(200);
      const persistedCampaign = (await persistedResponse.json()).data;
      expect(persistedCampaign.mySubmission.answers).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ questionId, textValue: 'Revised response' }),
        ])
      );
    } finally {
      await creatorApi.dispose();
      await respondentApi.dispose();
    }
  });
});
