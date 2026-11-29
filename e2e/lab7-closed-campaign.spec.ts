import { test, expect } from '@playwright/test';

/**
 * TEST-16 UI: CLOSED campaign read-only view for a respondent who submitted.
 *
 * AC-16-UI-a: Previously submitted answers appear in the read-only view.
 * AC-16-UI-b: The form is read-only (no editable input, no submit button).
 * AC-16-UI-c: The respondent cannot submit changes to a closed campaign.
 */
test.describe('TEST-16 (AC-16): CLOSED campaign read-only submission view', () => {
  test('displays submitted answers read-only and hides the submit button after campaign closes', async ({
    page,
    playwright,
  }) => {
    const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:5173';
    const creatorApi = await playwright.request.newContext({ baseURL });
    const respondent = {
      email: 'amelia.cla@gmail.com',
      password: process.env.RESPONDENT1_PASSWORD || 'Password123!',
    };
    const submittedAnswer = `Closed read-only answer ${Date.now()}`;

    try {
      // 1. Respondent logs in through the UI first so login latency does not consume the closesAt window.
      await page.goto('/login');
      await page.fill('input[type="email"], input[name="email"]', respondent.email);
      await page.fill('input[type="password"], input[name="password"]', respondent.password);
      await page.click('button[type="submit"]');
      await expect(page).toHaveURL(/\/campaigns/);

      // 2. Creator logs in and creates a PUBLISHED campaign that closes in 5 seconds.
      const creatorLogin = await creatorApi.post('/api/auth/login', {
        data: {
          email: 'james.and@gmail.com',
          password: process.env.CREATOR1_PASSWORD || 'Password123!',
        },
      });
      expect(creatorLogin.status()).toBe(200);

      const closesAt = new Date(Date.now() + 5000).toISOString();
      const campaignResponse = await creatorApi.post('/api/campaigns', {
        data: {
          title: `Lab 7 closed read-only E2E ${Date.now()}`,
          description: 'Closed campaign read-only UI test',
          status: 'PUBLISHED',
          closesAt,
          questions: [
            {
              prompt: 'Closed survey comment',
              type: 'TEXT',
              required: true,
              orderIndex: 0,
            },
          ],
        },
      });
      expect(campaignResponse.status()).toBe(201);
      const campaign = (await campaignResponse.json()).data;
      const campaignId = campaign.id as string;

      // 3. Respondent opens the PUBLISHED campaign and submits in the UI.
      await page.goto(`/campaigns/${campaignId}/respond`);
      const textInput = page.getByPlaceholder('Your answer');
      await expect(textInput).toBeVisible();
      await textInput.fill(submittedAnswer);
      await page.locator('button[type="submit"]').click();
      await expect(
        page.getByText('Your response has been submitted successfully! Thank you for your feedback.')
      ).toBeVisible();

      // 4. Wait for closesAt to pass so GET /api/campaigns/:id transitions the campaign to CLOSED.
      await page.waitForTimeout(5500);

      // 5. Reopen the same campaign as the respondent and verify CLOSED read-only mode.
      await page.goto(`/campaigns/${campaignId}/respond`);

      await expect(page.locator('.badge-closed', { hasText: 'CLOSED' })).toBeVisible();
      await expect(
        page.getByText('This survey is no longer accepting responses. Saved answers cannot be edited.')
      ).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Your Submitted Responses' })).toBeVisible();
      await expect(page.getByText(submittedAnswer)).toBeVisible();

      // Verify no editable form controls or submit button are rendered.
      await expect(page.locator('button[type="submit"]')).toHaveCount(0);
      await expect(page.getByPlaceholder('Your answer')).toHaveCount(0);
    } finally {
      await creatorApi.dispose();
    }
  });
});
